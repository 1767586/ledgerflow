import { useQuery } from '@tanstack/react-query';
import { authApi, type CurrentUser } from '../api/auth';
import { useAuthStore } from '../stores/auth.store';

/**
 * 当前用户信息（带 access token 守卫）：只有内存里有 token 才发请求。
 * 40101 由 apiClient 拦截器自动 refresh 后重放，调用方无需感知。
 */
export function useMe() {
  const hasToken = Boolean(useAuthStore((s) => s.accessToken));
  return useQuery<CurrentUser>({
    queryKey: ['me'],
    enabled: hasToken,
    queryFn: () => authApi.me(),
    staleTime: 60_000,
  });
}
