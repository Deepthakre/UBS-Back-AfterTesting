import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import { otpSendLimiter, otpVerifyLimiter, authLimiter } from '../middlewares/rateLimiter.middleware';
import { handleUploadErrors, uploadAvatar } from '../middlewares/upload.middleware';
import {
  registerSchema,
  sendOtpSchema,
  verifyOtpSchema,
  refreshTokenSchema,
  logoutSchema,
  updateProfileSchema,
  changePhoneSendOtpSchema,
  changePhoneVerifySchema,
} from '../validators/auth.validator';
import {
  register,
  sendOtp,
  verifyOtpAndAuthenticate,
  refresh,
  logout,
  getMe,
  updateProfile,
  uploadProfileAvatar,
  adminListUsers,
  adminSetUserStatus,
  savePushToken,
  removePushToken,
  adminGetUserDetail,
  sendChangePhoneOtp,
  verifyChangePhone,
} from '../controllers/auth.controller';

const router = Router();

// Public endpoints
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/otp/send', otpSendLimiter, validate(sendOtpSchema), sendOtp);
router.post('/otp/verify', otpVerifyLimiter, validate(verifyOtpSchema), verifyOtpAndAuthenticate);
router.post('/refresh', authLimiter, validate(refreshTokenSchema), refresh);
router.post('/logout', validate(logoutSchema), logout);

// Protected endpoint
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validate(updateProfileSchema), updateProfile);
router.post('/me/avatar', requireAuth, handleUploadErrors(uploadAvatar, 'file'), uploadProfileAvatar);
router.post('/push-token', requireAuth, savePushToken);
router.delete('/push-token', requireAuth, removePushToken);
router.post('/change-phone/send-otp', requireAuth, otpSendLimiter, validate(changePhoneSendOtpSchema), sendChangePhoneOtp);
router.post('/change-phone/verify', requireAuth, otpVerifyLimiter, validate(changePhoneVerifySchema), verifyChangePhone);
// ---- Admin: user directory ----
router.get('/admin/users', requireAuth, authorize('admin'), adminListUsers);
router.get('/admin/users/:id', requireAuth, authorize('admin'), adminGetUserDetail);
router.patch('/admin/users/:id/status', requireAuth, authorize('admin'), adminSetUserStatus);

export default router;
