/**
 * 认证相关接口（REQUIREMENTS §8.4.1）。
 *
 *   GET  /api/v1/auth/setup-status → 查询是否需要首次设置
 *   POST /api/v1/auth/setup        → 首次设置管理员账号并自动登录
 *   POST /api/v1/auth/login      → 登录（返回 Access Token）
 *   POST /api/v1/auth/refresh    → 刷新（要求 Refresh Cookie）
 *   POST /api/v1/auth/logout     → 退出（撤销 Refresh + 清 Cookie）
 *   GET  /api/v1/auth/me         → 当前用户
 *   POST /api/v1/auth/password   → 修改密码
 *
 * 后端响应已包成 { code, message, data } 信封，apiClient 已解出 data，
 * 故此处返回类型即最终 data 的形状。
 */

import { apiClient } from './client';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 跳过 40101 自动 refresh 重试（refresh / logout 自身使用） */
    _skipRefresh?: boolean;
  }
  export interface InternalAxiosRequestConfig {
    /** 标记已重试，防止死循环 */
    _isRetry?: boolean;
  }
}

export interface CurrentUser {
  id: number;
  username: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  user: { id: number; username: string };
}

export interface RefreshResponse {
  accessToken: string;
  expiresIn: number;
}

export interface SetupStatusResponse {
  initialized: boolean;
}

export const authApi = {
  async setupStatus(): Promise<SetupStatusResponse> {
    const { data } = await apiClient.get<SetupStatusResponse>('/auth/setup-status', {
      _skipRefresh: true,
    });
    return data;
  },

  async setup(username: string, password: string): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>(
      '/auth/setup',
      { username, password },
      { _skipRefresh: true },
    );
    return data;
  },

  async login(username: string, password: string): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/auth/login', {
      username,
      password,
    });
    return data;
  },

  async refresh(): Promise<RefreshResponse> {
    const { data } = await apiClient.post<RefreshResponse>('/auth/refresh', undefined, {
      // 不让 refresh 走 401 重试逻辑（refresh 自己就是用来恢复的）
      _skipRefresh: true,
    });
    return data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout', undefined, { _skipRefresh: true });
  },

  async me(): Promise<CurrentUser> {
    const { data } = await apiClient.get<CurrentUser>('/auth/me');
    return data;
  },

  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    await apiClient.post('/auth/password', { oldPassword, newPassword });
  },
};
