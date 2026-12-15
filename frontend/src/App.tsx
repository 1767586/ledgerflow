import { useSurface } from './hooks/useSurface';
import { useReduceMotion } from './hooks/useNarrow';
import { ConfigProvider, App as AntApp, Spin, theme as antdTheme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { AppRouter } from './router';
import { useThemeStore } from './stores/theme.store';
import { useSessionBootstrap } from './hooks/useSessionBootstrap';
import { useSetupStatus } from './hooks/useSetupStatus';

/**
 * 应用根：装配 AntD ConfigProvider、QueryClient 与路由。
 *
 * 阶段 2 流程：
 *   1. useSessionBootstrap() 在挂载时直接 POST /api/v1/auth/refresh；
 *      成功 → 写入内存 Access Token → ready；失败 → 清空状态 → ready；
 *   2. useSetupStatus() 同时查询 /auth/setup-status，判断是否先进入首次设置；
 *   3. 都就绪后由路由级 Setup / RequireAuth / RedirectIfAuthenticated 决定具体页面。
 */
export function App() {
  const theme = useThemeStore((s) => s.theme);
  const sessionStatus = useSessionBootstrap();
  const { status: setupStatus, markInitialized } = useSetupStatus();
  const reduceMotion = useReduceMotion();
  useSurface(reduceMotion);
  const loading = sessionStatus === 'loading' || setupStatus === 'checking';

  // 阶段 4：把主题写到 <html data-theme>（index.html 首帧脚本已做初值，这里保持后续切换同步）
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#101b29' : '#e6eff6');
  }, [theme]);

  const themeConfig = useMemo(() => {
    const dark = theme === 'dark';
    const surface = dark ? '#17212b' : '#ffffff';
    return {
      algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      token: {
        motion: !reduceMotion,
        colorPrimary: dark ? '#76bef6' : '#0666ac',
        colorLink: dark ? '#91ccff' : '#075f9f',
        colorSuccess: dark ? '#63dbb5' : '#087457',
        colorError: dark ? '#ff9995' : '#bd3f42',
        colorWarning: dark ? '#eec07a' : '#925611',
        colorBgContainer: surface,
        colorBgElevated: surface,
        colorBgLayout: dark ? '#0b0f15' : '#edf2f6',
        colorText: dark ? '#ecf3fa' : '#122030',
        colorTextSecondary: dark ? '#acbdcd' : '#526477',
        colorBorder: dark ? '#42576b' : '#c9d7e1',
        colorBorderSecondary: dark ? '#2a3b4b' : '#e3eaf0',
        colorTextPlaceholder: dark ? '#9eafbe' : '#64768a',
        motionDurationMid: '0.2s',
        motionDurationSlow: '0.22s',
        controlHeight: 40,
        controlHeightLG: 48,
        controlHeightSM: 32,
        borderRadius: 12,
        borderRadiusLG: 20,
        fontFamily: "'Noto Sans SC', 'Source Han Sans SC', sans-serif",
      },
      components: {
        Button: { primaryShadow: 'none', defaultShadow: 'none', fontWeight: 500 },
        Card: { headerFontSize: 16 },
        Table: {
          headerBg: dark ? '#1d2a40' : '#f6f8fc',
          headerColor: dark ? '#c6d2eb' : '#566581',
          cellPaddingInline: 12,
          cellPaddingBlock: 12,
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
          {loading ? (
            <div
              style={{
                minHeight: '100dvh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'var(--color-surface-canvas)',
              }}
            >
              <Spin size="large" aria-label="正在加载" />
            </div>
          ) : (
            <AppRouter initialized={setupStatus === 'done'} onSetupComplete={markInitialized} />
          )}
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}
