import { Suspense, useEffect, useState } from 'react';
import { App as AntApp, Avatar, Button, Drawer, Dropdown, Skeleton, Tooltip } from 'antd';
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BarChartOutlined,
  CalendarOutlined,
  CreditCardOutlined,
  DownOutlined,
  FileTextOutlined,
  HomeOutlined,
  LogoutOutlined,
  MenuOutlined,
  PieChartOutlined,
  PlusOutlined,
  SettingOutlined,
  SwapOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { getBusinessMessage } from '../api/client';
import { useAuthStore } from '../stores/auth.store';
import { AppearanceButton } from '../components/Appearance';
import { useMe } from '../hooks/useMe';
import { usePhone, useTablet } from '../hooks/useNarrow';

const daily = [
  { path: '/', icon: <HomeOutlined />, label: '收支概览', short: '首页' },
  { path: '/transactions', icon: <FileTextOutlined />, label: '账目明细', short: '明细' },
  { path: '/reports', icon: <BarChartOutlined />, label: '统计报表', short: '报表' },
];
const tools = [
  { path: '/accounts', icon: <CreditCardOutlined />, label: '账户管理' },
  { path: '/budgets', icon: <PieChartOutlined />, label: '预算管理' },
  { path: '/categories', icon: <AppstoreOutlined />, label: '分类设置' },
  { path: '/tags', icon: <TagsOutlined />, label: '标签管理' },
  { path: '/import-export', icon: <SwapOutlined />, label: '导入导出' },
];
const settings = { path: '/settings', icon: <SettingOutlined />, label: '系统设置' };
const secondary = [...tools, settings];
const dateLabel = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'full' });

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clear);
  const { message } = AntApp.useApp();
  const { data: me } = useMe();
  const [loggingOut, setLoggingOut] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [today, setToday] = useState(() => dateLabel.format(new Date()));
  const phone = usePhone();
  const tablet = useTablet();
  const compact = !phone && (tablet || collapsed);
  const selected = location.pathname.startsWith('/transactions/')
    ? '/transactions'
    : location.pathname;
  const editing = location.pathname.startsWith('/transactions/');
  const moreOpen = Boolean(location.state?.ledgerMore);
  const user = me?.username || '当前用户';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    const update = () => setToday(dateLabel.format(new Date()));
    const timer = window.setInterval(update, 60000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (moreOpen && !phone) navigate(-1);
  }, [moreOpen, phone, navigate]);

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
  const brand = (
    <Link to="/" className="lf-brand" aria-label="LedgerFlow 首页">
      <img src="/favicon.svg" alt="" width={32} height={32} />
      {!compact && <span>LedgerFlow</span>}
    </Link>
  );
  function navItem(item: (typeof tools)[number]) {
    const link = (
      <Link
        key={item.path}
        to={item.path}
        replace={moreOpen}
        className="lf-link"
        aria-label={item.label}
        aria-current={selected === item.path ? 'page' : undefined}
      >
        {item.icon}
        {!compact && item.label}
      </Link>
    );
    return compact ? (
      <Tooltip key={item.path} placement="right" title={item.label}>
        {link}
      </Tooltip>
    ) : (
      link
    );
  }
  function tab(item: (typeof daily)[number]) {
    return (
      <Link
        className="lf-tab"
        to={item.path}
        aria-current={selected === item.path ? 'page' : undefined}
      >
        {item.icon}
        <span>{item.short}</span>
      </Link>
    );
  }
  return (
    <div className={`lf-shell${compact ? ' is-compact' : ''}${editing ? ' is-editor' : ''}`}>
      {!phone && (
        <aside className="lf-rail">
          {brand}
          <nav aria-label="主导航">
            {!compact && <div className="lf-group">常用</div>}
            {daily.map(navItem)}
            <div className="lf-divider" />
            {!compact && <div className="lf-group">账本管理</div>}
            {tools.map(navItem)}
          </nav>
          <div className="lf-rail-end">
            {navItem(settings)}
            {!tablet && (
              <button
                type="button"
                className="lf-link"
                aria-label={compact ? '展开导航' : '收起导航'}
                onClick={() => setCollapsed(!collapsed)}
              >
                {compact ? (
                  <ArrowRightOutlined />
                ) : (
                  <>
                    <ArrowLeftOutlined />
                    收起导航
                  </>
                )}
              </button>
            )}
          </div>
        </aside>
      )}
      <div className="lf-content">
        <header className="lf-bar">
          {phone ? (
            brand
          ) : (
            <span className="lf-today">
              <CalendarOutlined />
              {today}
            </span>
          )}
          <div className="lf-actions">
            {!phone && !editing && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate('/transactions/new')}
              >
                记一笔
              </Button>
            )}
            <AppearanceButton />
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: [
                  { key: 'username', label: `当前用户：${user}`, disabled: true },
                  {
                    key: 'settings',
                    label: <Link to="/settings">系统设置</Link>,
                    icon: <SettingOutlined />,
                  },
                  { type: 'divider' },
                  {
                    key: 'logout',
                    label: '退出登录',
                    icon: <LogoutOutlined />,
                    onClick: handleLogout,
                  },
                ],
              }}
            >
              <Button
                type="text"
                className="lf-user"
                aria-label="用户菜单"
                title={user}
                loading={loggingOut}
              >
                <Avatar size={32}>{user.slice(0, 1).toUpperCase()}</Avatar>
                {!phone && (
                  <>
                    <DownOutlined />
                  </>
                )}
              </Button>
            </Dropdown>
          </div>
        </header>
        <main className="lf-main">
          <Suspense fallback={<Skeleton active aria-label="加载页面" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {phone && !editing && (
        <>
          <div className="lf-dock">
            <nav className="lf-tabs" aria-label="底部导航">
              {tab(daily[0])}
              {tab(daily[1])}
              {tab(daily[2])}
              <button
                type="button"
                className="lf-tab"
                aria-expanded={moreOpen}
                aria-current={secondary.some((i) => i.path === selected) ? 'page' : undefined}
                onClick={() =>
                  navigate(
                    { pathname: location.pathname, search: location.search, hash: location.hash },
                    { state: { ledgerMore: true } },
                  )
                }
              >
                <MenuOutlined />
                <span>更多</span>
              </button>
            </nav>
            <Link to="/transactions/new" aria-label="记一笔" className="lf-fab lens">
              <PlusOutlined />
            </Link>
          </div>
          <Drawer
            title="更多"
            placement="bottom"
            height="auto"
            rootClassName="lf-more"
            open={moreOpen}
            onClose={() => navigate(-1)}
          >
            <nav className="lf-more-grid" aria-label="账本管理">
              {secondary.map(navItem)}
            </nav>
          </Drawer>
        </>
      )}
    </div>
  );
}
