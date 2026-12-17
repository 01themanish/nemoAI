import { rateLimit } from 'express-rate-limit';

const json = (message: string) => ({ error: { code: 'RATE_LIMITED', message } });

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json('Too many requests. Please try again later.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 10000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json('Too many attempts. Please wait a few minutes.'),
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 10000 : 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: json('Nemo needs a short breather. Please try again in a minute.'),
});
