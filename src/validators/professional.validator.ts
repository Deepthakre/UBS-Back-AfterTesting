import { z } from 'zod';

const phone = z
  .string({ required_error: 'Phone number is required' })
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

const optionalPhone = phone.optional().or(z.literal('').transform(() => undefined));

export const createProfessionalSchema = z.object({
  body: z.object({
    type: z.enum(['lawyer', 'ca']),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    photo: z.string().trim().optional(),
    phone,
    whatsappNumber: optionalPhone,
    licenseNumber: z.string().trim().min(2, 'Bar Council / ICAI membership number is required'),
    specializations: z.array(z.string().trim()).min(1, 'Add at least one specialization'),
    experience: z.coerce.number().min(0).max(60),
    location: z.string().trim().min(2, 'Location is required'),
    languages: z.array(z.string().trim()).optional().default(['hi']),
    bio: z.string().trim().min(10, 'Bio must be at least 10 characters').max(1000),
    isAvailable: z.boolean().optional().default(true),
  }),
});

export const updateProfessionalSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100),
      photo: z.string().trim(),
      phone,
      whatsappNumber: optionalPhone,
      licenseNumber: z.string().trim().min(2),
      specializations: z.array(z.string().trim()).min(1),
      experience: z.coerce.number().min(0).max(60),
      location: z.string().trim().min(2),
      languages: z.array(z.string().trim()),
      bio: z.string().trim().min(10).max(1000),
      isAvailable: z.boolean(),
      isVerified: z.boolean(),
      isActive: z.boolean(),
    })
    .partial(),
});

export const listProfessionalsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
    type: z.enum(['lawyer', 'ca']).optional(),
    specialization: z.string().optional(),
    search: z.string().optional(),
  }),
});

export type CreateProfessionalInput = z.infer<typeof createProfessionalSchema>['body'];
export type UpdateProfessionalInput = z.infer<typeof updateProfessionalSchema>['body'];
