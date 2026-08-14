import { z } from 'zod';

const urlOrEmpty = z.string().trim().url('Enter a valid URL').optional().or(z.literal('').transform(() => undefined));

export const createSchemeSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Scheme name must be at least 3 characters').max(150),
    nameHi: z.string().trim().min(1, 'Hindi name is required').max(150),
    category: z.enum([
      'health', 'pension', 'education', 'housing', 'labour',
      'women', 'disability', 'insurance', 'employment', 'other',
    ]),
    icon: z.string().trim().optional().default('📋'),
    image: z.string().trim().optional(),
    shortDescription: z.string().trim().min(10, 'Short description must be at least 10 characters').max(300),
    about: z.string().trim().min(20, 'About section must be at least 20 characters').max(5000),
    benefits: z.array(z.string().trim()).min(1, 'Add at least one benefit'),
    eligibility: z.array(z.string().trim()).min(1, 'Add at least one eligibility criterion'),
    requiredDocuments: z.array(z.string().trim()).optional().default([]),
    howToApply: z.array(z.string().trim()).min(1, 'Add at least one application step'),
    financialBenefits: z.string().trim().max(2000).optional(),
    importantNotes: z.string().trim().max(2000).optional(),
    officialWebsite: urlOrEmpty,
    applyLink: urlOrEmpty,
    pdfLink: urlOrEmpty,
    helplineNumber: z.string().trim().max(30).optional(),
    lastUpdated: z.string().trim().optional(),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateSchemeSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(3).max(150),
      nameHi: z.string().trim().min(1).max(150),
      category: z.enum([
        'health', 'pension', 'education', 'housing', 'labour',
        'women', 'disability', 'insurance', 'employment', 'other',
      ]),
      icon: z.string().trim(),
      image: z.string().trim(),
      shortDescription: z.string().trim().min(10).max(300),
      about: z.string().trim().min(20).max(5000),
      benefits: z.array(z.string().trim()).min(1),
      eligibility: z.array(z.string().trim()).min(1),
      requiredDocuments: z.array(z.string().trim()),
      howToApply: z.array(z.string().trim()).min(1),
      financialBenefits: z.string().trim().max(2000),
      importantNotes: z.string().trim().max(2000),
      officialWebsite: urlOrEmpty,
      applyLink: urlOrEmpty,
      pdfLink: urlOrEmpty,
      helplineNumber: z.string().trim().max(30),
      lastUpdated: z.string().trim(),
      isActive: z.boolean(),
    })
    .partial(),
});

export const listSchemesQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(5),
    category: z.string().optional(),
    search: z.string().optional(),
  }),
});

export const adminListSchemesQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    category: z.string().optional(),
    status: z.enum(['active', 'inactive']).optional(),
    search: z.string().optional(),
  }),
});

export type CreateSchemeInput = z.infer<typeof createSchemeSchema>['body'];
export type UpdateSchemeInput = z.infer<typeof updateSchemeSchema>['body'];
