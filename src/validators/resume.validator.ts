import { z } from 'zod';

const experienceSchema = z.object({
  position: z.string().trim().min(1, 'Position is required').max(100),
  company: z.string().trim().min(1, 'Company is required').max(100),
  location: z.string().trim().max(100).optional(),
  startDate: z.string().trim().max(20).optional(),
  endDate: z.string().trim().max(20).optional(),
  isCurrent: z.boolean().optional(),
});

const educationSchema = z.object({
  degree: z.string().trim().min(1, 'Degree is required').max(100),
  institution: z.string().trim().min(1, 'Institution is required').max(150),
  field: z.string().trim().min(2).max(100),
 startYear: z.number().min(1950).max(new Date().getFullYear()),
  endYear: z.string().trim().max(10).optional(),
});

export const resumeSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100),
  objective: z.string().trim().max(1000).optional(),
  skills: z.array(z.string().trim().min(1).max(50)).max(30, 'Maximum 30 skills allowed').default([]),
  experience: z.array(experienceSchema).max(20).default([]),
  education: z.array(educationSchema).max(20).default([]),
});

export type ResumeInput = z.infer<typeof resumeSchema>;