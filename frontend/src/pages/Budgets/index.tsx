import { PagePlaceholder } from '../../components/PagePlaceholder';

export function BudgetsPage() {
  return (
    <PagePlaceholder
      pageId="P10"
      title="预算管理（月度预算规划）"
      subtitle="按月为支出分类设置预算；阈值 80% 黄色预警 / ≥100% 红色超支（最终基线：REQUIREMENTS §7.3）。"
      stage={1}
      willImplement="阶段 5：仅占位入口与空状态，不实现完整业务"
    >
      <p>本页面在阶段 1 保留路由与空状态说明；业务实现在第二阶段。</p>
      <p>v1.2 强约束：预算仅允许绑定 type=EXPENSE 的分类；INCOME 分类尝试返回 422。</p>
    </PagePlaceholder>
  );
}
