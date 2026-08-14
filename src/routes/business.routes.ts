import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import { otpSendLimiter, otpVerifyLimiter, authLimiter } from '../middlewares/rateLimiter.middleware';
import {
  uploadBusinessMedia,
  uploadBusinessDocument,
  handleUploadErrors,
} from '../middlewares/upload.middleware';
import {
  businessRegistrationSchema,
  businessSendOtpSchema,
  businessVerifyOtpSchema,
  businessReviewSchema,
} from '../validators/business.validator';
import {
  sendBusinessOtp,
  verifyBusinessOtp,
  registerBusiness,
  getMyBusiness,
  uploadMediaFile,
  uploadDocumentFile,
  getMyDocumentUrl,
  adminListBusinesses,
  adminGetBusiness,
  adminReviewBusiness,
  adminGetDocumentUrl,
  getDirectory,
  getDirectoryDetail,
} from '../controllers/business.controller';

const router = Router();

// ---- Public: business directory (Vyapar module) ----
// IMPORTANT: registered before '/register' etc. purely for readability —
// there's no path-collision risk since these are nested under '/directory'.
router.get('/directory', getDirectory);
router.get('/directory/:id', getDirectoryDetail);

// ---- Public: mobile verification + registration (mirrors user auth) ----
router.post('/send-otp', otpSendLimiter, validate(businessSendOtpSchema), sendBusinessOtp);
router.post('/verify-otp', otpVerifyLimiter, validate(businessVerifyOtpSchema), verifyBusinessOtp);
router.post('/register', authLimiter, validate(businessRegistrationSchema), registerBusiness);

// ---- Owner (any logged-in user who submitted an application) ----
router.get('/me', requireAuth, getMyBusiness);
router.get('/me/document-url', requireAuth, getMyDocumentUrl);

router.post('/me/media', requireAuth, handleUploadErrors(uploadBusinessMedia, 'file'), uploadMediaFile);

router.post(
  '/me/document',
  requireAuth,
  handleUploadErrors(uploadBusinessDocument, 'file'),
  uploadDocumentFile
);

// ---- Admin: review queue ----
router.get('/admin/list', requireAuth, authorize('admin'), adminListBusinesses);
router.get('/admin/:id', requireAuth, authorize('admin'), adminGetBusiness);
router.get('/admin/:id/document-url', requireAuth, authorize('admin'), adminGetDocumentUrl);
router.patch(
  '/admin/:id/review',
  requireAuth,
  authorize('admin'),
  validate(businessReviewSchema),
  adminReviewBusiness
);

export default router;
