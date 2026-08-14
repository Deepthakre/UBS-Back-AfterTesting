import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { requestOtp, verifyOtp } from '../services/otp.service';
import {
  createBusinessApplication,
  findBusinessByOwner,
  findBusinessById,
  listBusinesses,
  reviewBusinessApplication,
  toOwnerOrAdminJSON,
  listDirectoryBusinesses,
  getDirectoryBusinessById,
} from '../services/business.service';
import { OtpModel } from '../models/otp.model';
import { UserModel } from '../models/user.model';
import { issueTokenPair } from '../services/token.service';
import { BusinessSendOtpInput, BusinessVerifyOtpInput, BusinessReviewInput } from '../validators/business.validator';
import { cloudinary } from '../config/cloudinary';

// ===================================================================
// GET /business/directory?page=&limit=&category=&search=&city=
// Public — approved businesses only. Powers the Vyapar module's
// business directory (search + category filter + pagination).
// ===================================================================
export const getDirectory = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const category = req.query.category as string | undefined;
  const search = req.query.search as string | undefined;
  const city = req.query.city as string | undefined;

  const { items, pagination } = await listDirectoryBusinesses({ page, limit, category, search, city });

  res.status(200).json(new ApiResponse(200, 'Businesses fetched', { items, pagination }));
});

// ===================================================================
// GET /business/directory/:id
// Public — single approved business detail (increments view count).
// ===================================================================
export const getDirectoryDetail = asyncHandler(async (req: Request, res: Response) => {
  const business = await getDirectoryBusinessById(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Business fetched', business));
});

// ===================================================================
// POST /business/send-otp
// Sends an OTP to the business owner's mobile number to verify it
// before the application can be submitted.
// ===================================================================
export const sendBusinessOtp = asyncHandler(async (req: Request, res: Response) => {
  const { ownerMobile } = req.body as BusinessSendOtpInput;
  await requestOtp(ownerMobile, 'business_verify');
  res.status(200).json(new ApiResponse(200, `OTP sent to +91${ownerMobile}`, { ownerMobile }));
});

// ===================================================================
// POST /business/verify-otp
// Verifies the OTP. This must succeed before /business/register will
// accept the application (owner mobile has to be proven reachable).
// ===================================================================
export const verifyBusinessOtp = asyncHandler(async (req: Request, res: Response) => {
  const { ownerMobile, otp } = req.body as BusinessVerifyOtpInput;
  await verifyOtp(ownerMobile, 'business_verify', otp);
  res.status(200).json(new ApiResponse(200, 'Mobile number verified successfully', { ownerMobile }));
});

// ===================================================================
// POST /business/register
// Public endpoint (no prior login required — mirrors the user auth
// register+OTP flow). Requires a fresh, successfully-consumed OTP
// verification for `ownerMobile` (via /business/send-otp + /verify-otp)
// before the application will be accepted.
//
// Behavior:
//  - If no User account exists for `ownerMobile`, one is created here
//    (role: 'user', pre-verified since the OTP already proved the
//    number is reachable).
//  - If a User account already exists for that phone (e.g. someone who
//    registered normally and is now adding a business), it's reused.
//  - Either way, a Business application (status: pending_review) is
//    created and linked to that user, and a fresh access/refresh token
//    pair is issued so the frontend can log the person in immediately.
//  - The user's role stays `user` until an admin approves the
//    application — approval is what promotes them to `business`.
// ===================================================================
export const registerBusiness = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as Record<string, unknown> & { ownerMobile: string; deviceId: string };

  // There must be a consumed, recent OTP for this phone + purpose. We
  // don't have the raw code here (it was already consumed by
  // /verify-otp), so we check the DB record directly instead of
  // calling verifyOtp() again (which expects a code).
  const verifiedRecord = await OtpModel.findOne({
    phone: data.ownerMobile,
    purpose: 'business_verify',
    consumed: true,
  }).sort({ createdAt: -1 });

  const RECENT_WINDOW_MS = 30 * 60 * 1000; // must have verified within last 30 min
  if (!verifiedRecord || Date.now() - verifiedRecord.createdAt.getTime() > RECENT_WINDOW_MS) {
    throw ApiError.badRequest('Please verify your mobile number with OTP before submitting.');
  }

  let user = await UserModel.findOne({ phone: data.ownerMobile });

  if (!user) {
    // Guard against email collision with a different existing account
    // before creating a brand new one.
    const emailTaken = await UserModel.findOne({ email: data.ownerEmail });
    if (emailTaken) {
      throw ApiError.conflict('An account with this email already exists. Please login instead.');
    }

    user = await UserModel.create({
      name: data.ownerName,
      email: data.ownerEmail,
      phone: data.ownerMobile,
      status: 'active',
      isPhoneVerified: true,
      verificationStatus: 'verified',
    });
  }

  const business = await createBusinessApplication({ ownerId: String(user._id), data });

  const tokens = await issueTokenPair({
    userId: String(user._id),
    phone: user.phone,
    role: user.role,
    deviceId: data.deviceId,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });

  res.status(201).json(
    new ApiResponse(201, 'Business application submitted. Our team will review it shortly.', {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      business: toOwnerOrAdminJSON(business),
      tokens,
    })
  );
});

