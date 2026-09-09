import { PagePlaceholder } from '../../components/PagePlaceholder';

export function TagsPage() {
  return (
    <PagePlaceholder
      pageId="P07"
      title="标签管理"
      subtitle="跨分类的灵活标记，user 范围内唯一（≤20 字符）。"
      stage={1}
      willImplement="阶段 3：标签 CRUD + 停用；阶段 4：UI 适配"
    >
      <p>约束：</p>
      <ul>
        <li>单笔账目最多 10 个标签，去重（前后端双重校验）。</li>
        <li>未被引用可硬删；被引用仅可停用；停用后历史账目仍展示原名。</li>
        <li>userId 范围内 name 唯一（Prisma @@unique）。</li>
      </ul>
    </PagePlaceholder>
  );
}
