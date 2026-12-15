import { ConfigProvider, App as AntApp, Spin, theme as antdTheme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { AppRouter } from './router';
import { useThemeStore } from './stores/theme.store';
import { useSessionBootstrap } from './hooks/useSessionBootstrap';

/**
 * 应用根：装配 AntD ConfigProvider、QueryClient 与路由。
 *
 * 阶段 2 流程：
 *   1. useSessionBootstrap() 在挂载时直接 POST /api/v1/auth/refresh；
 *      成功 → 写入内存 Access Token → ready；失败 → 清空状态 → ready；
 *   2. ready 后由路由级 RequireAuth / RedirectIfAuthenticated 决定具体页面。
 */
export function App() {
  const theme = useThemeStore((s) => s.theme);
  const sessionStatus = useSessionBootstrap();

  // 阶段 4：把主题写到 <html data-theme>（index.html 首帧脚本已做初值，这里保持后续切换同步）
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // 主题化令牌：亮/暗各自一组（暗色用亮阶主色，保证按钮/链接在深底可读）
  const isDark = theme === 'dark';
  const themeConfig = useMemo(
    () =>
      isDark
        ? {
            algorithm: antdTheme.darkAlgorithm,
            token: {
              colorPrimary: '#3B82F6',
              colorLink: '#60A5FA',
              colorSuccess: '#34D399',
              colorError: '#FB7185',
              colorWarning: '#FBBF24',
              borderRadius: 8,
              fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
            },
            components: {
              Layout: {
                headerBg: '#1E293B',
                bodyBg: '#0F172A',
                siderBg: '#1E293B',
              },
            },
          }
        : {
            algorithm: antdTheme.defaultAlgorithm,
            token: {
              colorPrimary: '#0F172A',
              colorLink: '#2563EB',
              colorSuccess: '#059669',
              colorError: '#E11D48',
              colorWarning: '#D97706',
              borderRadius: 8,
              fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
            },
            components: {
              Layout: {
                headerBg: '#FFFFFF',
                bodyBg: '#F8FAFC',
                siderBg: '#FFFFFF',
              },
            },
          },
    [isDark],
  );

  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
    [],
  );

  return (
    <ConfigProvider locale={zhCN} theme={themeConfig}>
      <AntApp>
        <QueryClientProvider client={queryClient}>
          {sessionStatus === 'loading' ? (
            <div
              style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'var(--color-surface-canvas)',
              }}
            >
              <Spin size="large" tip="正在恢复会话…" />
            </div>
          ) : (
            <AppRouter />
          )}
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}
