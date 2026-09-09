import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AccountsPage() {
  return (
    <PagePlaceholder
      pageId="P06"
      title="账户管理（资金账户管理）"
      subtitle="4 种账户类型：现金 / 银行卡 / 电子钱包 / 信用卡。允许负余额（v1.1）。"
      stage={1}
      willImplement="阶段 3：账户 CRUD + 余额重算；阶段 4：UI 适配 + 负余额视觉规范"
    >
      <p>约束：</p>
      <ul>
        <li>账户名称 ≤ 32 字符。</li>
        <li>编辑 initialBalance 后必须事务内重算 currentBalance。</li>
        <li>负余额：颜色 #991B1B + AlertTriangle 图标 + 中文 "已透支" / "余额为负"。</li>
        <li>硬删除：仅在无引用时允许；有引用仅可停用。</li>
      </ul>
    </PagePlaceholder>
  );
}
