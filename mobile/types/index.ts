export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  onboardingCompleted: boolean;
}
export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  source?: string;
  description?: string;
  date: string;
  origin?: 'manual' | 'import';
}
export interface TransactionPage {
  items: Transaction[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}
export interface MonthSummary {
  month: string;
  income: number;
  expense: number;
  balance: number;
  transactionCount: number;
  byCategory: { category: string; amount: number; percent: number }[];
}
export interface BudgetItem {
  id: string;
  month: string;
  category: string;
  amount: number;
  spent: number;
  remaining: number;
  percent: number;
  status: 'ok' | 'near' | 'over';
}
export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  remaining: number;
  percent: number;
  targetDate: string | null;
  daysLeft: number | null;
  monthlyNeeded: number | null;
  completed: boolean;
}
export interface Insight {
  id: string;
  tone: 'info' | 'warn' | 'good';
  text: string;
}
export interface Dashboard {
  month: string;
  income: { value: number; basis: 'recorded' | 'estimated' };
  expense: { value: number; basis: 'recorded' };
  balance: { value: number; basis: 'recorded' };
  estimates: { monthlyIncome: number | null; monthlyExpenses: number | null };
  savings: { current: number | null; inGoals: number };
  budget: BudgetItem | null;
  categoryBudgets: BudgetItem[];
  byCategory: { category: string; amount: number; percent: number }[];
  recent: Transaction[];
  goals: Goal[];
  insights: Insight[];
  transactionCount: number;
}
export interface Profile {
  personal?: { age?: number; ageRange?: string; employmentStatus?: string; occupation?: string };
  income?: { monthlyIncome?: number; primarySource?: string; additionalSources?: { name: string; amount?: number }[]; salaryFrequency?: string };
  expenses?: Record<string, number | undefined>;
  savings?: { currentSavings?: number; totalDebt?: number; monthlyRepayments?: number; otherCommitments?: number };
  goals?: string[];
  challenges?: string[];
  onboardingStep?: number;
  completed?: boolean;
}
export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
}
export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAt: string;
}
export interface ImportRow {
  id: string;
  date: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  duplicate: boolean;
}
export interface NotificationPrefs {
  dailyReminder: boolean;
  budgetAlerts: boolean;
  goalReminders: boolean;
  unusualSpending: boolean;
  monthlySummary: boolean;
  reminderHour: number;
}
