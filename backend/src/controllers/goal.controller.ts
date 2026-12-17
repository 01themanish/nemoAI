import { Request, Response } from 'express';
import { SavingsGoal } from '../models/SavingsGoal';
import { notFound } from '../utils/errors';
import { getGoals, goalView } from '../services/finance.service';

export const list = async (req: Request, res: Response) => res.json({ items: await getGoals(req.userId) });

export const create = async (req: Request, res: Response) => {
  const g = await SavingsGoal.create({ ...req.body, user: req.userId });
  res.status(201).json({ item: goalView(g.toObject()) });
};

export const update = async (req: Request, res: Response) => {
  const g = await SavingsGoal.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: req.body }, { new: true, runValidators: true });
  if (!g) throw notFound('Goal not found');
  res.json({ item: goalView(g.toObject()) });
};

export const contribute = async (req: Request, res: Response) => {
  const g = await SavingsGoal.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { $inc: { savedAmount: req.body.amount }, $push: { contributions: { amount: req.body.amount, note: req.body.note, date: new Date() } } },
    { new: true },
  );
  if (!g) throw notFound('Goal not found');
  res.json({ item: goalView(g.toObject()) });
};

export const remove = async (req: Request, res: Response) => {
  const r = await SavingsGoal.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Goal not found');
  res.json({ message: 'Deleted' });
};
