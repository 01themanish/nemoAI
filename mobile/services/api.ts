import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { API_URL, API_CONFIGURED } from '@/constants/config';

const TOKEN_KEY = 'nemo.token';
const webStorage = () => (typeof window !== 'undefined' ? window.localStorage : undefined);

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

let memoryToken: string | null = null;
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);

export async function loadToken() {
  try {
    memoryToken = Platform.OS === 'web' ? (webStorage()?.getItem(TOKEN_KEY) ?? null) : await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}
export const getToken = () => memoryToken;
export async function saveToken(token: string) {
  memoryToken = token;
  try {
    if (Platform.OS === 'web') webStorage()?.setItem(TOKEN_KEY, token);
    else await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {}
}
export async function clearToken() {
  memoryToken = null;
  try {
    if (Platform.OS === 'web') webStorage()?.removeItem(TOKEN_KEY);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {}
}

async function request<T>(method: string, path: string, body?: unknown, opts: { form?: FormData; timeoutMs?: number; auth?: boolean } = {}): Promise<T> {
  if (!API_CONFIGURED) throw new ApiError(0, 'The app is not connected to a server yet. Set EXPO_PUBLIC_API_URL and rebuild.', 'NOT_CONFIGURED');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30000);
  try {
    const headers: Record<string, string> = {};
    if (memoryToken && opts.auth !== false) headers.Authorization = `Bearer ${memoryToken}`;
    if (!opts.form && body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: opts.form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {}
    if (!res.ok) {
      const msg = data?.error?.message ?? (res.status >= 500 ? 'The server had a problem. Please try again.' : 'Something went wrong.');
      // A 401 on a protected call means the session ended. Login/signup failures also return 401 but must show their message.
      if (res.status === 401 && opts.auth !== false) onUnauthorized?.();
      throw new ApiError(res.status, msg, data?.error?.code);
    }
    return data as T;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    if (e?.name === 'AbortError') throw new ApiError(0, 'This is taking too long. Check your internet and try again.', 'TIMEOUT');
    throw new ApiError(0, 'Could not reach the server. Check your internet connection.', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown, auth = true) => request<T>('POST', path, body ?? {}, { auth }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  delete: <T>(path: string, body?: unknown) => request<T>('DELETE', path, body),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, undefined, { form, timeoutMs: 90000 }),
};

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
