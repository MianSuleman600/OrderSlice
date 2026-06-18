import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import { triggerAuthModal } from "./authModalService";

const _apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

const apiClient: AxiosInstance = axios.create({
  baseURL: _apiBase ? `${_apiBase}/api/v1/customer` : "/api/v1/customer",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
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
  (response) => response,
  async (error: unknown) => {
    const err = error as {
      config?: AxiosRequestConfig & { _retry?: boolean };
      response?: { status?: number; data?: { error?: { message?: string }; message?: string } };
    };

    const status = err.response?.status;
    const config = err.config;
    const isRetry = config?._retry === true;
    const shouldSkipRefresh =
      config?.url?.includes("/auth/") || false;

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
      await axios.post("/api/v1/customer/auth/refresh", {}, { withCredentials: true });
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
