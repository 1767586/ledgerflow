import { useState } from 'react';
import { App as AntApp, Button, Card, Form, Input, Segmented, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../api/auth';
import { getBusinessMessage } from '../../api/client';
import { useThemeStore } from '../../stores/theme.store';
import type { ThemeName } from '../../stores/theme.store';
import { useAuthStore } from '../../stores/auth.store';

const { Title, Text } = Typography;

interface PasswordForm {
  oldPassword: string;
  newPassword: string;
  confirm: string;
}

/**
 * 设置页（P09，阶段 4）：主题切换 + 修改密码。
 *
 * 主题：写入 AntD ConfigProvider（App.tsx）+ <html data-theme>；
 *       记忆于 SessionStorage（theme.store），刷新保持（REQUIREMENTS §11.1）。
 * 改密：后端 POST /auth/password 成功后撤销全部 Refresh Token，
 *       故前端清空登录态并回到登录页重新登录。
 */
export function SettingsPage() {
  const navigate = useNavigate();
  const { message } = AntApp.useApp();
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const clearAuth = useAuthStore((s) => s.clear);
  const [form] = Form.useForm<PasswordForm>();
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: PasswordForm) => {
    setSubmitting(true);
    try {
      await authApi.changePassword(values.oldPassword, values.newPassword);
      message.success('密码已修改，请使用新密码重新登录');
      clearAuth();
      navigate('/login', { replace: true });
    } catch (err) {
      message.error(getBusinessMessage(err, '修改密码失败'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="settings">
      <Title level={4} style={{ margin: 0, marginBottom: 16 }}>
        系统设置
      </Title>

      <div className="settings-grid">
        <Card title="外观">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <Text strong>主题</Text>
              <div>
                <Text type="secondary">切换后立即生效，刷新此标签页会保留当前主题。</Text>
              </div>
            </div>
            <Segmented
              value={theme}
              onChange={(v) => setTheme(v as ThemeName)}
              options={[
                { label: '亮色', value: 'light' },
                { label: '暗色', value: 'dark' },
              ]}
            />
          </div>
        </Card>

        <Card title="修改登录密码">
          <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
            修改成功后，本设备已登录会话将失效，需要重新登录。
          </Text>
          <Form<PasswordForm>
            form={form}
            layout="vertical"
            requiredMark="optional"
            onFinish={onFinish}
            style={{ maxWidth: 480 }}
          >
            <Form.Item
              label="当前密码"
              name="oldPassword"
              rules={[{ required: true, message: '请输入当前密码' }]}
            >
              <Input.Password autoComplete="current-password" placeholder="至少 8 位" />
            </Form.Item>
            <Form.Item
              label="新密码"
              name="newPassword"
              dependencies={['oldPassword']}
              rules={[
                { required: true, message: '请输入新密码' },
                { min: 8, message: '密码至少 8 位' },
                ({ getFieldValue }) => ({
                  validator(_, value: string) {
                    if (!value || value !== getFieldValue('oldPassword')) return Promise.resolve();
                    return Promise.reject(new Error('新密码不能与当前密码相同'));
                  },
                }),
              ]}
            >
              <Input.Password autoComplete="new-password" placeholder="8 - 128 位" />
            </Form.Item>
            <Form.Item
              label="确认新密码"
              name="confirm"
              dependencies={['newPassword']}
              rules={[
                { required: true, message: '请再次输入新密码' },
                ({ getFieldValue }) => ({
                  validator(_, value: string) {
                    if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                    return Promise.reject(new Error('两次输入的新密码不一致'));
                  },
                }),
              ]}
            >
              <Input.Password autoComplete="new-password" placeholder="再次输入新密码" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={submitting}>
                保存新密码
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </div>
    </div>
  );
}
