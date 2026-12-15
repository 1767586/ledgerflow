import { AppearanceButton } from '../../components/Appearance';
import { useState } from 'react';
import { App, Button, Form, Input } from 'antd';
import { ArrowRightOutlined, LockOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../api/auth';
import { getBusinessCode, getBusinessMessage } from '../../api/client';
import { BusinessCode } from '../../api/types';
import { useAuthStore } from '../../stores/auth.store';

interface SetupFormValues {
  username: string;
  password: string;
  confirmPassword: string;
}

interface SetupPageProps {
  onSetupComplete: () => void;
}

/**
 * 首次使用：创建管理员账号并直接进入账本。
 * 页面沿用登录页的布局、品牌区和控件样式，只多一个确认密码字段。
 */
export function SetupPage({ onSetupComplete }: SetupPageProps) {
  const [submitting, setSubmitting] = useState(false);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const navigate = useNavigate();
  const { message } = App.useApp();

  const onFinish = async (values: SetupFormValues) => {
    setSubmitting(true);
    try {
      const result = await authApi.setup(values.username, values.password);
      setAccessToken(result.accessToken);
      onSetupComplete();
      message.success('账号已创建，欢迎使用 LedgerFlow');
      navigate('/', { replace: true });
    } catch (err) {
      if (getBusinessCode(err) === BusinessCode.CONFLICT) {
        message.info(getBusinessMessage(err, '账本已完成初始设置，请直接登录'));
        onSetupComplete();
        navigate('/login', { replace: true });
      } else {
        message.error(getBusinessMessage(err, '账号设置失败，请稍后重试'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="lf-login">
      <div className="login-pref">
        <AppearanceButton />
      </div>
      <section className="login-box" aria-labelledby="setup-title">
        <div className="lf-brand">
          <img src="/favicon.svg" width="38" height="38" alt="" />
          LedgerFlow
        </div>
        <h1 id="setup-title">设置你的账本账号</h1>
        <p className="login-intro">第一次使用，先给自己设个用户名和密码。以后打开就用它登录。</p>
        <Form<SetupFormValues>
          layout="vertical"
          onFinish={onFinish}
          size="large"
          initialValues={{ username: '', password: '', confirmPassword: '' }}
          requiredMark={false}
          scrollToFirstError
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
              placeholder="设置一个用户名"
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
              placeholder="至少 8 位"
              autoComplete="new-password"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="确认密码"
            dependencies={['password']}
            rules={[
              { required: true, message: '请再输入一次密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) return Promise.resolve();
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="再输入一次密码"
              autoComplete="new-password"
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
              创建并进入
            </Button>
          </Form.Item>
        </Form>

        <details className="login-help">
          <summary>填写要求</summary>
          {
            '用户名 4-32 位，支持字母、数字、下划线、点和连字符；密码 8-128 位。账号只需要设置一次，之后可在「设置」里修改密码。'
          }
        </details>
      </section>
    </main>
  );
}
