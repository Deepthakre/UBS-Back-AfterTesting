import { FilterQuery, Types } from 'mongoose';
import { JobModel, IJob } from '../models/job.model';
import { JobApplicationModel } from '../models/jobApplication.model';
import { BusinessModel } from '../models/business.model';
import { UserModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { CreateJobInput } from '../validators/job.validator';
import { sendPushToUser, sendPushToUsers } from './push.service';
import { createNotificationsForUsers } from './notification.service';
import { ResumeModel } from '../models/resume.model';
interface CreateJobParams {
  employerId: string;
  data: CreateJobInput;
}

export const createJob = async ({ employerId, data }: CreateJobParams) => {
  const business = await BusinessModel.findOne({ owner: new Types.ObjectId(employerId) });

  if (!business) {
    throw ApiError.notFound('No business found for this account');
  }
  if (business.status !== 'approved') {
    throw ApiError.forbidden('Your business must be approved before you can post jobs');
  }

  const job = await JobModel.create({
    employer: new Types.ObjectId(employerId),
    business: business._id,
    title: data.title,
    company: data.company || business.businessName,
    companyLogo: business.media?.logoUrl,
    category: data.category,
    type: data.type,
    description: data.description,
    requirements: data.requirements,
    benefits: data.benefits ?? [],
    salary: {
      min: data.salaryMin,
      max: data.salaryMax,
      currency: 'INR',
      period: data.salaryPeriod,
    },
    location: {
      city: data.city,
      state: data.state,
      address: data.address,
      isRemote: false,
    },
    openings: data.openings,
    experienceRequired: data.experienceRequired,
    educationRequired: data.educationRequired,
    contactPerson: data.contactPerson,
    expiresAt: new Date(data.deadline),
    isubsVerified: true, // only approved businesses reach this point
  });

  UserModel.find({ role: 'user', status: 'active' })
    .select('_id')
    .limit(500)
    .then((users) => {
      const userIds = users.map((u) => String(u._id));
      if (userIds.length === 0) return;
    createNotificationsForUsers(userIds, {
        type: 'new_job',
        title: 'New Job Posted 💼',
        body: `${job.title} at ${job.company} — ${job.location.city}`,
        actionUrl: `/rozgar/job/${job._id}`,
      }).catch(() => {});
      return sendPushToUsers(
        userIds,
        'New Job Posted 💼',
        `${job.title} at ${job.company} — ${job.location.city}`,
        { type: 'new_job', jobId: String(job._id) }
      );
    })
    .catch(() => {});

  return job;
};

interface ListJobsParams {
  page: number;
  limit: number;
  category?: string;
  city?: string;
  state?: string;
  search?: string;
}

export const listJobs = async ({ page, limit, category, city, state, search }: ListJobsParams) => {
  const query: FilterQuery<IJob> = { isActive: true };
  if (category) query.category = category;
  if (city) query['location.city'] = new RegExp(city, 'i');
  if (state) query['location.state'] = new RegExp(state, 'i');
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { company: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    JobModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    JobModel.countDocuments(query),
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

export const listFeaturedJobs = async (limit: number) => {
  return JobModel.find({ isActive: true }).sort({ createdAt: -1 }).limit(limit);
};

export const findJobById = (id: string) => JobModel.findById(id);

export const listMyJobs = async (employerId: string, page: number, limit: number) => {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const query = { employer: new Types.ObjectId(employerId) };

  const [items, total] = await Promise.all([
    JobModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    JobModel.countDocuments(query),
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

// ============================================================
// Admin: view/moderate every job on the platform (any employer)
// ============================================================
interface ListAllJobsParams {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  status?: 'active' | 'inactive';
}

export const listAllJobsForAdmin = async ({ page, limit, search, category, status }: ListAllJobsParams) => {
  const query: FilterQuery<IJob> = {};
  if (category && category !== 'all') query.category = category as any;
  if (status === 'active') query.isActive = true;
  if (status === 'inactive') query.isActive = false;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { company: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    JobModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('employer', 'name phone email')
      .populate('business', 'businessName'),
    JobModel.countDocuments(query),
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
 * Admin activates/deactivates any job on the platform (e.g. moderating
 * a reported or scammy listing) — bypasses the owner-only check that
 * `updateJob` (employer self-edit) enforces.
 */
export const adminSetJobStatus = async (jobId: string, isActive: boolean) => {
  const job = await JobModel.findByIdAndUpdate(jobId, { $set: { isActive } }, { new: true });
  if (!job) throw ApiError.notFound('Job not found');
  return job;
};

// ============================================================
// Edit an existing job — owner-only (the business that posted it).
// ============================================================
export const updateJob = async (jobId: string, employerId: string, data: Partial<CreateJobInput> & { isActive?: boolean }) => {
  const job = await JobModel.findById(jobId);
  if (!job) throw ApiError.notFound('Job not found');

  if (String(job.employer) !== employerId) {
    throw ApiError.forbidden('You do not have permission to edit this job');
  }

  if (data.title !== undefined) job.title = data.title;
  if (data.company !== undefined) job.company = data.company;
  if (data.category !== undefined) job.category = data.category as any;
  if (data.type !== undefined) job.type = data.type as any;
  if (data.description !== undefined) job.description = data.description;
  if (data.requirements !== undefined) job.requirements = data.requirements;
  if (data.benefits !== undefined) job.benefits = data.benefits;
  if (data.salaryMin !== undefined) job.salary.min = data.salaryMin;
  if (data.salaryMax !== undefined) job.salary.max = data.salaryMax;
  if (data.salaryPeriod !== undefined) job.salary.period = data.salaryPeriod as any;
  if (data.city !== undefined) job.location.city = data.city;
  if (data.state !== undefined) job.location.state = data.state;
  if (data.address !== undefined) job.location.address = data.address;
  if (data.openings !== undefined) job.openings = data.openings;
  if (data.experienceRequired !== undefined) job.experienceRequired = data.experienceRequired;
  if (data.educationRequired !== undefined) job.educationRequired = data.educationRequired;
  if (data.contactPerson !== undefined) job.contactPerson = data.contactPerson;
  if (data.deadline !== undefined) job.expiresAt = new Date(data.deadline);
  if (data.isActive !== undefined) job.isActive = data.isActive;

  await job.save();
  return job;
};

// ============================================================
// Applications
// ============================================================
interface ApplyToJobParams {
  jobId: string;
  applicantId: string;
  coverNote?: string;
}

export const applyToJob = async ({ jobId, applicantId, coverNote }: ApplyToJobParams) => {
  const job = await JobModel.findById(jobId);
  if (!job) throw ApiError.notFound('Job not found');
  if (!job.isActive) throw ApiError.badRequest('This job is no longer accepting applications');

  if (String(job.employer) === applicantId) {
    throw ApiError.badRequest('You cannot apply to your own job posting');
  }

  const existing = await JobApplicationModel.findOne({
    job: new Types.ObjectId(jobId),
    applicant: new Types.ObjectId(applicantId),
  });
  if (existing) {
    throw ApiError.conflict('You have already applied to this job');
  }

  const application = await JobApplicationModel.create({
    job: job._id,
    applicant: new Types.ObjectId(applicantId),
    employer: job.employer,
    coverNote,
  });

  job.applicantsCount += 1;
  await job.save();

  const applicant = await UserModel.findById(applicantId).select('name');
  sendPushToUser({
    userId: String(job.employer),
    title: 'New Job Application',
    body: `${applicant?.name ?? 'Someone'} applied for "${job.title}"`,
    data: { type: 'job_application', jobId: String(job._id) },
  }).catch(() => {});

  return application;
};

interface ListApplicantsParams {
  employerId: string;
  page: number;
  limit: number;
  jobId?: string;
  status?: string;
}

export const listApplicantsForEmployer = async ({
  employerId,
  page,
  limit,
  jobId,
  status,
}: ListApplicantsParams) => {
  const query: FilterQuery<any> = { employer: new Types.ObjectId(employerId) };
  if (jobId) query.job = new Types.ObjectId(jobId);
  if (status) query.status = status;

  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    JobApplicationModel.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('applicant', 'name phone email avatar trustScore')
      .populate('job', 'title company'),
    JobApplicationModel.countDocuments(query),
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

// ============================================================
// GET one applicant's full profile (employer clicks an applicant
// on the Applicants screen) — user details + their saved Resume,
// so the employer sees everything before deciding Hire/Reject.
// ============================================================
interface ApplicantDetailParams {
  applicationId: string;
  employerId: string;
}

export const getApplicantDetailForEmployer = async ({
  applicationId,
  employerId,
}: ApplicantDetailParams) => {
  if (!Types.ObjectId.isValid(applicationId)) {
    throw ApiError.badRequest('Invalid application id');
  }

  const application = await JobApplicationModel.findById(applicationId)
    .populate(
      'applicant',
      'name phone email avatar trustScore verificationStatus isPhoneVerified ' +
        'currentCity homeState homeDistrict gender employmentStatus ' +
        'highestQualification skills language ubsId createdAt'
    )
    .populate('job', 'title company category type location salary openings');

  if (!application) throw ApiError.notFound('Application not found');

  // Owner-only — an employer can only view applicants on their own job postings.
  if (String(application.employer) !== employerId) {
    throw ApiError.forbidden('You do not have permission to view this applicant');
  }

  const applicantId = (application.applicant as any)?._id ?? application.applicant;
  const resume = await ResumeModel.findOne({ user: applicantId }).lean();

  return {
    application: application.toJSON(),
    resume: resume ?? null,
  };
};

export const updateApplicationStatus = async (
  applicationId: string,
  employerId: string,
  status: 'shortlisted' | 'hired' | 'rejected'
) => {
  const application = await JobApplicationModel.findById(applicationId);
  if (!application) throw ApiError.notFound('Application not found');

  if (String(application.employer) !== employerId) {
    throw ApiError.forbidden('You do not have permission to update this application');
  }

  application.status = status;
  await application.save();

  const job = await JobModel.findById(application.job).select('title');
  const statusLabel = status === 'hired' ? 'Hired 🎉' : status === 'rejected' ? 'Not Selected' : 'Shortlisted';
  sendPushToUser({
    userId: String(application.applicant),
    title: `Application Update: ${statusLabel}`,
    body: `Your application for "${job?.title ?? 'a job'}" is now ${status}.`,
    data: { type: 'application_status', applicationId: String(application._id), status },
  }).catch(() => {});

  return application;
};

export const deleteJob = async (jobId: string, employerId: string): Promise<void> => {
  const job = await JobModel.findById(jobId);
  if (!job) throw ApiError.notFound('Job not found');

  if (String(job.employer) !== employerId) {
    throw ApiError.forbidden('You do not have permission to delete this job');
  }

  await JobModel.findByIdAndDelete(jobId);
};
