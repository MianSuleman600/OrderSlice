import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import { triggerAuthModal } from "./authModalService";

// A same-origin proxy keeps the session cookie on the customer's app domain.
const apiOrigin = process.env.NEXT_PUBLIC_SAME_ORIGIN_API === "1"
  ? ""
  : (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "").replace(/\/api\/v1$/, "");
const apiBase = `${apiOrigin}/api/v1/customer`;
const REFRESH_URL = `${apiBase}/auth/refresh`;

const apiClient: AxiosInstance = axios.create({
  baseURL: apiBase,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Track CSRF token from response header or cookie for future mutations
let cachedCsrfToken: string | null = null;

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

apiClient.interceptors.request.use((config) => {
  const method = (config.method ?? "get").toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = cachedCsrfToken ?? readCsrfCookie();
    if (token) {
      config.headers = config.headers ?? {};
      config.headers["x-csrf-token"] = token;
    }
  }
  return config;
});

// ─── Token Refresh Interceptor ──────────────────────────────────────────────

let isRefreshing = false;
let refreshSubscribers: Array<{
  resolve: () => void;
  reject: (error: unknown) => void;
}> = [];

function onRefreshed(): void {
  refreshSubscribers.forEach(({ resolve }) => resolve());
  refreshSubscribers = [];
}

function onRefreshFailed(error: unknown): void {
  refreshSubscribers.forEach(({ reject }) => reject(error));
  refreshSubscribers = [];
}


apiClient.interceptors.response.use(
  (response) => {
    const headerToken = response.headers?.["x-csrf-token"];
    if (typeof headerToken === "string" && headerToken) {
      cachedCsrfToken = headerToken;
    }
    return response;
  },
  async (error: unknown) => {
    const err = error as {
      config?: AxiosRequestConfig & { _retry?: boolean };
      response?: { status?: number; data?: { error?: { message?: string }; message?: string } };
    };

    const status = err.response?.status;
    const config = err.config;
    const isRetry = config?._retry === true;
    const shouldSkipRefresh =
      config?.url?.includes("/auth/") || config?.url === '/notifications/unregister-token';

    // Extract meaningful error message from structured API response
    const responseData = err.response?.data;
    if (responseData) {
      const meaningfulMessage = responseData.error?.message || responseData.message || null;
      if (meaningfulMessage) {
        (err as Record<string, unknown>).message = String(meaningfulMessage);
      }
    }

    if (status !== 401 || isRetry || shouldSkipRefresh || !config) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise<void>((resolve, reject) => {
        refreshSubscribers.push({ resolve, reject });
      }).then(() => {
        config._retry = true;
        return apiClient(config);
      });
    }

    isRefreshing = true;
    config._retry = true;

    try {
      await axios.post(REFRESH_URL, {}, { withCredentials: true });
      onRefreshed();
      return apiClient(config);
    } catch (refreshError) {
      onRefreshFailed(refreshError);
      triggerAuthModal();
      return Promise.reject(error);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
