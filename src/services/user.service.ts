import { IUser, UserModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { BusinessModel } from '../models/business.model';
import { getResumeByUser } from './resume.service';
export const findUserByPhone = (phone: string) => UserModel.findOne({ phone });

export const findUserById = (id: string) => UserModel.findById(id);

export const findUserByEmailOrPhone = (email: string, phone: string) =>
  UserModel.findOne({ $or: [{ email }, { phone }] });

interface CreatePendingUserInput {
  name: string;
  email: string;
  phone: string;
}

/**
 * Creates a new user in `pending` status (not yet phone-verified).
 * The user becomes `active` only after successful OTP verification
 * in the /auth/otp/verify step.
 */
export const createPendingUser = async (input: CreatePendingUserInput) => {
  const existing = await findUserByEmailOrPhone(input.email, input.phone);

  if (existing) {
    if (existing.phone === input.phone) {
      throw ApiError.conflict('An account with this phone number already exists');
    }
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    phone: input.phone,
    status: 'pending',
    verificationStatus: 'pending',
    isPhoneVerified: false,
  });

  return user;
};

/**
 * Marks a user's phone as verified and activates their account.
 * Called after a successful OTP check for the `register` purpose.
 */
export const activateUser = async (userId: string) => {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        isPhoneVerified: true,
        status: 'active',
        verificationStatus: 'verified',
        lastActiveAt: new Date(),
      },
    },
    { new: true }
  );

  if (!user) throw ApiError.notFound('User not found');
  return user;
};

export const touchLastActive = async (userId: string): Promise<void> => {
  await UserModel.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date() } });
};

// ============================================================
// Admin: paginated user directory — search + filter by role/status
// ============================================================
interface ListUsersParams {
  page: number;
  limit: number;
  search?: string;
  role?: string;
  status?: string;
}

