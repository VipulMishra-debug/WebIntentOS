import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email address required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters'),
  department: z.string().trim().max(60).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(72),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['VIEWER', 'ANALYST', 'ADMIN']),
});
