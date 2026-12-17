import { Request, Response, NextFunction } from 'express';
import { ZodType } from 'zod';
import { AppError } from '../utils/errors';

function fail(err: any): never {
  const details = err.issues.map((i: any) => ({ field: i.path.join('.'), message: i.message }));
  throw new AppError(400, details[0] ? `${details[0].field || 'Input'}: ${details[0].message}` : 'Invalid input', 'VALIDATION_ERROR', details);
}

export const validateBody = (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
  const r = schema.safeParse(req.body ?? {});
  if (!r.success) fail(r.error);
  req.body = r.data;
  next();
};

/** Parsed query is stored in res.locals.query (req.query is read-only in Express 5). */
export const validateQuery = (schema: ZodType) => (req: Request, res: Response, next: NextFunction) => {
  const r = schema.safeParse(req.query);
  if (!r.success) fail(r.error);
  res.locals.query = r.data;
  next();
};
