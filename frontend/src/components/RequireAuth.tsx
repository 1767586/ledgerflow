import { Navigate, useLocation, type Location } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from '../stores/auth.store';

/**
 * 路由守卫：未登录则跳转到 /login，并把当前位置作为 state 传入，登录后可回跳。
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();
  if (!accessToken) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <>{children}</>;
}

/**
 * 反向守卫：用于 /login 等"已登录就不应再访问"的页面。
 */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();
  if (accessToken) {
    // Use only the in-app location recorded by RequireAuth, not a query parameter.
    const from = (location.state as { from?: Location } | null)?.from;
    const back =
      from && /^\/(?!\/)/.test(from.pathname) && from.pathname !== '/login'
        ? { pathname: from.pathname, search: from.search, hash: from.hash }
        : '/';
    return <Navigate to={back} replace />;
  }
  return <>{children}</>;
}
