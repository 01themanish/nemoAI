import { Request, Response } from 'express';
import { Budget } from '../models/Budget';
import { conflict, notFound } from '../utils/errors';
import { getBudgetProgress } from '../services/finance.service';
import { monthKey } from '../utils/money';
import { checkBudgetAlerts } from '../services/notification.service';

export const list = async (req: Request, res: Response) => {
  const month = res.locals.query.month ?? monthKey();
  res.json({ month, items: await getBudgetProgress(req.userId, month) });
};

export const create = async (req: Request, res: Response) => {
  const exists = await Budget.exists({ user: req.userId, month: req.body.month, category: req.body.category });
  if (exists) throw conflict('You already have a budget for this category and month. Edit it instead.');
  await Budget.create({ ...req.body, user: req.userId });
  const items = await getBudgetProgress(req.userId, req.body.month);
  res.status(201).json({ item: items.find((i) => i.category === req.body.category) });
  checkBudgetAlerts(req.userId, req.body.category).catch(() => undefined);
};

export const update = async (req: Request, res: Response) => {
  const b = await Budget.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: { amount: req.body.amount } }, { new: true });
  if (!b) throw notFound('Budget not found');
  const items = await getBudgetProgress(req.userId, b.month);
  res.json({ item: items.find((i) => i.id === String(b._id)) });
};

export const remove = async (req: Request, res: Response) => {
  const r = await Budget.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Budget not found');
  res.json({ message: 'Deleted' });
};
