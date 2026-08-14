import { z } from 'zod';

export const createLearningContentSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
    description: z.string().trim().min(10, 'Description (About this lesson) must be at least 10 characters').max(3000),
    category: z.enum([
      'rights', 'government_schemes', 'digital_skills', 'banking',
      'fraud_awareness', 'health', 'business', 'other',
    ]),
    language: z.string().trim().optional().default('hi'),
    duration: z.coerce.number().min(0).optional().default(0),
    videoUrl: z.string().trim().min(1, 'Please upload a video first'),
    thumbnailUrl: z.string().trim().optional(),
    tags: z.array(z.string().trim()).optional().default([]),
    isFeatured: z.boolean().optional().default(false),
  }),
});

export const updateLearningContentSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(3).max(150),
      description: z.string().trim().min(10).max(3000),
      category: z.enum([
        'rights', 'government_schemes', 'digital_skills', 'banking',
        'fraud_awareness', 'health', 'business', 'other',
      ]),
      language: z.string().trim(),
      duration: z.coerce.number().min(0),
      thumbnailUrl: z.string().trim(),
      tags: z.array(z.string().trim()),
      isFeatured: z.boolean(),
      isActive: z.boolean(),
    })
    .partial(),
});

export const listContentQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
    category: z.string().optional(),
    search: z.string().optional(),
  }),
});

export type CreateLearningContentInput = z.infer<typeof createLearningContentSchema>['body'];
export type UpdateLearningContentInput = z.infer<typeof updateLearningContentSchema>['body'];
