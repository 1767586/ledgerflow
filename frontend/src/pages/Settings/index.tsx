import { PagePlaceholder } from '../../components/PagePlaceholder';

export function SettingsPage() {
  return (
    <PagePlaceholder
      pageId="P09"
      title="系统偏好与账户设置"
      subtitle="主题切换（亮 / 暗）+ 修改主登录密码 + 活动终端与会话安全。"
      stage={1}
      willImplement="阶段 2：修改密码；阶段 4：主题切换（SessionStorage 持久化）"
    >
      <p>本页面在阶段 4 才会引入完整 UI；当前仅占位。</p>
    </PagePlaceholder>
  );
}
