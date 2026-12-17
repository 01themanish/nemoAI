import { Request, Response } from 'express';
import { Transaction } from '../models/Transaction';
import { notFound } from '../utils/errors';
import { parsePagination } from '../utils/pagination';
import { getMonthSummary } from '../services/finance.service';
import { monthRange, monthKey } from '../utils/money';
import { checkBudgetAlerts, checkUnusualSpending } from '../services/notification.service';
import { logger } from '../utils/logger';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const view = (t: any) => ({
  id: String(t._id),
  type: t.type,
  amount: t.amount,
  category: t.category,
  source: t.source,
  description: t.description,
  date: t.date,
  origin: t.origin,
});

function afterExpense(userId: string, amount: number, category: string) {
  // Notifications must never slow down or break saving a transaction.
  checkBudgetAlerts(userId, category).catch((e) => logger.warn('budget alert failed', { message: String(e?.message) }));
  checkUnusualSpending(userId, amount, category).catch((e) => logger.warn('unusual alert failed', { message: String(e?.message) }));
}

export const list = async (req: Request, res: Response) => {
  const q = res.locals.query;
  const { page, limit, skip } = parsePagination(q);
  const filter: Record<string, any> = { user: req.userId };
  if (q.type) filter.type = q.type;
  if (q.category) filter.category = q.category;
  if (q.month) {
    const { start, end } = monthRange(q.month);
    filter.date = { $gte: start, $lt: end };
  }
  if (q.from || q.to) {
    filter.date = { ...(filter.date ?? {}), ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lte: q.to } : {}) };
  }
  if (q.search) {
    const re = new RegExp(escapeRe(q.search), 'i');
    filter.$or = [{ description: re }, { source: re }, { category: re }];
  }
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);
  res.json({ items: items.map(view), page, limit, total, hasMore: skip + items.length < total });
};

export const summary = async (req: Request, res: Response) => {
  res.json(await getMonthSummary(req.userId, res.locals.query.month ?? monthKey()));
};

export const getOne = async (req: Request, res: Response) => {
  const t = await Transaction.findOne({ _id: req.params.id, user: req.userId }).lean();
  if (!t) throw notFound('Transaction not found');
  res.json({ item: view(t) });
};

export const create = async (req: Request, res: Response) => {
  const body = req.body;
  if (body.type === 'income' && !body.source) body.source = body.category;
  const t = await Transaction.create({ ...body, user: req.userId, origin: 'manual' });
  if (t.type === 'expense') afterExpense(req.userId, t.amount, t.category);
  res.status(201).json({ item: view(t) });
};

export const update = async (req: Request, res: Response) => {
  // Never allow ownership or import metadata to be changed from the client.
  const { type, amount, category, source, description, date } = req.body;
  const set = Object.fromEntries(Object.entries({ type, amount, category, source, description, date }).filter(([, v]) => v !== undefined));
  const t = await Transaction.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: set }, { new: true, runValidators: true });
  if (!t) throw notFound('Transaction not found');
  if (t.type === 'expense') afterExpense(req.userId, t.amount, t.category);
  res.json({ item: view(t) });
};

export const remove = async (req: Request, res: Response) => {
  const r = await Transaction.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Transaction not found');
  res.json({ message: 'Deleted' });
};
