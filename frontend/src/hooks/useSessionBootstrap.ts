import { useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import { useAuthStore } from '../stores/auth.store';

export type SessionStatus = 'loading' | 'ready';

/**
 * 应用启动期会话恢复（REQUIREMENTS §6.2 v1.2）：
 *   - 不读取任何 Access Token（内存本就为空）；
 *   - 直接调用 POST /api/v1/auth/refresh（带 Refresh Cookie）；
 *   - 成功 → 写入内存 Access Token → 渲染应用；
 *   - 失败 → 内存保持空 → RequireAuth 跳登录页。
 */
export function useSessionBootstrap(): SessionStatus {
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const [status, setStatus] = useState<SessionStatus>('loading');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fresh = await authApi.refresh();
        if (!cancelled) {
          setAccessToken(fresh.accessToken);
        }
      } catch {
        // 无 Refresh 或已失效：保持未登录态
        if (!cancelled) {
          useAuthStore.getState().clear();
        }
      } finally {
        if (!cancelled) setStatus('ready');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setAccessToken]);

  return status;
}
