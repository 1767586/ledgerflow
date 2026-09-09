import { PagePlaceholder } from '../../components/PagePlaceholder';

export function DashboardPage() {
  return (
    <PagePlaceholder
      pageId="P02"
      title="仪表盘（首页）"
      subtitle="月度收支摘要、账户余额、近 30 天趋势、Top 5 支出分类等 6 图。v1.2 §5.6：无可用账户时顶部展示'创建你的第一个账户'引导卡。"
      stage={1}
      willImplement="阶段 4：仪表盘 + ECharts 图表（REQUIREMENTS §4.1.3 共 6 图）"
    >
      <ul style={{ marginTop: 0 }}>
        <li>月度收入 / 支出 / 结余</li>
        <li>分类支出占比饼图</li>
        <li>近 30 天收支趋势折线图</li>
        <li>各账户余额卡片</li>
        <li>Top 5 支出分类柱状图</li>
        <li>各分类预算执行进度条（第二阶段填充）</li>
      </ul>
    </PagePlaceholder>
  );
}
