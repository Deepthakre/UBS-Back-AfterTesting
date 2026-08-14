import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { registerPushToken, unregisterPushToken } from '../services/push.service';
import {
  RegisterInput,
  SendOtpInput,
  VerifyOtpInput,
  RefreshTokenInput,
  LogoutInput,
  UpdateProfileInput,
} from '../validators/auth.validator';
import { requestOtp, verifyOtp } from '../services/otp.service';
import {
  activateUser,
  createPendingUser,
  findUserByPhone,
  findUserById,
  touchLastActive,
  listUsersForAdmin,
  setUserStatus,
  updateUserProfile,
  setUserAvatar,
  getLiveTrustScore,
} from '../services/user.service';
import {
  issueTokenPair,
  assertValidRefreshToken,
  markTokenReplaced,
  revokeRefreshTokenRecord,
} from '../services/token.service';
import { UserModel } from '../models/user.model';
import { env } from '../config/env';
import { ensureUbsId } from '../services/digitalId.service';
import { getUserDetailForAdmin } from '../services/user.service';
import { findBusinessByOwner, toOwnerOrAdminJSON } from '../services/business.service';
import { changeUserPhone } from '../services/user.service';
const sanitizeUser = (user: InstanceType<typeof UserModel>) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  status: user.status,
  verificationStatus: user.verificationStatus,
  isPhoneVerified: user.isPhoneVerified,
  trustScore: user.trustScore,
  profileCompletionPct: user.profileCompletionPct,
  avatar: user.avatar,
  dateOfBirth: user.dateOfBirth,
  gender: user.gender,
  homeState: user.homeState,
  homeDistrict: user.homeDistrict,
  currentCity: user.currentCity,
  employmentStatus: user.employmentStatus,
  highestQualification: user.highestQualification,
  skills: user.skills,
  language: user.language,
  theme: user.theme,
  isOnboarded: user.isOnboarded,
  joinedAt: user.createdAt,
  lastActiveAt: user.lastActiveAt,
  ubsId: user.ubsId,
});

// ===================================================================
// POST /auth/register
// Creates a `pending` user (name, email, phone) and immediately fires
// an OTP to the given phone number to complete verification.
// ===================================================================
export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, phone } = req.body as RegisterInput;

  await createPendingUser({ name, email, phone });
  await requestOtp(phone, 'register');

  res
    .status(201)
    .json(
      new ApiResponse(201, 'Registration initiated. OTP sent to your mobile number.', {
        phone,
        otpExpiresInMin: env.OTP_EXPIRES_IN_MIN,
      })
    );
});

// ===================================================================
// POST /auth/otp/send
// Sends an OTP for either `login` (existing, active users only) or
// `register` (resend for a pending signup) purposes.
// ===================================================================
export const sendOtp = asyncHandler(async (req: Request, res: Response) => {
  const { phone, purpose } = req.body as SendOtpInput;

  const user = await findUserByPhone(phone);

  if (purpose === 'login') {
    if (!user) {
      throw ApiError.notFound('No account found with this phone number. Please register first.');
    }
    if (user.status === 'suspended') {
      throw ApiError.forbidden('Your account has been suspended. Contact support.');
    }
  }

  if (purpose === 'register' && user?.isPhoneVerified) {
    throw ApiError.conflict('This phone number is already registered. Please login instead.');
  }

  await requestOtp(phone, purpose);

  res.status(200).json(
    new ApiResponse(200, `OTP sent successfully to +91${phone}`, {
      phone,
      purpose,
    })
  );
});

// ===================================================================
// POST /auth/otp/verify
// Verifies the OTP. On success:
//  - purpose=register -> activates the pending user
//  - purpose=login    -> just proceeds
// Either way, issues a fresh access + refresh token pair scoped to the
// requesting device.
// ===================================================================
export const verifyOtpAndAuthenticate = asyncHandler(async (req: Request, res: Response) => {
  const { phone, otp, deviceId, purpose } = req.body as VerifyOtpInput;

  let user = await findUserByPhone(phone);

  if (!user) {
    throw ApiError.notFound('No account found with this phone number.');
  }

  await verifyOtp(phone, purpose, otp);

  if (purpose === 'register' || !user.isPhoneVerified) {
    user = await activateUser(String(user._id));
  } else {
    await touchLastActive(String(user._id));
  }

  if (user.status === 'suspended') {
    throw ApiError.forbidden('Your account has been suspended. Contact support.');
  }

   user.ubsId = await ensureUbsId(String(user._id));

  const tokens = await issueTokenPair({
    userId: String(user._id),
    phone: user.phone,
    role: user.role,
    deviceId,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });

  res.status(200).json(
    new ApiResponse(200, 'Authentication successful', {
      user: sanitizeUser(user),
      tokens,
    })
  );
});

// ===================================================================
// POST /auth/refresh
// Rotates a refresh token: validates the old one, revokes it, issues
// a brand-new access + refresh pair for the same user/device.
// ===================================================================
export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken, deviceId } = req.body as RefreshTokenInput;

  const { decoded } = await assertValidRefreshToken(refreshToken, deviceId);

  const user = await findUserById(decoded.sub);
  if (!user) {
    throw ApiError.unauthorized('User no longer exists');
  }
  if (user.status === 'suspended') {
    throw ApiError.forbidden('Your account has been suspended');
  }

  const newTokens = await issueTokenPair({
    userId: String(user._id),
    phone: user.phone,
    role: user.role,
    deviceId,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });

  await markTokenReplaced(refreshToken, newTokens.refreshToken);

  res.status(200).json(new ApiResponse(200, 'Token refreshed', { tokens: newTokens }));
});

