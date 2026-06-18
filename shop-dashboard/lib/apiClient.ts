import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import { appEnv } from "@/src/config/appEnv";

const apiClient: AxiosInstance = axios.create({
  baseURL: appEnv.apiBasePath,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// ─── CSRF protection ────────────────────────────────────────────────────────
// The backend sets the CSRF cookie on its own domain; cross-domain JS cannot
// read another domain's cookies via document.cookie. Instead, we read the
// token from the X-CSRF-Token response header (exposed via CORS) and cache
// it in memory to send on every state-changing request.
let _csrfToken = "";

const SAFE_METHODS = new Set(["get", "head", "options"]);

apiClient.interceptors.request.use(
  (config) => {
    if (!SAFE_METHODS.has((config.method ?? "get").toLowerCase())) {
      config.headers["x-csrf-token"] = _csrfToken;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => {
    const token = response.headers["x-csrf-token"];
    if (token) _csrfToken = token;
    return response;
  },
  (error) => Promise.reject(error),
);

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

function redirectToLogin(): void {
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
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

    // Extract meaningful error message from structured API response
    const responseData = err.response?.data;
    if (responseData) {
      const meaningfulMessage = responseData.error?.message || responseData.message || null;
      if (meaningfulMessage) {
        (err as Record<string, unknown>).message = String(meaningfulMessage);
      }
    }

    const isRefreshUrl = config?.url?.includes("/auth/refresh");
    const isLogoutUrl = config?.url?.includes("/auth/logout");
    const isLoginUrl = config?.url?.includes("/auth/login");
    const isRegisterUrl = config?.url?.includes("/auth/register");
    const isForgotPasswordUrl = config?.url?.includes("/auth/forgot-password");
    const isResetPasswordUrl = config?.url?.includes("/auth/reset-password");
    const isChangePasswordUrl = config?.url?.includes("/auth/change-password");
    const shouldSkipRefresh =
      isRefreshUrl ||
      isLogoutUrl ||
      isLoginUrl ||
      isRegisterUrl ||
      isForgotPasswordUrl ||
      isResetPasswordUrl ||
      isChangePasswordUrl;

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
      await apiClient.post("/owner/auth/refresh");
      onRefreshed();
      return apiClient(config);
    } catch (refreshError) {
      onRefreshFailed(refreshError);
      redirectToLogin();
      return Promise.reject(error);
    } finally {
      isRefreshing = false;
    }
  },
);

export default apiClient;
