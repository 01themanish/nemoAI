import { Request, Response } from 'express';
import { getDashboard } from '../services/finance.service';
import { monthKey } from '../utils/money';

export const dashboard = async (req: Request, res: Response) => {
  res.json(await getDashboard(req.userId, res.locals.query.month ?? monthKey()));
};
