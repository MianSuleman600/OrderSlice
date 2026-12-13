import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};


const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'x-orderslice-admin': '1',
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
export const ADMIN_REAUTH_REQUIRED = 'admin-reauth-required';

adminApi.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { message?: string; code?: string }; code?: string; message?: string }>) => {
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

    const authRequest = requestUrl.startsWith('/auth/');
    const mayRefresh = !authRequest || ['/auth/me', '/auth/activity', '/auth/change-password', '/auth/set-password', '/auth/mfa/reauthenticate']
      .includes(requestUrl.split('?')[0]);
    const code = responseData?.error?.code ?? responseData?.code;
    if (code === 'ADMIN_MFA_RECENT_REQUIRED' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(ADMIN_REAUTH_REQUIRED));
    }
    if (!originalRequest || status !== 401 || originalRequest._retry || !mayRefresh
      || code === 'ADMIN_SIGN_IN_REQUIRED' || code === 'ADMIN_SESSION_EXPIRED' || code === 'ADMIN_MFA_REQUIRED') {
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
    } catch {
      return Promise.reject(error);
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

export function extractApiCode(error: unknown): string | undefined {
  return axios.isAxiosError(error) ? error.response?.data?.error?.code ?? error.response?.data?.code : undefined;
}
