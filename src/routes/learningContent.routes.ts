import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import {
  uploadLearningVideo,
  uploadLearningThumbnail,
  handleUploadErrors,
} from '../middlewares/upload.middleware';
import {
  createLearningContentSchema,
  updateLearningContentSchema,
  listContentQuerySchema,
} from '../validators/learningContent.validator';
import {
  uploadVideoFile,
  uploadThumbnailFile,
  createContent,
  getContentList,
  getContentDetail,
  completeContent,
  adminGetContentList,
  adminUpdateContent,
  adminDeleteContent,
} from '../controllers/learningContent.controller';

const router = Router();

// ---- Admin: upload + manage lessons ----
router.post(
  '/admin/upload-video',
  requireAuth,
  authorize('admin'),
  handleUploadErrors(uploadLearningVideo, 'file'),
  uploadVideoFile
);
router.post(
  '/admin/upload-thumbnail',
  requireAuth,
  authorize('admin'),
  handleUploadErrors(uploadLearningThumbnail, 'file'),
  uploadThumbnailFile
);
router.post('/admin/content', requireAuth, authorize('admin'), validate(createLearningContentSchema), createContent);
router.get('/admin/content', requireAuth, authorize('admin'), validate(listContentQuerySchema), adminGetContentList);
router.patch('/admin/content/:id', requireAuth, authorize('admin'), validate(updateLearningContentSchema), adminUpdateContent);
router.delete('/admin/content/:id', requireAuth, authorize('admin'), adminDeleteContent);

// ---- Any authenticated user ----
router.post('/content/:id/complete', requireAuth, completeContent);

// ---- Public ----
router.get('/content', validate(listContentQuerySchema), getContentList);
router.get('/content/:id', getContentDetail);

export default router;
