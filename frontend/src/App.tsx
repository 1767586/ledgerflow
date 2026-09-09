import { ConfigProvider, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMemo } from 'react';
import { AppRouter } from './router';
import { useThemeStore } from './stores/theme.store';

/**
 * 应用根：装配 AntD ConfigProvider、QueryClient 与路由。
 *
 * 阶段 1 约定：
 *   - 主色 `#0F172A`（最终基线）；
 *   - 仅浅色主题；阶段 4 接入暗色算法；
 *   - 不在此处触发 `/auth/refresh` —— 阶段 2 接入（REQUIREMENTS §6.2 v1.2）。
 */
export function App() {
  const theme = useThemeStore((s) => s.theme);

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
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: theme === 'dark' ? undefined : undefined, // 阶段 4 接入暗色 algorithm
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
      }}
    >
      <AntApp>
        <QueryClientProvider client={queryClient}>
          <AppRouter />
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}