export const listUsersForAdmin = async ({ page, limit, search, role, status }: ListUsersParams) => {
  const query: Record<string, unknown> = {};
  if (role && role !== 'all') query.role = role;
  if (status && status !== 'all') query.status = status;
  if (search) {
    (query as any).$or = [
      { name: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    UserModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    UserModel.countDocuments(query),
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

/**
 * Admin toggles a user's account status (e.g. suspend a problematic
 * account, or reactivate one). Does not touch role — role changes go
 * through the business-approval flow (or would need a dedicated
 * "change role" action if ever needed for support purposes).
 */
export const setUserStatus = async (userId: string, status: 'active' | 'suspended') => {
  const user = await UserModel.findByIdAndUpdate(userId, { $set: { status } }, { new: true });
  if (!user) throw ApiError.notFound('User not found');
  return user;
};

// ===================================================================
// Profile completion — recalculated any time editable profile fields
// change. Keep this list in sync with the fields the /profile/edit
// screen actually lets someone fill in. (Mobile is intentionally
// excluded — it's verified at signup and not user-editable here.)
// ===================================================================
const PROFILE_COMPLETION_STRING_FIELDS: (keyof IUser)[] = [
  'name',
  'email',
  'avatar',
  'gender',
  'homeState',
  'homeDistrict',
  'currentCity',
  'employmentStatus',
  'highestQualification',
  'language',
];

export const calculateProfileCompletion = (user: IUser): number => {
  const filledStringFields = PROFILE_COMPLETION_STRING_FIELDS.filter((field) => {
    const value = user[field];
    return typeof value === 'string' && value.trim().length > 0;
  }).length;

  const dobFilled = user.dateOfBirth ? 1 : 0;
  const skillsFilled = user.skills && user.skills.length > 0 ? 1 : 0;

  const totalFields = PROFILE_COMPLETION_STRING_FIELDS.length + 2; // + dateOfBirth + skills
  const filled = filledStringFields + dobFilled + skillsFilled;

  return Math.round((filled / totalFields) * 100);
};

// ---------------------------------------------------------------------
// TRUST SCORE — live, derived value = average of (profile completion %)
// and (resume completion %). 100% profile + a complete resume => 100.
// ---------------------------------------------------------------------
const RESUME_COMPLETION_CHECKS = 5; // title, objective, skills, experience, education

export const calculateResumeCompletion = (resume: any): number => {
  if (!resume) return 0;
  let filled = 0;
  if (resume.title && resume.title.trim().length > 0) filled += 1;
  if (resume.objective && resume.objective.trim().length > 0) filled += 1;
  if (resume.skills && resume.skills.length > 0) filled += 1;
  if (resume.experience && resume.experience.length > 0) filled += 1;
  if (resume.education && resume.education.length > 0) filled += 1;
  return Math.round((filled / RESUME_COMPLETION_CHECKS) * 100);
};

export const computeTrustScore = (profileCompletionPct: number, resumeCompletionPct: number): number =>
  Math.round((profileCompletionPct + resumeCompletionPct) / 2);

// Live value — computed fresh every call, no DB write. Used by /home and /auth/me.
export const getLiveTrustScore = async (userId: string, profileCompletionPct: number): Promise<number> => {
  const resume = await getResumeByUser(userId);
  const resumeCompletionPct = calculateResumeCompletion(resume);
  return computeTrustScore(profileCompletionPct, resumeCompletionPct);
};

// Recalculates AND persists trustScore — call after profile/resume mutations
// so admin list / job applicants / Digital ID also stay in sync.
export const refreshTrustScore = async (userId: string) => {
  const user = await UserModel.findById(userId);
  if (!user) return null;
  user.trustScore = await getLiveTrustScore(userId, user.profileCompletionPct);
  await user.save();
  return user;
};

export interface UpdateProfileInput {
  name?: string;
  email?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other';
  homeState?: string;
  homeDistrict?: string;
  currentCity?: string;
  employmentStatus?: 'employed' | 'self_employed' | 'unemployed' | 'student' | 'homemaker';
  highestQualification?: string;
  skills?: string[];
  language?: string;
}

export const updateUserProfile = async (userId: string, input: UpdateProfileInput) => {
  const user = await UserModel.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  if (input.name !== undefined) user.name = input.name;
  if (input.email !== undefined) user.email = input.email;
  if (input.dateOfBirth !== undefined) user.dateOfBirth = new Date(input.dateOfBirth);
  if (input.gender !== undefined) user.gender = input.gender;
  if (input.homeState !== undefined) user.homeState = input.homeState;
  if (input.homeDistrict !== undefined) user.homeDistrict = input.homeDistrict;
  if (input.currentCity !== undefined) user.currentCity = input.currentCity;
  if (input.employmentStatus !== undefined) user.employmentStatus = input.employmentStatus;
  if (input.highestQualification !== undefined) user.highestQualification = input.highestQualification;
  if (input.skills !== undefined) user.skills = input.skills;
  if (input.language !== undefined) user.language = input.language;

  user.profileCompletionPct = calculateProfileCompletion(user);
  user.trustScore = await getLiveTrustScore(userId, user.profileCompletionPct);
  await user.save();
  return user;
};

/**
 * Saves the Cloudinary URL returned by the avatar upload endpoint onto
 * the user and recalculates completion — called right after the file
 * upload succeeds so the frontend only needs one round-trip.
 */
export const setUserAvatar = async (userId: string, avatarUrl: string) => {
  const user = await UserModel.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  user.avatar = avatarUrl;
  user.profileCompletionPct = calculateProfileCompletion(user);
  user.trustScore = await getLiveTrustScore(userId, user.profileCompletionPct);
  await user.save();
  return user;
};

export const getUserDetailForAdmin = async (userId: string) => {
  const user = await UserModel.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  // If this account owns a business, attach a summary so the admin
  // can jump straight to the full business detail screen.
  const business = await BusinessModel.findOne({ owner: user._id }).select(
    '_id businessName status businessCategory'
  );

  return { user, business };
};

export const changeUserPhone = async (userId: string, newPhone: string) => {
  const existing = await UserModel.findOne({ phone: newPhone });
  if (existing && String(existing._id) !== userId) {
    throw ApiError.conflict('This mobile number is already registered with another account');
  }

  const user = await UserModel.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  user.phone = newPhone;
  user.isPhoneVerified = true;
  await user.save();
  return user;
};