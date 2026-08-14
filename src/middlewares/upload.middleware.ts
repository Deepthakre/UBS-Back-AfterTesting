import multer, { FileFilterCallback } from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import { Request } from 'express';
import { cloudinary } from '../config/cloudinary';
import { ApiError } from '../utils/ApiError';

// ============================================================
// Cloudinary-backed uploads. Two storage engines:
//
// 1. Business MEDIA (logo/cover/gallery photos) — public, unsigned
//    delivery. Cloudinary hands back a ready-to-use CDN URL directly
//    on `req.file.path`; the frontend can render it immediately.
//
// 2. Business DOCUMENTS (GST/PAN/license) — sensitive PII, uploaded
//    with Cloudinary's `type: 'authenticated'` delivery, meaning the
//    raw stored asset is NOT publicly reachable by URL. Only the
//    `public_id` is stored in our DB; a fresh, signed, time-limited
//    URL is generated on demand (see business.controller.ts
//    `adminGetDocumentUrl` / `getMyDocumentUrl`) only for the owner
//    or an admin, both of which are auth-gated routes.
// ============================================================

const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DOCUMENT_MIME_TYPES = [...IMAGE_MIME_TYPES, 'application/pdf'];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10MB

const mediaStorage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'ubs/business-media',
    resource_type: 'image',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    public_id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    // Auto-optimize on delivery (format/quality picked per requesting browser).
    transformation: [{ quality: 'auto', fetch_format: 'auto' }],
  }),
});

const documentStorage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'ubs/business-docs',
    resource_type: 'image', // Cloudinary handles PDFs fine under the image resource type
    type: 'authenticated', // not publicly reachable without a signed URL
    public_id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
  }),
});

// ---- Pathshala (Learn & Grow) lesson videos + thumbnails — admin-only uploads ----
const VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime', 'video/x-matroska', 'video/webm'];
const MAX_VIDEO_SIZE = 300 * 1024 * 1024; // 300MB

const learningVideoStorage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'ubs/pathshala-videos',
    resource_type: 'video',
    public_id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
  }),
});

const learningThumbnailStorage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'ubs/pathshala-thumbnails',
    resource_type: 'image',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    public_id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    transformation: [{ quality: 'auto', fetch_format: 'auto' }],
  }),
});

const videoFileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
  if (!VIDEO_MIME_TYPES.includes(file.mimetype)) {
    return cb(new Error('Only MP4, MOV, MKV, or WEBM video files are allowed'));
  }
  cb(null, true);
};

export const uploadLearningVideo = multer({
  storage: learningVideoStorage,
  limits: { fileSize: MAX_VIDEO_SIZE },
  fileFilter: videoFileFilter,
});

const imageFileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
  if (!IMAGE_MIME_TYPES.includes(file.mimetype)) {
    return cb(new Error('Only JPEG, PNG, or WEBP images are allowed'));
  }
  cb(null, true);
};

export const uploadLearningThumbnail = multer({
  storage: learningThumbnailStorage,
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: imageFileFilter,
});

const documentFileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
  if (!DOCUMENT_MIME_TYPES.includes(file.mimetype)) {
    return cb(new Error('Only JPEG, PNG, WEBP, or PDF files are allowed'));
  }
  cb(null, true);
};

// ---- Business media: logo, cover image, gallery photos (images only) ----
export const uploadBusinessMedia = multer({
  storage: mediaStorage,
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: imageFileFilter,
});

// ---- Business verification documents: license (image or PDF) ----
export const uploadBusinessDocument = multer({
  storage: documentStorage,
  limits: { fileSize: MAX_DOCUMENT_SIZE },
  fileFilter: documentFileFilter,
});

// ---- User avatar / profile photo — small public image ----
const avatarStorage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'ubs/avatars',
    resource_type: 'image',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    public_id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto', fetch_format: 'auto' }],
  }),
});

export const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: MAX_IMAGE_SIZE },
  fileFilter: imageFileFilter,
});

/**
 * Wraps a multer middleware so its file-type/size errors become proper
 * ApiError 400s (multer's raw errors would otherwise hit the generic
 * 500 branch of the centralized error handler).
 */
export const handleUploadErrors =
  (middleware: ReturnType<typeof multer>, field: string, maxCount = 1) =>
  (req: Request, res: any, next: any) => {
    const handler =
      maxCount === 1 ? middleware.single(field) : middleware.array(field, maxCount);

    handler(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        return next(ApiError.badRequest(`Upload failed: ${err.message}`));
      }
      if (err instanceof Error) {
        return next(ApiError.badRequest(err.message));
      }
      next();
    });
  };
