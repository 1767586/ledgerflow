import { PagePlaceholder } from '../../components/PagePlaceholder';

export function ReportsPage() {
  return (
    <PagePlaceholder
      pageId="P08"
      title="统计报表（收支统计分析）"
      subtitle="与仪表盘图表类似，但支持自定义时间区间筛选（今天 / 最近 7 天 / 最近 30 天 / 本月 / 自定义）。"
      stage={1}
      willImplement="阶段 4：报表 + 自定义日期筛选 + ECharts"
    >
      <p>接口（REQUIREMENTS §4.1.5 / §8.4.6）：</p>
      <ul>
        <li>GET /api/v1/reports/summary</li>
        <li>GET /api/v1/reports/category-breakdown</li>
        <li>GET /api/v1/reports/trend</li>
        <li>GET /api/v1/reports/account-balances</li>
        <li>GET /api/v1/reports/top-categories</li>
        <li>GET /api/v1/reports/budget-progress（第二阶段填充）</li>
      </ul>
      <p>默认本月（v1.2 §8.4.6）；granularity=day/week/month。</p>
    </PagePlaceholder>
  );
}
