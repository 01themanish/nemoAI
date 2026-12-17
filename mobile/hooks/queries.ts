import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useAuth } from '@/store/auth';
import type { BudgetItem, ChatMessage, ChatSummary, Dashboard, Goal, ImportRow, MonthSummary, NotificationPrefs, Profile, Transaction, TransactionPage } from '@/types';

const useAuthed = () => useAuth((s) => !!s.user);

export interface TxFilters {
  month?: string;
  type?: 'income' | 'expense';
  category?: string;
  search?: string;
  from?: string;
  to?: string;
}

const qs = (o: Record<string, string | number | undefined>) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return p.length ? `?${p.join('&')}` : '';
};

/** Anything that changes money must refresh every screen that shows money. */
export function useInvalidateFinance() {
  const qc = useQueryClient();
  return () => Promise.all(['dashboard', 'transactions', 'summary', 'budgets', 'goals'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

export const useDashboard = (month: string) => useQuery({ queryKey: ['dashboard', month], enabled: useAuthed(), queryFn: () => api.get<Dashboard>(`/dashboard${qs({ month })}`) });

export const useSummary = (month: string) => useQuery({ queryKey: ['summary', month], enabled: useAuthed(), queryFn: () => api.get<MonthSummary>(`/transactions/summary${qs({ month })}`) });

export const useTransactions = (filters: TxFilters) =>
  useInfiniteQuery({
    queryKey: ['transactions', filters],
    enabled: useAuthed(),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api.get<TransactionPage>(`/transactions${qs({ ...filters, page: pageParam, limit: 20 })}`),
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });

export function useSaveTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Transaction> & { id?: string }) => (id ? api.patch(`/transactions/${id}`, body) : api.post('/transactions', body)),
    onSuccess: invalidate,
  });
}
export function useDeleteTransaction() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => api.delete(`/transactions/${id}`), onSuccess: invalidate });
}

export const useBudgets = (month: string) => useQuery({ queryKey: ['budgets', month], enabled: useAuthed(), queryFn: () => api.get<{ month: string; items: BudgetItem[] }>(`/budgets${qs({ month })}`) });
export function useSaveBudget() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (v: { id?: string; month: string; category: string; amount: number }) => (v.id ? api.patch(`/budgets/${v.id}`, { amount: v.amount }) : api.post('/budgets', { month: v.month, category: v.category, amount: v.amount })),
    onSuccess: invalidate,
  });
}
export function useDeleteBudget() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => api.delete(`/budgets/${id}`), onSuccess: invalidate });
}

export const useGoals = () => useQuery({ queryKey: ['goals'], enabled: useAuthed(), queryFn: () => api.get<{ items: Goal[] }>('/goals') });
export function useSaveGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: ({ id, ...body }: { id?: string; name: string; targetAmount: number; targetDate?: string }) => (id ? api.patch(`/goals/${id}`, body) : api.post('/goals', body)),
    onSuccess: invalidate,
  });
}
export function useContribute() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (v: { id: string; amount: number }) => api.post(`/goals/${v.id}/contribute`, { amount: v.amount }), onSuccess: invalidate });
}
export function useDeleteGoal() {
  const invalidate = useInvalidateFinance();
  return useMutation({ mutationFn: (id: string) => api.delete(`/goals/${id}`), onSuccess: invalidate });
}

export const useProfile = () => useQuery({ queryKey: ['profile'], enabled: useAuthed(), queryFn: () => api.get<{ profile: Profile }>('/profile') });
export function useSaveProfile() {
  const qc = useQueryClient();
  const invalidate = useInvalidateFinance();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.put<{ profile: Profile }>('/profile', body),
    onSuccess: (data) => {
      qc.setQueryData(['profile'], data);
      invalidate();
    },
  });
}

export const useChats = () => useQuery({ queryKey: ['chats'], enabled: useAuthed(), queryFn: () => api.get<{ items: ChatSummary[] }>('/chats') });
export const useChat = (id: string | null) => useQuery({ queryKey: ['chat', id], enabled: useAuthed() && !!id, queryFn: () => api.get<{ chat: { id: string; title: string; messages: ChatMessage[] } }>(`/chats/${id}`) });
export function useDeleteChat() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.delete(`/chats/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['chats'] }) });
}

export const useNotificationPrefs = () => useQuery({ queryKey: ['notif-prefs'], enabled: useAuthed(), queryFn: () => api.get<{ preferences: NotificationPrefs }>('/notifications/preferences') });
export function useSaveNotificationPrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<NotificationPrefs>) => api.put<{ preferences: NotificationPrefs }>('/notifications/preferences', body),
    onSuccess: (d) => qc.setQueryData(['notif-prefs'], d),
  });
}

export type { ImportRow };
