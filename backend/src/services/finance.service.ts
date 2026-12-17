import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction';
import { Budget } from '../models/Budget';
import { SavingsGoal } from '../models/SavingsGoal';
import { FinancialProfile } from '../models/FinancialProfile';
import { Income } from '../models/Income';
import { monthKey, monthRange, round2 } from '../utils/money';

const oid = (id: string) => new mongoose.Types.ObjectId(id);

export interface MonthSummary {
  month: string;
  income: number;
  expense: number;
  balance: number;
  transactionCount: number;
  byCategory: { category: string; amount: number; percent: number }[];
}

export async function getMonthSummary(userId: string, month: string = monthKey()): Promise<MonthSummary> {
  const { start, end } = monthRange(month);
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), date: { $gte: start, $lt: end } } },
    { $group: { _id: { type: '$type', category: '$category' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  let income = 0;
  let expense = 0;
  let count = 0;
  const cats: Record<string, number> = {};
  for (const r of rows) {
    count += r.count;
    if (r._id.type === 'income') income += r.total;
    else {
      expense += r.total;
      cats[r._id.category] = (cats[r._id.category] ?? 0) + r.total;
    }
  }
  const byCategory = Object.entries(cats)
    .map(([category, amount]) => ({
      category,
      amount: round2(amount),
      percent: expense > 0 ? Math.round((amount / expense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  return {
    month,
    income: round2(income),
    expense: round2(expense),
    balance: round2(income - expense),
    transactionCount: count,
    byCategory,
  };
}

export type BudgetStatus = 'ok' | 'near' | 'over';

export async function getBudgetProgress(userId: string, month: string = monthKey()) {
  const budgets = await Budget.find({ user: userId, month }).sort({ category: 1 }).lean();
  if (!budgets.length) return [];
  const summary = await getMonthSummary(userId, month);
  const spentBy: Record<string, number> = Object.fromEntries(summary.byCategory.map((c) => [c.category, c.amount]));
  return budgets.map((b) => {
    const spent = b.category === 'overall' ? summary.expense : spentBy[b.category] ?? 0;
    const percent = Math.round((spent / b.amount) * 100);
    const status: BudgetStatus = spent > b.amount ? 'over' : percent >= 80 ? 'near' : 'ok';
    return {
      id: String(b._id),
      month: b.month,
      category: b.category,
      amount: b.amount,
      spent: round2(spent),
      remaining: round2(b.amount - spent),
      percent,
      status,
    };
  });
}

export function goalView(g: any) {
  const percent = Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100));
  const remaining = Math.max(0, round2(g.targetAmount - g.savedAmount));
  let monthlyNeeded: number | null = null;
  let daysLeft: number | null = null;
  if (g.targetDate && remaining > 0) {
    daysLeft = Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86_400_000);
    const months = Math.max(1, daysLeft / 30);
    monthlyNeeded = daysLeft > 0 ? Math.ceil(remaining / months) : null;
  }
  return {
    id: String(g._id),
    name: g.name,
    targetAmount: g.targetAmount,
    savedAmount: g.savedAmount,
    remaining,
    percent,
    targetDate: g.targetDate ?? null,
    daysLeft,
    monthlyNeeded,
    completed: g.savedAmount >= g.targetAmount,
    updatedAt: g.updatedAt,
  };
}

export async function getGoals(userId: string) {
  const goals = await SavingsGoal.find({ user: userId }).sort({ createdAt: -1 }).lean();
  return goals.map(goalView);
}

const EXPENSE_KEYS = ['rent', 'groceries', 'transport', 'utilities', 'shopping', 'entertainment', 'subscriptions', 'healthcare', 'other'] as const;

/** Values the user typed during onboarding. These are estimates, not recorded transactions. */
export async function getProfileEstimates(userId: string) {
  const p = await FinancialProfile.findOne({ user: userId }).lean();
  const sources = await Income.find({ user: userId, active: true }).lean();
  const monthlyFromSources = sources
    .filter((s) => s.frequency === 'monthly')
    .reduce((a, s) => a + s.amount, 0);
  const monthlyIncome = p?.income?.monthlyIncome ?? (monthlyFromSources || undefined);
  const exp: Record<string, number> = {};
  let expenseTotal = 0;
  for (const k of EXPENSE_KEYS) {
    const v = (p?.expenses as any)?.[k];
    if (typeof v === 'number') {
      exp[k] = v;
      expenseTotal += v;
    }
  }
  return {
    profile: p,
    monthlyIncome: monthlyIncome ?? null,
    monthlyExpenses: expenseTotal > 0 ? expenseTotal : null,
    expenseByCategory: exp,
    currentSavings: p?.savings?.currentSavings ?? null,
    monthlyRepayments: p?.savings?.monthlyRepayments ?? 0,
    otherCommitments: p?.savings?.otherCommitments ?? 0,
    totalDebt: p?.savings?.totalDebt ?? 0,
  };
}

const pretty = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);

/** Simple rule based tips computed from real records. No AI, no invented numbers. */
function buildInsights(args: {
  summary: MonthSummary;
  prev: MonthSummary;
  budgets: Awaited<ReturnType<typeof getBudgetProgress>>;
  goals: ReturnType<typeof goalView>[];
}) {
  const { summary, prev, budgets, goals } = args;
  const out: { id: string; tone: 'info' | 'warn' | 'good'; text: string }[] = [];
  const over = budgets.filter((b) => b.status === 'over');
  const near = budgets.filter((b) => b.status === 'near');
  for (const b of over) out.push({ id: `over-${b.category}`, tone: 'warn', text: `You are over your ${b.category === 'overall' ? 'monthly' : pretty(b.category)} budget by ₹${new Intl.NumberFormat('en-IN').format(Math.abs(b.remaining))}.` });
  for (const b of near) out.push({ id: `near-${b.category}`, tone: 'warn', text: `You have used ${b.percent}% of your ${b.category === 'overall' ? 'monthly' : pretty(b.category)} budget.` });
  if (summary.byCategory[0] && summary.expense > 0) {
    const top = summary.byCategory[0];
    out.push({ id: 'top-cat', tone: 'info', text: `${pretty(top.category)} is your biggest spend this month (${top.percent}% of expenses).` });
  }
  if (prev.expense > 0 && summary.expense > 0) {
    const day = new Date().getDate();
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const projected = (summary.expense / Math.max(1, day)) * daysInMonth;
    if (projected > prev.expense * 1.2) out.push({ id: 'pace', tone: 'warn', text: 'At this pace you may spend more than last month.' });
  }
  if (summary.income > 0 && summary.balance > 0) {
    const rate = Math.round((summary.balance / summary.income) * 100);
    if (rate >= 20) out.push({ id: 'save-rate', tone: 'good', text: `Nice! You have kept ${rate}% of this month's income so far.` });
  }
  const closeGoal = goals.find((g) => !g.completed && g.percent >= 75);
  if (closeGoal) out.push({ id: 'goal-close', tone: 'good', text: `"${closeGoal.name}" is ${closeGoal.percent}% done. Almost there!` });
  if (summary.transactionCount === 0) out.push({ id: 'empty', tone: 'info', text: 'Add your first transaction to see personal tips here.' });
  return out.slice(0, 4);
}

export async function getDashboard(userId: string, month: string = monthKey()) {
  const prevDate = new Date(monthRange(month).start);
  prevDate.setMonth(prevDate.getMonth() - 1);
  const [summary, prev, budgets, goals, recent, est] = await Promise.all([
    getMonthSummary(userId, month),
    getMonthSummary(userId, monthKey(prevDate)),
    getBudgetProgress(userId, month),
    getGoals(userId),
    Transaction.find({ user: userId }).sort({ date: -1, createdAt: -1 }).limit(5).lean(),
    getProfileEstimates(userId),
  ]);
  const overall = budgets.find((b) => b.category === 'overall') ?? null;
  const goalsSaved = round2(goals.reduce((a, g) => a + g.savedAmount, 0));

  return {
    month,
    // "recorded" = adds up your transactions. "estimated" = what you told us in onboarding.
    income: summary.income > 0
      ? { value: summary.income, basis: 'recorded' as const }
      : { value: est.monthlyIncome ?? 0, basis: est.monthlyIncome != null ? ('estimated' as const) : ('recorded' as const) },
    expense: { value: summary.expense, basis: 'recorded' as const },
    balance: { value: summary.balance, basis: 'recorded' as const },
    estimates: { monthlyIncome: est.monthlyIncome, monthlyExpenses: est.monthlyExpenses },
    savings: {
      current: est.currentSavings, // user entered
      inGoals: goalsSaved, // from goal contributions
    },
    budget: overall,
    categoryBudgets: budgets.filter((b) => b.category !== 'overall'),
    byCategory: summary.byCategory,
    recent: recent.map((t) => ({
      id: String(t._id),
      type: t.type,
      amount: t.amount,
      category: t.category,
      source: t.source,
      description: t.description,
      date: t.date,
    })),
    goals: goals.slice(0, 3),
    insights: buildInsights({ summary, prev, budgets, goals }),
    transactionCount: summary.transactionCount,
  };
}
