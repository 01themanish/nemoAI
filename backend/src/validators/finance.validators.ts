import { z } from 'zod';
import { amount, isoDate, monthStr, nonNegative, objectId } from './common';
import {
  EMPLOYMENT_STATUSES,
  SALARY_FREQUENCIES,
  FINANCIAL_GOALS,
  CHALLENGES,
  EXPENSE_CATEGORIES,
} from '../config/constants';

const optMoney = nonNegative.optional();

export const profileSchema = z
  .object({
    personal: z
      .object({
        age: z.coerce.number().int().min(10).max(120).optional(),
        ageRange: z.string().max(20).optional(),
        employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
        occupation: z.string().trim().max(100).optional(),
      })
      .partial()
      .optional(),
    income: z
      .object({
        monthlyIncome: optMoney,
        primarySource: z.string().trim().max(100).optional(),
        additionalSources: z.array(z.object({ name: z.string().trim().max(100), amount: optMoney })).max(10).optional(),
        salaryFrequency: z.enum(SALARY_FREQUENCIES).optional(),
      })
      .partial()
      .optional(),
    expenses: z
      .object({
        rent: optMoney,
        groceries: optMoney,
        transport: optMoney,
        utilities: optMoney,
        shopping: optMoney,
        entertainment: optMoney,
        subscriptions: optMoney,
        healthcare: optMoney,
        other: optMoney,
      })
      .partial()
      .optional(),
    savings: z
      .object({
        currentSavings: optMoney,
        totalDebt: optMoney,
        monthlyRepayments: optMoney,
        otherCommitments: optMoney,
      })
      .partial()
      .optional(),
    goals: z.array(z.enum(FINANCIAL_GOALS)).optional(),
    challenges: z.array(z.enum(CHALLENGES)).optional(),
    onboardingStep: z.number().int().min(0).max(10).optional(),
    completed: z.boolean().optional(),
  })
  .strict();

const category = z.string().trim().toLowerCase().min(1).max(50);

// NOTE: no .default() here. In Zod 4 defaults still apply inside .partial(), which would silently
// reset fields on PATCH. Mongoose supplies the defaults on create instead.
export const createTransactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount,
  category,
  source: z.string().trim().max(100).optional(),
  description: z.string().trim().max(300).optional(),
  date: isoDate,
});

export const updateTransactionSchema = createTransactionSchema.partial();

export const listTransactionsQuery = z.object({
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
  type: z.enum(['income', 'expense']).optional(),
  category: category.optional(),
  search: z.string().trim().max(100).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  month: monthStr.optional(),
});

export const summaryQuery = z.object({ month: monthStr.optional() });

export const incomeSourceSchema = z.object({
  source: z.string().trim().min(1).max(100),
  amount: nonNegative,
  frequency: z.enum(SALARY_FREQUENCIES).optional(),
  dayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
  active: z.boolean().optional(),
});

export const budgetSchema = z.object({
  month: monthStr,
  category: z.union([z.literal('overall'), z.enum(EXPENSE_CATEGORIES)]).default('overall'),
  amount: z.coerce.number().min(1).max(1_000_000_000),
});
export const updateBudgetSchema = z.object({ amount: z.coerce.number().min(1).max(1_000_000_000) });

export const goalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  targetAmount: z.coerce.number().min(1).max(1_000_000_000),
  targetDate: isoDate.optional(),
  savedAmount: nonNegative.optional(),
});
export const updateGoalSchema = goalSchema.partial();
export const contributeSchema = z.object({ amount, note: z.string().trim().max(200).optional() });

export const idParam = z.object({ id: objectId });
