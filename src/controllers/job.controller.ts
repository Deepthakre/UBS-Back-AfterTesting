import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { CreateJobInput, UpdateJobInput, ApplyToJobInput, UpdateApplicationStatusInput } from '../validators/job.validator';
import {
  createJob,
  listJobs,
  listFeaturedJobs,
  findJobById,
  listMyJobs,
  updateJob,
  applyToJob,
  listApplicantsForEmployer,
  updateApplicationStatus,
  listAllJobsForAdmin,
  adminSetJobStatus,
  deleteJob,
  getApplicantDetailForEmployer,
} from '../services/job.service';

// ===================================================================
// POST /jobs
// Business-role only. Creates a job posting linked to the caller's
// approved business.
// ===================================================================
export const postJob = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as CreateJobInput;
  const job = await createJob({ employerId: req.user!.id, data });
  res.status(201).json(new ApiResponse(201, 'Job posted successfully', job.toJSON()));
});

// ===================================================================
// GET /jobs?page=&limit=&category=&city=&state=&search=
// Public, paginated job listing.
// ===================================================================
export const getJobs = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, category, city, state, search } = req.query as unknown as {
    page: number; limit: number; category?: string; city?: string; state?: string; search?: string;
  };

  const { items, pagination } = await listJobs({ page, limit, category, city, state, search });

  res.status(200).json(
    new ApiResponse(200, 'Jobs fetched', {
      items: items.map((j) => j.toJSON()),
      pagination,
    })
  );
});

// ===================================================================
// GET /jobs/featured?limit=3
// Public — latest N active jobs, for the Home screen's Featured Jobs.
// ===================================================================
export const getFeaturedJobs = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number((req.query as any).limit) || 3;
  const items = await listFeaturedJobs(limit);
  res.status(200).json(new ApiResponse(200, 'Featured jobs fetched', items.map((j) => j.toJSON())));
});

// ===================================================================
// GET /jobs/my?page=&limit=
// Business-role only — jobs posted by the caller.
// ===================================================================
export const getMyJobs = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const { items, pagination } = await listMyJobs(req.user!.id, page, limit);

  res.status(200).json(
    new ApiResponse(200, 'Your jobs fetched', {
      items: items.map((j) => j.toJSON()),
      pagination,
    })
  );
});

// ===================================================================
// GET /jobs/:id
// Public — single job detail.
// ===================================================================
export const getJobDetail = asyncHandler(async (req: Request, res: Response) => {
  const job = await findJobById(req.params.id);
  if (!job) throw ApiError.notFound('Job not found');
  res.status(200).json(new ApiResponse(200, 'Job fetched', job.toJSON()));
});

// ===================================================================
// PATCH /jobs/:id
// Business-role only, owner-only. Edits an existing job posting.
// ===================================================================
export const editJob = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body as UpdateJobInput;
  const job = await updateJob(req.params.id, req.user!.id, data);
  res.status(200).json(new ApiResponse(200, 'Job updated successfully', job.toJSON()));
});

// ===================================================================
// POST /jobs/:id/apply
// Any authenticated user — applies to a job. One application per
// user per job (enforced at the DB level with a unique index).
// ===================================================================
export const applyForJob = asyncHandler(async (req: Request, res: Response) => {
  const { coverNote } = req.body as ApplyToJobInput;
  const application = await applyToJob({
    jobId: req.params.id,
    applicantId: req.user!.id,
    coverNote,
  });
  res.status(201).json(new ApiResponse(201, 'Application submitted successfully', application.toJSON()));
});

// ===================================================================
// GET /jobs/employer/applicants?page=&limit=&jobId=&status=
// Business-role only. Lists applicants across all of the caller's
// job postings (or a single job, via ?jobId=).
// ===================================================================
export const getEmployerApplicants = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const jobId = req.query.jobId as string | undefined;
  const status = req.query.status as string | undefined;

  const { items, pagination } = await listApplicantsForEmployer({
    employerId: req.user!.id,
    page,
    limit,
    jobId,
    status,
  });

  res.status(200).json(
    new ApiResponse(200, 'Applicants fetched', {
      items: items.map((a: any) => a.toJSON()),
      pagination,
    })
  );
});

// ===================================================================
// GET /jobs/employer/applicants/:id
// Business-role only, owner-only. Full detail for a single applicant —
// their user profile + saved Resume — so the employer can review
// everything before choosing Hire/Reject.
// ===================================================================
export const getApplicantDetail = asyncHandler(async (req: Request, res: Response) => {
  const detail = await getApplicantDetailForEmployer({
    applicationId: req.params.id,
    employerId: req.user!.id,
  });
  res.status(200).json(new ApiResponse(200, 'Applicant detail fetched', detail));
});

// ===================================================================
// PATCH /jobs/applications/:id/status   { status: 'shortlisted'|'hired'|'rejected' }
// Business-role only, owner-only (must own the job the application is for).
// ===================================================================
export const updateApplicantStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as UpdateApplicationStatusInput;
  const application = await updateApplicationStatus(req.params.id, req.user!.id, status);
  res.status(200).json(new ApiResponse(200, `Applicant marked as ${status}`, application.toJSON()));
});

// ===================================================================
// GET /jobs/admin/all?page=&limit=&search=&category=&status=
// Admin-only, paginated listing of EVERY job on the platform
// (across all employers/businesses) — for moderation.
// ===================================================================
export const adminGetAllJobs = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const search = req.query.search as string | undefined;
  const category = req.query.category as string | undefined;
  const status = req.query.status as 'active' | 'inactive' | undefined;

  const { items, pagination } = await listAllJobsForAdmin({ page, limit, search, category, status });

  res.status(200).json(
    new ApiResponse(200, 'Jobs fetched', {
      items: items.map((j: any) => j.toJSON()),
      pagination,
    })
  );
});

// ===================================================================
// PATCH /jobs/admin/:id/status   { isActive: boolean }
// Admin-only. Activates/deactivates any job (moderation action).
// ===================================================================
export const adminUpdateJobStatus = asyncHandler(async (req: Request, res: Response) => {
  const { isActive } = req.body as { isActive: boolean };
  const job = await adminSetJobStatus(req.params.id, isActive);
  res.status(200).json(new ApiResponse(200, `Job ${isActive ? 'activated' : 'deactivated'}`, job.toJSON()));
});

// ===================================================================
// DELETE /jobs/:id
// Business-role only, owner-only. Permanently deletes a job posting.
// ===================================================================
export const removeJob = asyncHandler(async (req: Request, res: Response) => {
  await deleteJob(req.params.id, req.user!.id);
  res.status(200).json(new ApiResponse(200, 'Job deleted successfully'));
});