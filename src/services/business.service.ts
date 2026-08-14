import { FilterQuery, Types } from 'mongoose';
import { BusinessModel, IBusiness } from '../models/business.model';
import { UserModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { sendPushToUser } from './push.service';

// ============================================================
// Sanitizers — never leak GST/PAN/registration number or the
// raw document URL to anyone other than the business owner
// themselves or an admin reviewing the application.
// ============================================================
export const toOwnerOrAdminJSON = (biz: IBusiness) => biz.toJSON();

export const toPublicJSON = (biz: IBusiness) => {
  const json: any = biz.toJSON();
  delete json.verification; // GST/PAN/registration/license — never public
  delete json.ownerMobile;
  delete json.ownerMobileAlternate;
  delete json.ownerEmail;
  return json;
};

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

/**
 * Maps our internal Business (application) document to the shape the
 * frontend's public "Vyapar" directory (`Business` type in
 * src/types/index.ts) expects — a flatter, browsing-friendly shape
 * with no sensitive verification fields at all.
 */
export const toDirectoryJSON = (biz: IBusiness) => {
  const openingHours: Record<string, { open: string; close: string; isClosed: boolean }> = {};
  DAY_KEYS.forEach((key, i) => {
    const isWorkingDay = biz.timing.isOpen24x7 || biz.timing.workingDays.includes(key as any);
    openingHours[DAY_NAMES[i]] = {
      open: biz.timing.isOpen24x7 ? '00:00' : biz.timing.openingTime,
      close: biz.timing.isOpen24x7 ? '23:59' : biz.timing.closingTime,
      isClosed: !isWorkingDay,
    };
  });

  return {
    id: String(biz._id),
    ownerId: String(biz.owner),
    name: biz.businessName,
    category: biz.businessType,
    description: biz.businessDescription,
    logo: biz.media?.logoUrl,
    coverImage: biz.media?.coverImageUrl,
    address: biz.address.completeAddress,
    city: biz.address.city,
    state: biz.address.state,
    pincode: biz.address.pinCode,
    phone: biz.contact.businessPhone,
    whatsappNumber: biz.contact.whatsappNumber,
    isGSTVerified: Boolean(biz.verification?.gstNumber),
    isubsVerified: biz.status === 'approved',
    isPremium: false,
    rating: biz.rating ?? 0,
    reviewCount: 0,
    endorsements: 0,
    openingHours,
    services: [biz.businessCategory],
    photos: biz.media?.photoUrls ?? [],
    createdAt: biz.createdAt,
    communityRating: biz.rating ?? 0,
    leadCount: 0,
    viewCount: biz.viewCount ?? 0,
    tags: [biz.businessType, biz.businessCategory],
  };
};

// ============================================================
// Public directory — approved businesses only, search + category filter
// ============================================================
interface ListDirectoryParams {
  page: number;
  limit: number;
  category?: string;
  search?: string;
  city?: string;
}

export const listDirectoryBusinesses = async ({ page, limit, category, search, city }: ListDirectoryParams) => {
  const query: FilterQuery<IBusiness> = { status: 'approved' };
  if (category && category !== 'all') query.businessType = category;
  if (city) query['address.city'] = new RegExp(city, 'i');
  if (search) {
    query.$or = [
      { businessName: { $regex: search, $options: 'i' } },
      { businessCategory: { $regex: search, $options: 'i' } },
      { 'address.city': { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    BusinessModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    BusinessModel.countDocuments(query),
  ]);

  return {
    items: items.map(toDirectoryJSON),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
      hasNextPage: skip + items.length < total,
      hasPrevPage: safePage > 1,
    },
  };
};

export const getDirectoryBusinessById = async (id: string) => {
  const business = await BusinessModel.findOneAndUpdate(
    { _id: id, status: 'approved' },
    { $inc: { viewCount: 1 } },
    { new: true }
  );
  if (!business) throw ApiError.notFound('Business not found');
  return toDirectoryJSON(business);
};

// ============================================================
// Create
// ============================================================
interface CreateBusinessInput {
  ownerId: string;
  data: Record<string, unknown>;
}

export const createBusinessApplication = async ({ ownerId, data }: CreateBusinessInput) => {
  const existing = await BusinessModel.findOne({ owner: new Types.ObjectId(ownerId) });
  if (existing) {
    throw ApiError.conflict(
      existing.status === 'rejected'
        ? 'Your previous application was rejected. Please contact support to reapply.'
        : 'You already have a business application on file.'
    );
  }

  const business = await BusinessModel.create({
    ...data,
    owner: new Types.ObjectId(ownerId),
    isOwnerMobileVerified: true, // enforced by controller before calling this
    status: 'pending_review',
  });

  return business;
};

export const findBusinessByOwner = (ownerId: string) =>
  BusinessModel.findOne({ owner: new Types.ObjectId(ownerId) });

export const findBusinessById = (id: string) => BusinessModel.findById(id);

// ============================================================
// Admin: paginated listing + review
// ============================================================
interface ListBusinessesParams {
  page?: number;
  limit?: number;
  status?: 'pending_review' | 'approved' | 'rejected';
  search?: string;
}

export const listBusinesses = async ({
  page = 1,
  limit = 20,
  status,
  search,
}: ListBusinessesParams) => {
  const query: FilterQuery<IBusiness> = {};
  if (status) query.status = status;
  if (search) {
    query.$or = [
      { businessName: { $regex: search, $options: 'i' } },
      { businessCategory: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    BusinessModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('owner', 'name phone email'),
    BusinessModel.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
      hasNextPage: skip + items.length < total,
      hasPrevPage: safePage > 1,
    },
  };
};

interface ReviewBusinessInput {
  businessId: string;
  adminId: string;
  action: 'approve' | 'reject';
  rejectionReason?: string;
}

/**
 * Approves or rejects a business application. On approval, the owning
 * user's role is promoted from `user` to `business` — this is what
 * unlocks the business dashboard (job posting, applicant views) on
 * the frontend, gated by the existing `authorize('business')` middleware.
 */
export const reviewBusinessApplication = async ({
  businessId,
  adminId,
  action,
  rejectionReason,
}: ReviewBusinessInput) => {
  const business = await BusinessModel.findById(businessId);
  if (!business) throw ApiError.notFound('Business application not found');

  if (business.status !== 'pending_review') {
    throw ApiError.conflict(`This application has already been ${business.status}`);
  }

  business.status = action === 'approve' ? 'approved' : 'rejected';
  business.reviewedBy = new Types.ObjectId(adminId);
  business.reviewedAt = new Date();
  if (action === 'reject') business.rejectionReason = rejectionReason;
  await business.save();

  if (action === 'approve') {
    await UserModel.findByIdAndUpdate(business.owner, { $set: { role: 'business' } });
  }

  sendPushToUser({
    userId: String(business.owner),
    title: action === 'approve' ? 'Business Approved 🎉' : 'Business Application Update',
    body:
      action === 'approve'
        ? `"${business.businessName}" has been verified. You can now post jobs!`
        : `Your application for "${business.businessName}" was not approved.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`,
    data: { type: 'business_review', businessId: String(business._id), status: business.status },
  }).catch(() => {});

  return business;
};