// ===================================================================
// POST /auth/logout
// Revokes the given refresh token (single device logout). The access
// token simply expires naturally (short-lived, so no server-side
// blacklist is required for it).
// ===================================================================
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body as LogoutInput;
  await revokeRefreshTokenRecord(refreshToken);
  res.status(200).json(new ApiResponse(200, 'Logged out successfully'));
});

// ===================================================================
// GET /auth/me
// Returns the authenticated user's own profile. Requires requireAuth.
// ===================================================================
export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await findUserById(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  user.ubsId = await ensureUbsId(String(user._id));
  user.trustScore = await getLiveTrustScore(String(user._id), user.profileCompletionPct); 
  res.status(200).json(new ApiResponse(200, 'Profile fetched', sanitizeUser(user)));
});

// ===================================================================
// PATCH /auth/me
// Updates the caller's own editable profile fields and recalculates
// profileCompletionPct — this is the only place that percentage
// changes, so it never drifts out of sync with what's actually filled.
// ===================================================================
export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as UpdateProfileInput;
  const user = await updateUserProfile(req.user!.id, input);
  res.status(200).json(new ApiResponse(200, 'Profile updated', sanitizeUser(user)));
});

// ===================================================================
// POST /auth/me/avatar  (field: "file")
// Uploads a profile photo to Cloudinary and saves the resulting URL
// directly onto the user (also recalculates profileCompletionPct),
// so the frontend gets the fully updated user back in one call.
// ===================================================================
export const uploadProfileAvatar = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No file uploaded');
  const url = (req.file as Express.Multer.File & { path: string }).path; // Cloudinary secure_url
  const user = await setUserAvatar(req.user!.id, url);
  res.status(200).json(new ApiResponse(200, 'Profile photo updated', sanitizeUser(user)));
});

// ===================================================================
// POST /auth/push-token   { token: string }
// Registers this device's Expo push token against the logged-in user.
// ===================================================================
export const savePushToken = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  if (!token) throw ApiError.badRequest('token is required');
  await registerPushToken(req.user!.id, token);
  res.status(200).json(new ApiResponse(200, 'Push token registered'));
});

// ===================================================================
// DELETE /auth/push-token   { token: string }
// Removes a device's push token (e.g. on logout).
// ===================================================================
export const removePushToken = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  if (!token) throw ApiError.badRequest('token is required');
  await unregisterPushToken(req.user!.id, token);
  res.status(200).json(new ApiResponse(200, 'Push token removed'));
});

// ===================================================================
// GET /auth/admin/users?page=&limit=&search=&role=&status=
// Admin-only, paginated user directory with search + role/status filters.
// ===================================================================
export const adminListUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const search = req.query.search as string | undefined;
  const role = req.query.role as string | undefined;
  const status = req.query.status as string | undefined;

  const { items, pagination } = await listUsersForAdmin({ page, limit, search, role, status });

  res.status(200).json(
    new ApiResponse(200, 'Users fetched', {
      items: items.map(sanitizeUser),
      pagination,
    })
  );
});




// ===================================================================
// PATCH /auth/admin/users/:id/status   { status: 'active' | 'suspended' }
// Admin-only. Suspends or reactivates a user account.
// ===================================================================
export const adminSetUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as { status: 'active' | 'suspended' };
  const user = await setUserStatus(req.params.id, status);
  res
    .status(200)
    .json(new ApiResponse(200, `User ${status === 'suspended' ? 'suspended' : 'activated'}`, sanitizeUser(user)));
});

export const adminGetUserDetail = asyncHandler(async (req: Request, res: Response) => {
  const { user, business } = await getUserDetailForAdmin(req.params.id);
  res.status(200).json(
    new ApiResponse(200, 'User detail fetched', {
      ...sanitizeUser(user),
      business: business
        ? { id: business._id, name: business.businessName, status: business.status, category: business.businessCategory }
        : null,
    })
  );
});

// POST /auth/change-phone/send-otp   (requireAuth)
export const sendChangePhoneOtp = asyncHandler(async (req: Request, res: Response) => {
  const { newPhone } = req.body;

  const existing = await UserModel.findOne({ phone: newPhone });
  if (existing && String(existing._id) !== req.user!.id) {
    throw ApiError.badRequest('This mobile number is already registered with another account');
  }

  await requestOtp(newPhone, 'change_phone');
  res.status(200).json(new ApiResponse(200, 'OTP sent to new number', null));
});

// POST /auth/change-phone/verify   (requireAuth)
export const verifyChangePhone = asyncHandler(async (req: Request, res: Response) => {
  const { newPhone, otp } = req.body;

  await verifyOtp(newPhone, 'change_phone', otp);
  const user = await changeUserPhone(req.user!.id, newPhone);

  res.status(200).json(new ApiResponse(200, 'Mobile number updated successfully', sanitizeUser(user)));
});