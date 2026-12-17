import { Request, Response } from 'express';
import { FinancialProfile } from '../models/FinancialProfile';
import { User } from '../models/User';
import { Income } from '../models/Income';
import { notFound } from '../utils/errors';

/** Flatten nested partial updates into dot paths so saving one step never wipes the others. */
function flatten(obj: any, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) Object.assign(out, flatten(v, key));
    else if (v !== undefined) out[key] = v;
  }
  return out;
}

export const getProfile = async (req: Request, res: Response) => {
  const profile = (await FinancialProfile.findOne({ user: req.userId }).lean()) ?? (await FinancialProfile.create({ user: req.userId })).toObject();
  res.json({ profile });
};

// Used by onboarding (auto-save per step) and by "update financial information" in settings.
export const updateProfile = async (req: Request, res: Response) => {
  const profile = await FinancialProfile.findOneAndUpdate({ user: req.userId }, { $set: flatten(req.body) }, { new: true, upsert: true, runValidators: true });
  if (req.body.completed === true) await User.updateOne({ _id: req.userId }, { onboardingCompleted: true });
  res.json({ profile });
};

export const listIncomeSources = async (req: Request, res: Response) => {
  res.json({ items: await Income.find({ user: req.userId }).sort({ createdAt: -1 }).lean() });
};
export const createIncomeSource = async (req: Request, res: Response) => {
  res.status(201).json({ item: await Income.create({ ...req.body, user: req.userId }) });
};
export const updateIncomeSource = async (req: Request, res: Response) => {
  const item = await Income.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: req.body }, { new: true, runValidators: true });
  if (!item) throw notFound('Income source not found');
  res.json({ item });
};
export const deleteIncomeSource = async (req: Request, res: Response) => {
  const r = await Income.deleteOne({ _id: req.params.id, user: req.userId });
  if (!r.deletedCount) throw notFound('Income source not found');
  res.json({ message: 'Deleted' });
};
