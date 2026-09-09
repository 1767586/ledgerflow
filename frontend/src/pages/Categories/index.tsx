import { PagePlaceholder } from '../../components/PagePlaceholder';

export function CategoriesPage() {
  return (
    <PagePlaceholder
      pageId="P05"
      title="分类管理（分类设置）"
      subtitle="最多两级分类，预置 16 个常用分类（10 支出 + 6 收入），支持新增 / 编辑 / 停用 / 删除。"
      stage={1}
      willImplement="阶段 3：分类 CRUD + 树形查询；阶段 4：UI 适配 + 二级分类交互"
    >
      <p>约束：</p>
      <ul>
        <li>父子分类 type 必须一致（v1.1 §3.3）。</li>
        <li>同级分类不可重名（v1.2 §9.2：Prisma @@unique 兜底二级 + 服务层兜底根级）。</li>
        <li>system=true 的预置分类仅可停用，不可硬删。</li>
      </ul>
    </PagePlaceholder>
  );
}
