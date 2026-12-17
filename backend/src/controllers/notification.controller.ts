import { Request, Response } from 'express';
import { NotificationPreference } from '../models/NotificationPreference';
import { getPrefs } from '../services/notification.service';

const view = (p: any) => ({
  dailyReminder: p.dailyReminder,
  budgetAlerts: p.budgetAlerts,
  goalReminders: p.goalReminders,
  unusualSpending: p.unusualSpending,
  monthlySummary: p.monthlySummary,
  reminderHour: p.reminderHour,
});

export const get = async (req: Request, res: Response) => res.json({ preferences: view(await getPrefs(req.userId)) });
export const update = async (req: Request, res: Response) => {
  const p = await NotificationPreference.findOneAndUpdate({ user: req.userId }, { $set: req.body }, { new: true, upsert: true });
  res.json({ preferences: view(p) });
};
