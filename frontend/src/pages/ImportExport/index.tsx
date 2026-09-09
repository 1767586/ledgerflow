import { PagePlaceholder } from '../../components/PagePlaceholder';

export function ImportExportPage() {
  return (
    <PagePlaceholder
      pageId="P11"
      title="数据备份与迁移（导入 / 导出）"
      subtitle="CSV 模板下载、CSV 导入、CSV / Excel 导出。"
      stage={1}
      willImplement="阶段 5：仅占位入口与空状态，不实现完整业务"
    >
      <p>本页面在阶段 1 保留路由与空状态说明；业务实现在第二阶段。</p>
      <p>第一阶段不提供导入导出能力，避免与 REQUIREMENTS §4.2 范围冲突。</p>
    </PagePlaceholder>
  );
}
