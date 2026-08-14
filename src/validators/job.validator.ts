import { z } from 'zod';

// Mirrors the frontend's `jobPostSchema` in src/validators/index.ts —
// keep both in sync.

export const createJobSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(5, 'Job title must be at least 5 characters').max(100),
      company: z.string().trim().min(2, 'Company name is required'),
      category: z.enum([
        'construction', 'factory', 'household', 'driver', 'security',
        'retail', 'hospitality', 'healthcare', 'it', 'finance',
        'agriculture', 'education', 'transport', 'other',
      ]),
      type: z.enum(['full_time', 'part_time', 'contract', 'gig', 'internship']),
      description: z.string().trim().min(50, 'Description must be at least 50 characters').max(2000),
      requirements: z.array(z.string().trim()).min(1, 'Add at least one requirement'),
      benefits: z.array(z.string().trim()).optional().default([]),
      salaryMin: z.coerce.number().positive('Minimum salary is required'),
      salaryMax: z.coerce.number().positive(),
      salaryPeriod: z.enum(['hourly', 'daily', 'weekly', 'monthly', 'yearly']),
      city: z.string().trim().min(1, 'City is required'),
      state: z.string().trim().min(1, 'State is required'),
      address: z.string().trim().min(5, 'Address is required'),
      openings: z.coerce.number().int().min(1).max(10000),
      experienceRequired: z.coerce.number().min(0).max(50),
      educationRequired: z.string().trim().min(1, 'Education requirement is needed'),
      deadline: z.string().trim().min(1, 'Application deadline is required'),
      contactPerson: z.string().trim().optional(),
    })
    .refine((data) => data.salaryMax >= data.salaryMin, {
      message: 'Maximum salary must be >= minimum salary',
      path: ['salaryMax'],
    }),
});

export const listJobsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
    category: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    search: z.string().optional(),
  }),
});

export const featuredJobsQuerySchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(20).optional().default(3),
  }),
});

// ---- Apply to a job ----
export const applyToJobSchema = z.object({
  body: z.object({
    coverNote: z.string().trim().max(1000).optional(),
  }),
});

// ---- Employer updates an application's status (hire/reject/shortlist) ----
export const updateApplicationStatusSchema = z.object({
  body: z.object({
    status: z.enum(['shortlisted', 'hired', 'rejected']),
  }),
});

export const listApplicantsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
    jobId: z.string().optional(),
    status: z.enum(['applied', 'shortlisted', 'hired', 'rejected']).optional(),
  }),
});

// ---- Edit an existing job (all fields optional — partial update) ----
export const updateJobSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(5).max(100),
      company: z.string().trim().min(2),
      category: z.enum([
        'construction', 'factory', 'household', 'driver', 'security',
        'retail', 'hospitality', 'healthcare', 'it', 'finance',
        'agriculture', 'education', 'transport', 'other',
      ]),
      type: z.enum(['full_time', 'part_time', 'contract', 'gig', 'internship']),
      description: z.string().trim().min(50).max(2000),
      requirements: z.array(z.string().trim()).min(1),
      benefits: z.array(z.string().trim()).optional(),
      salaryMin: z.coerce.number().positive(),
      salaryMax: z.coerce.number().positive(),
      salaryPeriod: z.enum(['hourly', 'daily', 'weekly', 'monthly', 'yearly']),
      city: z.string().trim().min(1),
      state: z.string().trim().min(1),
      address: z.string().trim().min(5),
      openings: z.coerce.number().int().min(1).max(10000),
      experienceRequired: z.coerce.number().min(0).max(50),
      educationRequired: z.string().trim().min(1),
      deadline: z.string().trim().min(1),
      contactPerson: z.string().trim().optional(),
      isActive: z.boolean().optional(),
    })
    .partial(),
});

export type CreateJobInput = z.infer<typeof createJobSchema>['body'];
export type UpdateJobInput = z.infer<typeof updateJobSchema>['body'];
export type ApplyToJobInput = z.infer<typeof applyToJobSchema>['body'];
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>['body'];
