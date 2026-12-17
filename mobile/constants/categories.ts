import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const EXPENSE_CATEGORIES: { key: string; label: string; icon: IconName }[] = [
  { key: 'rent', label: 'Rent', icon: 'home-outline' },
  { key: 'groceries', label: 'Groceries', icon: 'cart-outline' },
  { key: 'food', label: 'Eating out', icon: 'restaurant-outline' },
  { key: 'transport', label: 'Transport', icon: 'bus-outline' },
  { key: 'utilities', label: 'Bills', icon: 'flash-outline' },
  { key: 'shopping', label: 'Shopping', icon: 'bag-outline' },
  { key: 'entertainment', label: 'Fun', icon: 'film-outline' },
  { key: 'subscriptions', label: 'Subscriptions', icon: 'repeat-outline' },
  { key: 'healthcare', label: 'Health', icon: 'medkit-outline' },
  { key: 'education', label: 'Education', icon: 'school-outline' },
  { key: 'loan', label: 'Loan / EMI', icon: 'card-outline' },
  { key: 'travel', label: 'Travel', icon: 'airplane-outline' },
  { key: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle-outline' },
];

export const INCOME_CATEGORIES: { key: string; label: string; icon: IconName }[] = [
  { key: 'salary', label: 'Salary', icon: 'briefcase-outline' },
  { key: 'business', label: 'Business', icon: 'storefront-outline' },
  { key: 'freelance', label: 'Freelance', icon: 'laptop-outline' },
  { key: 'interest', label: 'Interest', icon: 'trending-up-outline' },
  { key: 'gift', label: 'Gift', icon: 'gift-outline' },
  { key: 'refund', label: 'Refund', icon: 'return-down-back-outline' },
  { key: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle-outline' },
];

const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
export const categoryLabel = (key: string) => all.find((c) => c.key === key)?.label ?? key.charAt(0).toUpperCase() + key.slice(1);
export const categoryIcon = (key: string): IconName => all.find((c) => c.key === key)?.icon ?? 'ellipsis-horizontal-circle-outline';
