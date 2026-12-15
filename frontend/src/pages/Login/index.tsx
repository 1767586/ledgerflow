import { AppearanceButton } from '../../components/Appearance';
import { useState } from 'react';
import { App, Button, Form, Input } from 'antd';
import { ArrowRightOutlined, LockOutlined, UserOutlined } from '@ant-design/icons';
import { authApi } from '../../api/auth';
import { getBusinessMessage } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';

interface LoginFormValues {
  username: string;
  password: string;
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
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const { message } = App.useApp();

  const onFinish = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const result = await authApi.login(values.username, values.password);
      setAccessToken(result.accessToken);
      message.success('登录成功');
      // RedirectIfAuthenticated owns the return path, including search and hash.
    } catch (err) {
      message.error(getBusinessMessage(err, '登录失败'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="lf-login">
      <div className="login-pref">
        <AppearanceButton />
      </div>
      <section className="login-box" aria-labelledby="login-title">
        <div className="lf-brand">
          <img src="/favicon.svg" width="38" height="38" alt="" />
          LedgerFlow
        </div>
        <h1 id="login-title">登录个人账本</h1>
        <Form<LoginFormValues>
          layout="vertical"
          onFinish={onFinish}
          size="large"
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
              placeholder="请输入用户名"
              autoCapitalize="none"
              spellCheck={false}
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
              placeholder="请输入密码"
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              block
              icon={<ArrowRightOutlined />}
              iconPosition="end"
            >
              登录
            </Button>
          </Form.Item>
        </Form>

        <details className="login-help">
          <summary>首次登录？</summary>
          管理员账号由部署时的 <code>backend/.env</code> 配置。首次启动自动创建，也可运行{' '}
          <code>npm run init:admin</code> 初始化。
        </details>
      </section>
    </main>
  );
}
