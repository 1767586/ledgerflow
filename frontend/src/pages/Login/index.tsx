import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App, Button, Card, Form, Input, Typography } from 'antd';
import { LockOutlined, LoginOutlined, UserOutlined } from '@ant-design/icons';
import { authApi } from '../../api/auth';
import { getBusinessMessage } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';

interface LoginFormValues {
  username: string;
  password: string;
}

interface LocationState {
  from?: { pathname?: string };
}

/**
 * P01 登录页（阶段 2 实现）。
 *
 * 行为：
 *   - 校验：用户名 4-32 位 [a-zA-Z0-9_.-]；密码 8-128 位；
 *   - 提交：调用 POST /api/v1/auth/login；
 *   - 成功：写入内存 Access Token，跳转来源页或 "/"；
 *   - 失败：从响应信封中读取 message 显示，**不区分**用户名 / 密码错误。
 */
export function LoginPage() {
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const { message } = App.useApp();

  const fromPath = (location.state as LocationState | null)?.from?.pathname ?? '/';

  const onFinish = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const result = await authApi.login(values.username, values.password);
      setAccessToken(result.accessToken);
      message.success('登录成功');
      navigate(fromPath, { replace: true });
    } catch (err) {
      message.error(getBusinessMessage(err, '登录失败'));
    } finally {
      setSubmitting(false);
    }
  };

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
          width: 380,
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
          <Typography.Text type="secondary">个人记账系统 · 登录</Typography.Text>
        </div>

        <Form<LoginFormValues>
          layout="vertical"
          onFinish={onFinish}
          autoComplete="off"
          initialValues={{ username: '', password: '' }}
          requiredMark={false}
        >
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: '请输入用户名' },
              { min: 4, max: 32, message: '用户名长度 4-32 位' },
              {
                pattern: /^[a-zA-Z0-9_.-]+$/,
                message: '仅允许字母、数字、下划线、点、连字符',
              },
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="admin"
              autoComplete="username"
              allowClear
            />
          </Form.Item>

          <Form.Item
            name="password"
            label="密码"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 8, max: 128, message: '密码长度 8-128 位' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              block
              icon={<LoginOutlined />}
            >
              登录
            </Button>
          </Form.Item>
        </Form>

        <Typography.Paragraph
          type="secondary"
          style={{ fontSize: 12, marginTop: 16, marginBottom: 0, textAlign: 'center' }}
        >
          默认管理员账号在 <code>backend/.env</code> 的 <code>ADMIN_USERNAME</code> /{' '}
          <code>ADMIN_PASSWORD</code>；首次启动自动创建或通过 <code>npm run init:admin</code>{' '}
          初始化。
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
