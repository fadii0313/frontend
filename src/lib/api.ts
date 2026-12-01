import axios from 'axios';
import type { LoginResponse } from '../types/api';

let inMemoryAccessToken: string | null = null;
let selectedOfficeId: number = 0; // 0 = All Offices (for SuperAdmin)
let onAuthRefreshed: ((data: LoginResponse) => void) | null = null;
let onAuthFailed: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function setSelectedOfficeId(officeId: number) {
  selectedOfficeId = officeId;
}

export function getSelectedOfficeId(): number {
  return selectedOfficeId;
}

export function registerAuthCallbacks(
  refreshed: (data: LoginResponse) => void,
  failed: () => void
) {
  onAuthRefreshed = refreshed;
  onAuthFailed = failed;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  config.headers['X-Office-Id'] = String(selectedOfficeId);
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api
            .post<LoginResponse>('/auth/refresh')
            .then((res) => {
              inMemoryAccessToken = res.data.accessToken;
              onAuthRefreshed?.(res.data);
              return res.data.accessToken;
            })
            .catch(() => {
              inMemoryAccessToken = null;
              onAuthFailed?.();
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const newToken = await refreshPromise;
        if (newToken) {
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        }
      } catch {
        // handled above
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { detail?: string; title?: string; errors?: Record<string, string[]> } | undefined;
    if (data?.errors) {
      const first = Object.values(data.errors).flat()[0];
      if (first) return first;
    }
    return data?.detail || data?.title || err.message;
  }
  return err instanceof Error ? err.message : 'An unexpected error occurred.';
}
