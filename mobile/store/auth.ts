import { create } from 'zustand';
import { api, clearToken, loadToken, saveToken } from '@/services/api';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  ready: boolean; // true once we have checked for a saved session
  bootstrap: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  ready: false,
  bootstrap: async () => {
    const token = await loadToken();
    if (!token) return set({ ready: true });
    try {
      const { user } = await api.get<{ user: User }>('/users/me');
      set({ user, ready: true });
    } catch (e: any) {
      // Only drop the session if the server said it is invalid. A network error keeps the token so the user stays signed in offline.
      if (e?.status === 401) {
        await clearToken();
        set({ user: null, ready: true });
      } else {
        set({ ready: true });
      }
    }
  },
  setSession: async (token, user) => {
    await saveToken(token);
    set({ user });
  },
  setUser: (user) => set({ user }),
  logout: async () => {
    await clearToken();
    set({ user: null });
  },
}));
