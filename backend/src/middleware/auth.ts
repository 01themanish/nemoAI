import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { unauthorized } from '../utils/errors';
import { User } from '../models/User';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw unauthorized();
  let sub: string;
  try {
    sub = verifyToken(header.slice(7)).sub;
  } catch {
    throw unauthorized('Your session has expired. Please log in again.');
  }
  // Make sure the account still exists (e.g. not deleted).
  const exists = await User.exists({ _id: sub });
  if (!exists) throw unauthorized('Account not found');
  req.userId = sub;
  next();
}
