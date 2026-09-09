import { LoginOutlined } from '@ant-design/icons';
import { Card, Typography } from 'antd';
import { Link } from 'react-router-dom';

/**
 * P01 登录页（阶段 2 实现）。
 *
 * 阶段 1 占位：
 *   - 居居中卡片（与 design/DESIGN_NOTES §3 桌面布局一致）；
 *   - 主色 `#0F172A` 应用在 Icon 与标题上；
 *   - 不复制 Stitch HTML（_11）。
 */
export function LoginPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--color-surface-canvas)',
      }}
    >
      <Card
        style={{
          width: 360,
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-tier-3)',
          border: '1px solid var(--color-border-strong)',
        }}
        styles={{ body: { padding: 32 } }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <LoginOutlined style={{ fontSize: 40, color: 'var(--color-primary)' }} />
          <Typography.Title level={3} style={{ marginTop: 12, marginBottom: 0 }}>
            LedgerFlow
          </Typography.Title>
          <Typography.Text type="secondary">个人记账系统 · 阶段 1 占位</Typography.Text>
        </div>

        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          登录表单（用户名 / 密码 / 提交）将在 <strong>阶段 2</strong> 接入。 本页面为 P01
          占位，不复制 Stitch HTML（_11）。
        </Typography.Paragraph>

        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <Link to="/">返回仪表盘占位</Link>
        </div>
      </Card>
    </div>
  );
}
