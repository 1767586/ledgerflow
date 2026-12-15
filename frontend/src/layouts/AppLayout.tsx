import { useState } from 'react';
import { Layout, Menu, Button, Space, Typography, Dropdown, Avatar } from 'antd';
import {
  DashboardOutlined,
  AccountBookOutlined,
  TagsOutlined,
  WalletOutlined,
  BarChartOutlined,
  SettingOutlined,
  PlusOutlined,
  UserOutlined,
  LogoutOutlined,
  MoonOutlined,
  SunOutlined,
  PieChartOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { App as AntApp } from 'antd';
import { authApi } from '../api/auth';
import { getBusinessMessage } from '../api/client';
import { useAuthStore } from '../stores/auth.store';
import { useThemeStore } from '../stores/theme.store';
import { useMe } from '../hooks/useMe';

const { Header, Sider, Content } = Layout;

const navItems = [
  { key: '/', icon: <DashboardOutlined />, label: <Link to="/">仪表盘</Link> },
  {
    key: '/transactions',
    icon: <AccountBookOutlined />,
    label: <Link to="/transactions">账目明细</Link>,
  },
  {
    key: '/accounts',
    icon: <WalletOutlined />,
    label: <Link to="/accounts">账户管理</Link>,
  },
  {
    key: '/categories',
    icon: <TagsOutlined />,
    label: <Link to="/categories">分类设置</Link>,
  },
  {
    key: '/tags',
    icon: <TagsOutlined />,
    label: <Link to="/tags">标签管理</Link>,
  },
  {
    key: '/reports',
    icon: <BarChartOutlined />,
    label: <Link to="/reports">统计报表</Link>,
  },
  {
    key: '/budgets',
    icon: <PieChartOutlined />,
    label: <Link to="/budgets">预算管理</Link>,
  },
  {
    key: '/import-export',
    icon: <SwapOutlined />,
    label: <Link to="/import-export">导入导出</Link>,
  },
  {
    key: '/settings',
    icon: <SettingOutlined />,
    label: <Link to="/settings">系统设置</Link>,
  },
];

/**
 * 应用主布局。
 *
 * 阶段 2 新增：
 *   - 右上角用户菜单：显示当前用户、点击"退出登录"调用 /auth/logout；
 *   - 顶部右侧"记一笔"按钮跳转 /transactions/new；
 *   - 用户菜单的 Dropdown 触发逻辑在主组件内。
 */
export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clear);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const { message } = AntApp.useApp();
  const { data: me } = useMe();
  const [loggingOut, setLoggingOut] = useState(false);
  // 阶段 4 响应式（最简折叠）：小屏 Sider 自动收成图标栏，可通过 antd 内置 trigger 展开
  const [collapsed, setCollapsed] = useState(false);

  const selectedKey =
    navItems.find((item) => item.key !== '/' && location.pathname.startsWith(item.key))?.key ?? '/';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authApi.logout();
      clearAuth();
      message.success('已退出登录');
      navigate('/login', { replace: true });
    } catch (err) {
      message.error(getBusinessMessage(err, '退出失败'));
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <Layout className="app-shell" style={{ minHeight: '100vh' }}>
      <Header className="app-shell__topbar">
        <Space size="middle" align="center">
          <Typography.Title level={4} style={{ margin: 0 }}>
            LedgerFlow
          </Typography.Title>
          <Typography.Text
            type="secondary"
            style={{ fontSize: 12 }}
            className="app-shell__subtitle"
          >
            个人记账系统
          </Typography.Text>
        </Space>
        <Space size="middle">
          <Button
            type="text"
            icon={theme === 'dark' ? <SunOutlined /> : <MoonOutlined />}
            onClick={toggleTheme}
            title={theme === 'dark' ? '切换到亮色' : '切换到暗色'}
            aria-label={theme === 'dark' ? '切换到亮色' : '切换到暗色'}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/transactions/new')}
          >
            记一笔
          </Button>
          <Dropdown
            menu={{
              items: [
                {
                  key: 'username',
                  label: me?.username ? `当前用户：${me.username}` : '当前用户',
                  disabled: true,
                },
                { type: 'divider' },
                {
                  key: 'logout',
                  icon: <LogoutOutlined />,
                  label: '退出登录',
                  onClick: handleLogout,
                },
              ],
            }}
            placement="bottomRight"
          >
            <Button
              type="text"
              icon={<Avatar size={28} icon={<UserOutlined />} />}
              loading={loggingOut}
            />
          </Dropdown>
        </Space>
      </Header>

      <Layout className="app-shell__body">
        <Sider
          className="app-shell__sidebar"
          width="var(--sidebar-width)"
          collapsedWidth={72}
          breakpoint="lg"
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
        >
          <Menu
            mode="inline"
            selectedKeys={[selectedKey]}
            items={navItems}
            style={{ borderRight: 0 }}
          />
        </Sider>
        <Content className="app-shell__main">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
