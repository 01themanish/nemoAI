import { z } from 'zod';
import { Types } from 'mongoose';

export const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), 'Invalid id');
export const monthStr = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use format YYYY-MM');
export const amount = z.coerce.number().positive('Amount must be more than 0').max(1_000_000_000).transform((n) => Math.round(n * 100) / 100);
export const nonNegative = z.coerce.number().min(0).max(1_000_000_000);
export const isoDate = z.coerce.date();
