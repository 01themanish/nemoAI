export const EXPENSE_CATEGORIES = [
  'rent',
  'groceries',
  'food',
  'transport',
  'utilities',
  'shopping',
  'entertainment',
  'subscriptions',
  'healthcare',
  'education',
  'loan',
  'travel',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_CATEGORIES = ['salary', 'business', 'freelance', 'interest', 'gift', 'refund', 'other'] as const;

export const ALL_CATEGORIES = Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]));

export const SALARY_FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'irregular'] as const;
export const EMPLOYMENT_STATUSES = ['employed', 'self_employed', 'student', 'unemployed', 'retired', 'other'] as const;
export const FINANCIAL_GOALS = [
  'emergency_savings',
  'reduce_expenses',
  'pay_off_debt',
  'major_purchase',
  'improve_habits',
] as const;
export const CHALLENGES = [
  'difficulty_saving',
  'overspending',
  'managing_income',
  'tracking_expenses',
  'lack_of_planning',
] as const;
