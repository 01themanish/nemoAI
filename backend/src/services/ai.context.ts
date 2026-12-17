import { getBudgetProgress, getGoals, getMonthSummary, getProfileEstimates } from './finance.service';
import { Transaction } from '../models/Transaction';
import { monthKey, monthRange, round2 } from '../utils/money';

/** Pull a rupee amount out of a message, e.g. "₹5,000", "Rs 5000", "5k", "5000 rupees". */
export function extractAmount(message: string): number | null {
  const m =
    message.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)\s*(k|l|lakh)?/i) ??
    message.match(/([\d,]+(?:\.\d+)?)\s*(k|l|lakh)?\s*(?:rupees|rs\b|inr)/i) ??
    message.match(/\b(\d+(?:\.\d+)?)\s*(k)\b/i);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/,/g, ''));
  const suffix = (m[2] ?? '').toLowerCase();
  if (suffix === 'k') n *= 1000;
  if (suffix === 'l' || suffix === 'lakh') n *= 100000;
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Everything Nemo is allowed to know. All numbers are computed here from database records so the
 * model never has to do arithmetic or guess.
 */
export async function buildFinancialContext(userId: string, userName: string, message?: string) {
  const now = new Date();
  const month = monthKey(now);
  const prev = new Date(monthRange(month).start);
  prev.setMonth(prev.getMonth() - 1);

  const [summary, prevSummary, budgets, goals, est, recent] = await Promise.all([
    getMonthSummary(userId, month),
    getMonthSummary(userId, monthKey(prev)),
    getBudgetProgress(userId, month),
    getGoals(userId),
    getProfileEstimates(userId),
    Transaction.find({ user: userId }).sort({ date: -1 }).limit(15).lean(),
  ]);

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate() + 1;
  const spendOf = (...cats: string[]) => round2(summary.byCategory.filter((c) => cats.includes(c.category)).reduce((a, c) => a + c.amount, 0));

  const hasIncomeRecorded = summary.income > 0;
  const ctx: Record<string, unknown> = {
    userName,
    today: now.toISOString().slice(0, 10),
    currency: 'INR (₹)',
    thisMonth: {
      month,
      daysLeftInMonth: daysLeft,
      incomeRecorded: summary.income,
      expensesRecorded: summary.expense,
      balanceRecorded: summary.balance,
      transactionCount: summary.transactionCount,
      expensesByCategory: summary.byCategory,
      foodSpend: { groceries: spendOf('groceries'), eatingOut: spendOf('food'), total: spendOf('groceries', 'food') },
      averageDailySpendSoFar: round2(summary.expense / Math.max(1, now.getDate())),
      // Only meaningful when there is a positive balance.
      suggestedMaxDailySpend: summary.balance > 0 ? round2(summary.balance / daysLeft) : 0,
    },
    lastMonth: { month: prevSummary.month, income: prevSummary.income, expenses: prevSummary.expense, topCategories: prevSummary.byCategory.slice(0, 3) },
    budgets: budgets.map((b) => ({ category: b.category, budget: b.amount, spent: b.spent, remaining: b.remaining, percentUsed: b.percent, status: b.status })),
    savingsGoals: goals.map((g) => ({ name: g.name, target: g.targetAmount, saved: g.savedAmount, remaining: g.remaining, percent: g.percent, targetDate: g.targetDate, monthlyNeededToReachGoal: g.monthlyNeeded })),
    declaredInOnboarding: {
      note: 'These are estimates typed by the user, not recorded transactions.',
      monthlyIncome: est.monthlyIncome,
      estimatedMonthlyExpenses: est.monthlyExpenses,
      currentSavings: est.currentSavings,
      totalDebt: est.totalDebt,
      monthlyLoanRepayments: est.monthlyRepayments,
      otherMonthlyCommitments: est.otherCommitments,
      estimatedExpensesByCategory: est.expenseByCategory,
      goals: est.profile?.goals ?? [],
      challenges: est.profile?.challenges ?? [],
      employmentStatus: est.profile?.personal?.employmentStatus,
    },
    recentTransactions: recent.map((t) => ({ date: t.date.toISOString().slice(0, 10), type: t.type, amount: t.amount, category: t.category, description: t.description })),
    dataGaps: [
      ...(summary.transactionCount === 0 ? ['No transactions recorded this month.'] : []),
      ...(!hasIncomeRecorded ? ['No income recorded this month, so the balance only reflects expenses.'] : []),
      ...(budgets.length === 0 ? ['No budgets set for this month.'] : []),
    ],
  };

  const amount = message ? extractAmount(message) : null;
  if (amount) {
    const overall = budgets.find((b) => b.category === 'overall');
    const balanceAfter = round2(summary.balance - amount);
    ctx.purchaseCheck = {
      amount,
      balanceBefore: summary.balance,
      balanceAfterPurchase: balanceAfter,
      overallBudgetRemainingAfter: overall ? round2(overall.remaining - amount) : null,
      incomeRecordedThisMonth: hasIncomeRecorded,
      note: 'Computed by the app. Use these figures; do not recalculate.',
    };
  }
  return ctx;
}
