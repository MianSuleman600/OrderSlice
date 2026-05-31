/**
 * API Service Layer
 * Centralized API client with proper error handling and response formatting
 */

import apiClient from "@/lib/apiClient";
import { AxiosError } from "axios";

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public originalError?: AxiosError
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Extract error message from various response formats
 */
export function extractErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    // Handle API response errors
    if (error.response?.data) {
      const data = error.response.data as {
        message?: string;
        error?: string;
        detail?: string;
      };
      return data.message || data.error || data.detail || error.message;
    }
    return error.message || "An error occurred";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred";
}

/**
 * Generic API request wrapper with error handling
 */
async function apiRequest<T>(
  method: "get" | "post" | "patch" | "put" | "delete",
  url: string,
  data?: unknown,
  config?: Record<string, unknown>
): Promise<T> {
  try {
    const response = await apiClient[method]<ApiResponse<T>>(url, data || config);

    if (!response.data.success) {
      throw new ApiError(response.status, response.data.message || "Request failed");
    }

    return response.data.data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    const message = extractErrorMessage(error);
    const statusCode = error instanceof AxiosError ? error.response?.status || 500 : 500;

    throw new ApiError(statusCode, message, error instanceof AxiosError ? error : undefined);
  }
}

// Export specialized request methods
export const api = {
  get: <T,>(url: string, config?: Record<string, unknown>) =>
    apiRequest<T>("get", url, undefined, config),

  post: <T,>(url: string, data?: unknown) =>
    apiRequest<T>("post", url, data),

  patch: <T,>(url: string, data?: unknown) =>
    apiRequest<T>("patch", url, data),

  put: <T,>(url: string, data?: unknown) =>
    apiRequest<T>("put", url, data),

  delete: <T,>(url: string) =>
    apiRequest<T>("delete", url),
};

export default api;
