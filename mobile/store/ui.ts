import { create } from 'zustand';
import { monthKey } from '@/utils/format';

/** Selected month shared by Home, Transactions and Budgets. */
interface UiState {
  month: string;
  setMonth: (m: string) => void;
}
export const useUi = create<UiState>((set) => ({ month: monthKey(), setMonth: (month) => set({ month }) }));
