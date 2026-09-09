import { useParams } from 'react-router-dom';
import { PagePlaceholder } from '../../components/PagePlaceholder';

export function TransactionsListPage() {
  return (
    <PagePlaceholder
      pageId="P03"
      title="账目明细列表"
      subtitle="分页 + 多条件筛选（时间预设 / 类型 / 账户 / 分类 / 标签 / 金额区间 / 关键字）+ 排序。"
      stage={1}
      willImplement="阶段 3：账目 CRUD + 软删除；阶段 4：完整筛选条 UI"
    >
      <p>阶段 3 实现：账目 CRUD、软删除、余额事务更新。</p>
      <p>阶段 4 联调：补齐 7 项筛选控件（REQUIREMENTS §7.4），UI 适配桌面 + 移动端。</p>
    </PagePlaceholder>
  );
}

export function TransactionEditorPage({ mode }: { mode: 'new' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  return (
    <PagePlaceholder
      pageId="P04"
      title={mode === 'new' ? '新增账目' : `编辑账目 #${id ?? ''}`}
      subtitle="表单：金额 / 类型 / 账户 / 分类 / 日期 / 备注 / 标签（≤10，去重）。日期 ≤ 今天，金额 > 0。"
      stage={1}
      willImplement="阶段 3：表单 + DTO 校验；阶段 4：UI 适配抽屉 / 独立页"
    >
      <p>路由：{mode === 'new' ? '/transactions/new' : `/transactions/${id ?? ''}/edit`}。</p>
      <p>校验约束：</p>
      <ul>
        <li>{'金额：正则 ^(0|[1-9]\\d*)(\\.\\d{1,2})?$，DECIMAL(12,2)。'}</li>
        <li>日期：YYYY-MM-DD，禁用未来日期（前端 + 后端二次校验）。</li>
        <li>标签：≤10 个、去重；与分类类型一致（INCOME 只能挂 INCOME 分类）。</li>
        <li>账目-分类类型不一致 → 422（CATEGORY_TYPE_MISMATCH）。</li>
      </ul>
    </PagePlaceholder>
  );
}