// ===================================================================
// GET /business/me
// Returns the logged-in user's own business application (any status).
// ===================================================================
export const getMyBusiness = asyncHandler(async (req: Request, res: Response) => {
  const business = await findBusinessByOwner(req.user!.id);
  if (!business) throw ApiError.notFound('No business application found');
  res.status(200).json(new ApiResponse(200, 'Business application fetched', toOwnerOrAdminJSON(business)));
});

// ===================================================================
// POST /business/me/media  (field: "file")
// Uploads a single image (logo/cover/gallery photo) to Cloudinary
// (public delivery) and returns its ready-to-use CDN URL — frontend
// then includes that URL in the relevant `media.*` field when
// submitting /business/register.
// ===================================================================
export const uploadMediaFile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No file uploaded');
  const url = (req.file as Express.Multer.File & { path: string }).path; // Cloudinary secure_url
  res.status(200).json(new ApiResponse(200, 'File uploaded', { url }));
});

// ===================================================================
// POST /business/me/document  (field: "file")
// Uploads the business license/registration document (image or PDF)
// to Cloudinary under `type: authenticated` — NOT publicly reachable
// by URL. Only the `public_id` is returned/stored; viewing it later
// requires a signed URL from /business/me/document-url or
// /business/admin/:id/document-url (both auth-gated).
// ===================================================================
export const uploadDocumentFile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No file uploaded');
  const publicId = (req.file as Express.Multer.File & { filename: string }).filename;
  res.status(200).json(new ApiResponse(200, 'Document uploaded', { publicId }));
});

// ===================================================================
// GET /business/me/document-url
// Owner-only: generates a fresh signed URL to view their own uploaded
// verification document.
// ===================================================================
export const getMyDocumentUrl = asyncHandler(async (req: Request, res: Response) => {
  const business = await findBusinessByOwner(req.user!.id);
  const publicId = business?.verification?.licenseDocumentUrl;
  if (!publicId) throw ApiError.notFound('No document uploaded for this application');

  const url = cloudinary.url(publicId, {
    type: 'authenticated',
    sign_url: true,
    resource_type: 'image',
    secure: true,
  });

  res.status(200).json(new ApiResponse(200, 'Signed document URL generated', { url }));
});

// ===================================================================
// GET /business/admin/:id/document-url
// Admin-only: generates a fresh signed URL to view an applicant's
// uploaded verification document.
// ===================================================================
export const adminGetDocumentUrl = asyncHandler(async (req: Request, res: Response) => {
  const business = await findBusinessById(req.params.id);
  if (!business) throw ApiError.notFound('Business application not found');

  const publicId = business.verification?.licenseDocumentUrl;
  if (!publicId) throw ApiError.notFound('No document uploaded for this application');

  const url = cloudinary.url(publicId, {
    type: 'authenticated',
    sign_url: true,
    resource_type: 'image',
    secure: true,
  });

  res.status(200).json(new ApiResponse(200, 'Signed document URL generated', { url }));
});

// ===================================================================
// GET /business/admin/list?status=pending_review&page=1&limit=20&search=
// Admin-only, paginated list of business applications.
// ===================================================================
export const adminListBusinesses = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const status = req.query.status as 'pending_review' | 'approved' | 'rejected' | undefined;
  const search = req.query.search as string | undefined;

  const { items, pagination } = await listBusinesses({ page, limit, status, search });

  res.status(200).json(
    new ApiResponse(200, 'Business applications fetched', {
      items: items.map(toOwnerOrAdminJSON),
      pagination,
    })
  );
});

// ===================================================================
// GET /business/admin/:id
// Admin-only, full detail of a single application (incl. GST/PAN etc.)
// ===================================================================
export const adminGetBusiness = asyncHandler(async (req: Request, res: Response) => {
  const business = await findBusinessById(req.params.id);
  if (!business) throw ApiError.notFound('Business application not found');
  res.status(200).json(new ApiResponse(200, 'Business application fetched', toOwnerOrAdminJSON(business)));
});

// ===================================================================
// PATCH /business/admin/:id/review   { action: 'approve' | 'reject', rejectionReason? }
// Admin-only. On approve, promotes the owner's role to `business`.
// ===================================================================
export const adminReviewBusiness = asyncHandler(async (req: Request, res: Response) => {
  const { action, rejectionReason } = req.body as BusinessReviewInput;

  const business = await reviewBusinessApplication({
    businessId: req.params.id,
    adminId: req.user!.id,
    action,
    rejectionReason,
  });

  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        `Business application ${action === 'approve' ? 'approved' : 'rejected'}`,
        toOwnerOrAdminJSON(business)
      )
    );
});
