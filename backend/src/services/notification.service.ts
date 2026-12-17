import { Expo, ExpoPushMessage } from 'expo-server-sdk';
import cron from 'node-cron';
import { User } from '../models/User';
import { NotificationPreference } from '../models/NotificationPreference';
import { Transaction } from '../models/Transaction';
import { SavingsGoal } from '../models/SavingsGoal';
import { getBudgetProgress, getMonthSummary } from './finance.service';
import { monthKey, monthRange, formatINR } from '../utils/money';
import { logger } from '../utils/logger';

const expo = new Expo();
const TZ = process.env.APP_TIMEZONE || 'Asia/Kolkata';

export async function getPrefs(userId: string) {
  return (await NotificationPreference.findOne({ user: userId })) ?? (await NotificationPreference.create({ user: userId }));
}

export async function sendPush(userId: string, title: string, body: string, data: Record<string, unknown> = {}) {
  const user = await User.findById(userId, { expoPushTokens: 1 }).lean();
  const tokens = (user?.expoPushTokens ?? []).filter((t) => Expo.isExpoPushToken(t));
  if (!tokens.length) return 0;
  const messages: ExpoPushMessage[] = tokens.map((to) => ({ to, title, body, data, sound: 'default', channelId: 'default' }));
  try {
    const tickets = await expo.sendPushNotificationsAsync(messages);
    // Drop tokens Expo says are no longer registered.
    const dead = tickets.flatMap((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? [tokens[i]] : []));
    if (dead.length) await User.updateOne({ _id: userId }, { $pull: { expoPushTokens: { $in: dead } } });
    return tokens.length - dead.length;
  } catch (e: any) {
    logger.error('Push send failed', { message: String(e?.message).slice(0, 150) });
    return 0;
  }
}

/** Called after an expense is saved. Sends one alert per threshold per budget per month. */
export async function checkBudgetAlerts(userId: string, expenseCategory: string) {
  const prefs = await getPrefs(userId);
  if (!prefs.budgetAlerts) return;
  const month = monthKey();
  const progress = await getBudgetProgress(userId, month);
  for (const b of progress.filter((p) => p.category === 'overall' || p.category === expenseCategory)) {
    const level = b.status === 'over' ? 'over' : b.status === 'near' ? 'near' : null;
    if (!level) continue;
    const key = `${month}:${b.category}`;
    const sent = prefs.lastBudgetAlert?.get(key);
    if (sent === 'over' || sent === level) continue;
    prefs.lastBudgetAlert.set(key, level);
    const label = b.category === 'overall' ? 'monthly' : b.category;
    await sendPush(
      userId,
      level === 'over' ? 'Budget limit crossed' : 'Budget almost used up',
      level === 'over' ? `You are over your ${label} budget by ${formatINR(Math.abs(b.remaining))}.` : `You have used ${b.percent}% of your ${label} budget.`,
      { screen: 'budgets' },
    );
  }
  await prefs.save();
}

/** Flags an expense that is much larger than the user's usual (needs enough history to be meaningful). */
export async function checkUnusualSpending(userId: string, amount: number, category: string) {
  const prefs = await getPrefs(userId);
  if (!prefs.unusualSpending) return;
  const since = new Date(Date.now() - 90 * 86_400_000);
  const [stats] = await Transaction.aggregate([
    { $match: { user: (await User.findById(userId, { _id: 1 }).lean())?._id, type: 'expense', date: { $gte: since } } },
    { $group: { _id: null, avg: { $avg: '$amount' }, n: { $sum: 1 } } },
  ]);
  if (!stats || stats.n < 10) return;
  if (amount >= stats.avg * 4 && amount >= 1000) {
    await sendPush(userId, 'Unusual spending', `A ${formatINR(amount)} ${category} expense is much higher than your usual spend.`, { screen: 'transactions' });
  }
}

const localParts = () => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', day: '2-digit', weekday: 'short', hour12: false }).formatToParts(new Date());
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { hour: parseInt(get('hour'), 10) % 24, day: parseInt(get('day'), 10), weekday: get('weekday') };
};

export async function runHourly() {
  const { hour, day, weekday } = localParts();
  const prefs = await NotificationPreference.find({}).lean();
  for (const p of prefs) {
    const userId = String(p.user);
    if (p.dailyReminder && p.reminderHour === hour) {
      // Server side reminder is only sent if there are no expenses today; the app also schedules a local daily reminder.
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const today = await Transaction.exists({ user: userId, createdAt: { $gte: start } });
      if (!today) await sendPush(userId, 'Quick money check', "Did you spend anything today? Add it in a few taps.", { screen: 'add' });
    }
    if (p.goalReminders && weekday === 'Sun' && p.reminderHour === hour) {
      const goal = await SavingsGoal.findOne({ user: userId, $expr: { $lt: ['$savedAmount', '$targetAmount'] } }).sort({ updatedAt: 1 }).lean();
      if (goal) await sendPush(userId, 'Savings goal check-in', `Add a little to "${goal.name}" this week to keep moving.`, { screen: 'goals' });
    }
    if (p.monthlySummary && day === 1 && hour === 9) {
      const prev = new Date(monthRange(monthKey()).start);
      prev.setMonth(prev.getMonth() - 1);
      const s = await getMonthSummary(userId, monthKey(prev));
      if (s.transactionCount > 0) {
        await sendPush(userId, 'Your monthly summary is ready', `Last month: income ${formatINR(s.income)}, spent ${formatINR(s.expense)}.`, { screen: 'home' });
      }
    }
  }
}

export function startScheduler() {
  if (process.env.NODE_ENV === 'test') return;
  cron.schedule('0 * * * *', () => runHourly().catch((e) => logger.error('Scheduler failed', { message: String(e?.message) })), { timezone: TZ });
  logger.info(`Notification scheduler started (${TZ})`);
}
