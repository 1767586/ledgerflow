import { Layout, Menu, Button, Space, Typography } from 'antd';
import {
  DashboardOutlined,
  AccountBookOutlined,
  TagsOutlined,
  WalletOutlined,
  BarChartOutlined,
  SettingOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';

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
    key: '/settings',
    icon: <SettingOutlined />,
    label: <Link to="/settings">系统设置</Link>,
  },
];

/**
 * 应用主布局（阶段 1 占位）。
 *
 * 视觉细节（导航展开 / 折叠、汉堡按钮、移动端 Drawer 等）
 * 在阶段 4 接入 design/DESIGN_NOTES.md §三 的最终布局。
 *
 * 阶段 1 仅保证：
 *   - 顶部栏 + 左侧导航 + 主区域三层结构；
 *   - 路由正确嵌套；
 *   - "记一笔"按钮可点击跳 /transactions/new。
 */
export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedKey =
    navItems.find((item) => item.key !== '/' && location.pathname.startsWith(item.key))?.key ?? '/';

  return (
    <Layout className="app-shell" style={{ minHeight: '100vh' }}>
      <Header className="app-shell__topbar">
        <Space size="middle" align="center">
          <Typography.Title level={4} style={{ margin: 0 }}>
            LedgerFlow
          </Typography.Title>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            个人记账系统 · 阶段 1 占位
          </Typography.Text>
        </Space>
        <Space size="middle">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/transactions/new')}
          >
            记一笔
          </Button>
        </Space>
      </Header>

      <Layout className="app-shell__body">
        <Sider className="app-shell__sidebar" width="var(--sidebar-width)">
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
