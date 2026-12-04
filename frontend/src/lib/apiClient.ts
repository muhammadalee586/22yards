import axios from 'axios';
import { useAuthStore } from '@/store/useAuthStore';
import { getSafeNextPath } from '@/lib/authRedirect';
import { ApiErrorData, Paginated } from '@/types';

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    if (config.url?.includes('/auth/login/') || config.url?.includes('/auth/token/refresh/')) {
      return config;
    }

    const token = typeof window !== 'undefined' ? useAuthStore.getState().accessToken : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const PUBLIC_AUTH_PATHS = ['/auth/login/', '/auth/registration/', '/auth/password/reset/'];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const requestUrl = originalRequest?.url || '';

    if (PUBLIC_AUTH_PATHS.some((path) => requestUrl.includes(path))) {
      return Promise.reject(error);
    }

    if (requestUrl.includes('/auth/token/refresh/')) {
      useAuthStore.getState().clearAuth();
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        const safeNext = getSafeNextPath(window.location.pathname + window.location.search);
        window.location.href = safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';
      }
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = typeof window !== 'undefined' ? useAuthStore.getState().refreshToken : null;
        if (!refreshToken) throw new Error('No refresh token available');

        const response = await axios.post(`${apiClient.defaults.baseURL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });

        const { access, refresh } = response.data;
        useAuthStore.getState().setAccessToken(access);
        if (refresh) {
          useAuthStore.getState().setRefreshToken(refresh);
        }

        return apiClient(originalRequest);
      } catch (refreshError) {
        useAuthStore.getState().clearAuth();
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          const safeNext = getSafeNextPath(window.location.pathname + window.location.search);
          window.location.href = safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';
        }
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Fetches all pages from a DRF paginated endpoint so list totals and analytics
 * are not truncated to the first page.
 */
export async function fetchAllPages<T>(endpoint: string, maxPages = 50): Promise<T[]> {
  const basePath = endpoint.split('?')[0];
  const collected: T[] = [];
  let nextPath: string | null = endpoint;
  let pageCount = 0;

  while (nextPath && pageCount < maxPages) {
    const res: { data: Paginated<T> | T[] } = await apiClient.get<Paginated<T> | T[]>(nextPath);
    const data = res.data;

    if (Array.isArray(data)) {
      collected.push(...data);
      break;
    }

    if (Array.isArray(data.results)) {
      collected.push(...data.results);
    }

    if (data.next) {
      const parsed = new URL(data.next, 'http://localhost');
      nextPath = `${basePath}${parsed.search}`;
    } else {
      nextPath = null;
    }

    pageCount += 1;
  }

  return collected;
}

/**
 * Extracts a human-readable error message from a DRF/Axios error payload.
 */
export function extractApiError(err: unknown, fallback: string): string {
  if (!axios.isAxiosError<ApiErrorData | string>(err)) {
    return fallback;
  }

  const data = err.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string' && data.trim()) return data;

  if (typeof data === 'object') {
    if (typeof data.detail === 'string' && data.detail) return data.detail;
    if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
      return String(data.non_field_errors[0]);
    }

    const parts: string[] = [];
    for (const [field, val] of Object.entries(data)) {
      if (Array.isArray(val) && val.length > 0) {
        parts.push(`${field}: ${val.map(String).join(' ')}`);
      } else if (typeof val === 'string' && val) {
        parts.push(`${field}: ${val}`);
      }
    }
    if (parts.length > 0) {
      return parts.join(' | ');
    }
  }

  return fallback;
}

export default apiClient;
