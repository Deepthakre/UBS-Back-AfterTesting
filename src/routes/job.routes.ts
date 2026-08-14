import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/role.middleware';
import { authLimiter } from '../middlewares/rateLimiter.middleware';
import {
  createJobSchema,
  updateJobSchema,
  listJobsQuerySchema,
  featuredJobsQuerySchema,
  applyToJobSchema,
  updateApplicationStatusSchema,
  listApplicantsQuerySchema,
} from '../validators/job.validator';
import {
  postJob,
  getJobs,
  getFeaturedJobs,
  getMyJobs,
  getJobDetail,
  editJob,
  applyForJob,
  getEmployerApplicants,
  updateApplicantStatus,
  adminGetAllJobs,
  adminUpdateJobStatus,
  removeJob,
  getApplicantDetail, 
} from '../controllers/job.controller';

const router = Router();

// ---- Admin: moderate every job on the platform ----
router.get('/admin/all', requireAuth, authorize('admin'), adminGetAllJobs);
router.patch('/admin/:id/status', requireAuth, authorize('admin'), adminUpdateJobStatus);

// ---- Business-only ----
router.post('/', requireAuth, authorize('business'), authLimiter, validate(createJobSchema), postJob);
router.get('/my', requireAuth, authorize('business'), getMyJobs);
router.get(
  '/employer/applicants',
  requireAuth,
  authorize('business'),
  validate(listApplicantsQuerySchema),
  getEmployerApplicants
);
router.get(
  '/employer/applicants/:id',
  requireAuth,
  authorize('business'),
  getApplicantDetail
);
router.patch(
  '/applications/:id/status',
  requireAuth,
  authorize('business'),
  validate(updateApplicationStatusSchema),
  updateApplicantStatus
);
router.patch('/:id', requireAuth, authorize('business'), validate(updateJobSchema), editJob);
router.delete('/:id', requireAuth, authorize('business'), removeJob);

// ---- Any authenticated user ----
router.post('/:id/apply', requireAuth, authLimiter, validate(applyToJobSchema), applyForJob);

// ---- Public ----
// IMPORTANT: '/featured' must be registered BEFORE '/:id', otherwise
// Express would treat "featured" as a job id.
router.get('/featured', validate(featuredJobsQuerySchema), getFeaturedJobs);
router.get('/', validate(listJobsQuerySchema), getJobs);
router.get('/:id', getJobDetail);

export default router;
