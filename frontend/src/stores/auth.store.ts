import { create } from 'zustand';

/**
 * 认证状态（REQUIREMENTS §6.2 v1.2）：
 *   - Access Token 仅保存在内存（Zustand store），不写 localStorage / Cookie；
 *   - Refresh Token 仅由后端写入 httpOnly Cookie，前端 JS 不可访问；
 *   - 进程重启后内存自动清空；前端在启动时**直接**调用 POST /auth/refresh 恢复会话。
 */
export interface AuthState {
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  setAccessToken: (accessToken) => set({ accessToken }),
  clear: () => set({ accessToken: null }),
}));
