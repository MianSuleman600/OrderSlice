import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

// ── CSRF protection ──────────────────────────────────────────────────────────
// Backend returns the CSRF token in X-CSRF-Token response header (CORS-exposed).
// We cache it in memory — cross-domain frontends cannot read the backend's cookie.
let _csrfToken = '';

const SAFE_METHODS = new Set(['get', 'head', 'options']);

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

export const adminApi = axios.create({
  baseURL: '/api/v1/admin',
  withCredentials: true,
  headers: JSON_HEADERS,
});

const refreshClient = axios.create({
  baseURL: '/api/v1/admin',
  withCredentials: true,
  headers: JSON_HEADERS,
});

let refreshPromise: Promise<void> | null = null;

adminApi.interceptors.request.use(
  (config) => {
    if (!SAFE_METHODS.has((config.method ?? 'get').toLowerCase())) {
      config.headers['x-csrf-token'] = _csrfToken;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

adminApi.interceptors.response.use(
  (response) => {
    const token = response.headers['x-csrf-token'];
    if (token) _csrfToken = token;
    return response;
  },
  async (error: AxiosError<{ error?: { message?: string }; message?: string }>) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? '';

    // Extract meaningful error message from structured API response
    const responseData = error.response?.data;
    if (responseData) {
      const meaningfulMessage = responseData.error?.message || responseData.message || null;
      if (meaningfulMessage) {
        (error as unknown as Record<string, unknown>).message = String(meaningfulMessage);
      }
    }

    if (!originalRequest || status !== 401 || originalRequest._retry || requestUrl.includes('/auth/refresh')) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      refreshPromise ??= refreshClient
        .post('/auth/refresh')
        .then(() => undefined)
        .finally(() => {
          refreshPromise = null;
        });

      await refreshPromise;

      return adminApi(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

// ---------------------------------------------------------------------------
// Typed request helpers — unwrap the `{ success, data }` envelope
// ---------------------------------------------------------------------------

export async function apiGet<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await adminApi.get(url, { params });
  return response.data.data;
}

export async function apiPost<T>(url: string, data?: unknown): Promise<T> {
  const response = await adminApi.post(url, data);
  return response.data.data;
}

export async function apiPut<T>(url: string, data?: unknown): Promise<T> {
  const response = await adminApi.put(url, data);
  return response.data.data;
}

export async function apiPatch<T>(url: string, data?: unknown): Promise<T> {
  const response = await adminApi.patch(url, data);
  return response.data.data;
}

export async function apiDelete<T>(url: string): Promise<T> {
  const response = await adminApi.delete(url);
  return response.data.data;
}

// ---------------------------------------------------------------------------
// Global error message extraction
// ---------------------------------------------------------------------------

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error?.message
      ?? error.response?.data?.message
      ?? error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}
