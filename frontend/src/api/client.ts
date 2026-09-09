import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiResponse } from './types';
import { BusinessCode } from './types';

/**
 * Axios 实例（REQUIREMENTS v1.2 §6.2）：
 *   - `withCredentials: true` 确保 Refresh Cookie 跨域带上；
 *   - 基础地址取自 `VITE_API_BASE_URL`；
 *   - 默认 10s 超时。
 *
 * 阶段 1 仅搭骨架：
 *   - 成功响应统一解出 `data` 字段；
 *   - 401 与业务错误透传到调用方（后续阶段 2 实现自动 refresh）；
 *   - 已在 `interceptors.response` 留下 refresh / 重试 / 跳转登录 的
 *     实现位，**阶段 1 不生效**。
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  withCredentials: true,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.response.use(
  (response) => {
    // 后端统一信封：{ code, message, data }
    const payload = response.data as ApiResponse<unknown>;
    if (payload && typeof payload === 'object' && 'code' in payload) {
      response.data = payload.data;
    }
    return response;
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    // 阶段 2 实现位：
    //   - code === 40101 → POST /auth/refresh，成功后重放原请求
    //   - code === 40103 → 清内存 Token + 跳 /login
    //   - 其他业务码 → 用 message 抛出，调用方 AntD message.error
    return Promise.reject(error);
  },
);

/** 取后端业务码（用于阶段 2 分支判断） */
export function getBusinessCode(err: unknown): number | null {
  if (axios.isAxiosError<ApiResponse<unknown>>(err)) {
    const payload = err.response?.data;
    return payload?.code ?? null;
  }
  return null;
}

/** 防止阶段 2 之前误用未实现的 refresh helper */
export const __stage1_unused_BusinessCode = BusinessCode;
