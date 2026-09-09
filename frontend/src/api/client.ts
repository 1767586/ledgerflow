import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/auth.store';
import { authApi, type RefreshResponse } from './auth';
import type { ApiResponse } from './types';
import { BusinessCode } from './types';

/**
 * Axios 实例（REQUIREMENTS v1.2 §6.2）：
 *   - `withCredentials: true` 确保 Refresh Cookie 跨域带上；
 *   - 基础地址取自 `VITE_API_BASE_URL`；
 *   - 默认 10s 超时。
 *
 * 拦截器行为：
 *   - 响应成功：解出 envelope 的 `data` 字段；
 *   - 响应失败：
 *       - 40101（Access Token 过期）→ 自动调用 /auth/refresh（single-flight）→ 成功后重放原请求；
 *       - 40103（Refresh Token 失效）→ 清内存 Token + 跳 /login；
 *       - 其他业务码 → 透传给调用方（AntD message.error）；
 *   - 通过 `_skipRefresh` 配置项可让某些请求（如 /auth/refresh 自身）绕过重试。
 */

// 单飞队列：refresh 进行中时，其他 40101 排队等待新 token
let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(cb: (token: string) => void): void {
  refreshSubscribers.push(cb);
}

function flushSubscribers(token: string): void {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  withCredentials: true,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

// 请求拦截器：自动注入 Bearer Access Token
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

// 响应拦截器
apiClient.interceptors.response.use(
  (response) => {
    // 后端统一信封：{ code, message, data }
    const payload = response.data as ApiResponse<unknown>;
    if (payload && typeof payload === 'object' && 'code' in payload) {
      response.data = payload.data;
    }
    return response;
  },
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const originalRequest = error.config as
      (InternalAxiosRequestConfig & { _skipRefresh?: boolean; _isRetry?: boolean }) | undefined;
    const status = error.response?.status;
    const code = getBusinessCode(error);

    // refresh 自身失败：不递归，直接抛
    if (originalRequest?._skipRefresh) {
      return Promise.reject(error);
    }

    // 40103：refresh 已失效，直接登出
    if (status === 401 && code === BusinessCode.REFRESH_TOKEN_INVALID) {
      useAuthStore.getState().clear();
      redirectToLogin();
      return Promise.reject(error);
    }

    // 40101：access 过期 → 自动 refresh（single-flight）
    if (
      status === 401 &&
      code === BusinessCode.ACCESS_TOKEN_EXPIRED &&
      originalRequest &&
      !originalRequest._isRetry
    ) {
      originalRequest._isRetry = true;
      if (isRefreshing) {
        return new Promise<unknown>((resolve) => {
          subscribeTokenRefresh((newToken) => {
            originalRequest.headers.set('Authorization', `Bearer ${newToken}`);
            resolve(apiClient(originalRequest));
          });
        });
      }
      isRefreshing = true;
      try {
        const fresh: RefreshResponse = await authApi.refresh();
        useAuthStore.getState().setAccessToken(fresh.accessToken);
        isRefreshing = false;
        flushSubscribers(fresh.accessToken);
        originalRequest.headers.set('Authorization', `Bearer ${fresh.accessToken}`);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        isRefreshing = false;
        flushSubscribers('');
        refreshSubscribers = [];
        useAuthStore.getState().clear();
        redirectToLogin();
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  },
);

function redirectToLogin(): void {
  // 避免在已经处于 /login 时重复跳转
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.location.href = '/login';
  }
}

/** 取后端业务码 */
export function getBusinessCode(err: unknown): number | null {
  if (axios.isAxiosError<ApiResponse<unknown>>(err)) {
    const payload = err.response?.data;
    return payload?.code ?? null;
  }
  return null;
}

/** 取后端业务 message（用于 AntD message.error） */
export function getBusinessMessage(err: unknown, fallback = '操作失败'): string {
  if (axios.isAxiosError<ApiResponse<unknown>>(err)) {
    const payload = err.response?.data;
    return payload?.message ?? fallback;
  }
  return fallback;
}
