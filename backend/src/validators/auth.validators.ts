import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100)
  .regex(/[A-Za-z]/, 'Password needs a letter')
  .regex(/\d/, 'Password needs a number');

export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
  password,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
  password: z.string().min(1, 'Password is required'),
});

export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()) });

export const resetSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  code: z.string().length(6, 'Code must be 6 digits'),
  newPassword: password,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
});

export const deleteAccountSchema = z.object({ password: z.string().min(1, 'Password is required') });

export const pushTokenSchema = z.object({ token: z.string().min(10).max(200) });
