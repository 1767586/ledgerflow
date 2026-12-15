import { useReduceMotion } from './hooks/useNarrow';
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
  const reduceMotion = useReduceMotion();

  // 阶段 4：把主题写到 <html data-theme>（index.html 首帧脚本已做初值，这里保持后续切换同步）
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#151f32' : '#ffffff');
  }, [theme]);

  const themeConfig = useMemo(() => {
    const dark = theme === 'dark';
    const surface = dark ? '#151f32' : '#ffffff';
    return {
      algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      token: {
        motion: !reduceMotion,
        colorPrimary: dark ? '#6496ff' : '#2854d5',
        colorLink: dark ? '#99bbff' : '#244eca',
        colorSuccess: dark ? '#3bd9ac' : '#058363',
        colorError: dark ? '#ff8295' : '#cf374d',
        colorWarning: dark ? '#ffc45b' : '#a66005',
        colorBgContainer: surface,
        colorBgElevated: surface,
        colorBgLayout: dark ? '#0c1423' : '#f5f7fb',
        colorText: dark ? '#edf2ff' : '#152340',
        colorTextSecondary: dark ? '#afbdd3' : '#596b85',
        colorBorder: dark ? '#41516b' : '#d4ddea',
        colorBorderSecondary: dark ? '#2a3850' : '#e2e8f2',
        controlHeight: 38,
        controlHeightLG: 46,
        controlHeightSM: 30,
        borderRadius: 9,
        borderRadiusLG: 16,
        fontFamily:
          "Inter, Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif",
      },
      components: {
        Button: { primaryShadow: 'none', defaultShadow: 'none', fontWeight: 500 },
        Card: { headerFontSize: 16 },
        Table: {
          headerBg: dark ? '#1d2a40' : '#f6f8fc',
          headerColor: dark ? '#c6d2eb' : '#566581',
          cellPaddingInline: 12,
          cellPaddingBlock: 13,
        },
      },
    };
  }, [theme, reduceMotion]);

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
                minHeight: '100dvh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'var(--color-surface-canvas)',
              }}
            >
              <Spin size="large" aria-label="正在恢复会话" />
            </div>
          ) : (
            <AppRouter />
          )}
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}
