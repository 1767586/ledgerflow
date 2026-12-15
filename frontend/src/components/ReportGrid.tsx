import { RecentEntries } from './RecentEntries';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { PlusOutlined } from '@ant-design/icons';
import { reportApi } from '../api/reports';
import type { DateRange } from '../utils/dateRange';
import {
  BalancesCard,
  BudgetCard,
  CategoryPieCard,
  SummaryStatCard,
  TopCategoriesCard,
  TrendCard,
} from './ReportCards';

interface Props {
  range: DateRange;
  month?: string;
  label: string;
  dashboard?: boolean;
}

function status(query: { isError: boolean; isLoading: boolean; refetch: () => Promise<unknown> }) {
  return {
    loading: query.isLoading,
    retry: query.isError ? () => void query.refetch() : undefined,
  };
}

/** Account balances are always current. Only the dashboard trend is a rolling 30-day window. */
export function ReportGrid({ range, month, label, dashboard = false }: Props) {
  const summary = useQuery({
    queryKey: ['report', 'summary', range],
    queryFn: () => reportApi.summary(range),
  });
  const balances = useQuery({
    queryKey: ['report', 'account-balances'],
    queryFn: () => reportApi.accountBalances(),
  });
  const trend = useQuery({
    queryKey: dashboard ? ['report', 'trend'] : ['report', 'trend', range],
    queryFn: () => (dashboard ? reportApi.trend() : reportApi.trend(range)),
  });
  const breakdown = useQuery({
    queryKey: ['report', 'category-breakdown', range],
    queryFn: () => reportApi.categoryBreakdown(range),
  });
  const top = useQuery({
    queryKey: ['report', 'top-categories', range],
    queryFn: () => reportApi.topCategories({ ...range, type: 'EXPENSE', limit: 5 }),
  });

  const trendPanel = (
    <div className="report-trend">
      <TrendCard
        title={dashboard ? '近 30 天收支趋势' : '收支趋势'}
        data={trend.data ?? []}
        {...status(trend)}
        emptyText={dashboard ? '近 30 天暂无收支' : '该区间暂无收支'}
      />
    </div>
  );
  const piePanel = (
    <div className="report-pie">
      <CategoryPieCard
        title={`${label}支出占比`}
        data={breakdown.data ?? []}
        {...status(breakdown)}
        emptyText="该时段暂无支出"
      />
    </div>
  );
  const accountsPanel = (
    <div className="report-accounts">
      <BalancesCard accounts={balances.data ?? []} {...status(balances)} />
    </div>
  );
  const budgetPanel = (
    <div className="report-budget">
      <BudgetCard month={month} />
    </div>
  );
  const topPanel = (
    <div className="report-top">
      <TopCategoriesCard
        title={`${label}支出 Top 5`}
        data={top.data ?? []}
        {...status(top)}
        emptyText="该时段暂无支出"
      />
    </div>
  );
  return (
    <>
      {dashboard && balances.isSuccess && !balances.data.some((a) => a.enabled) && (
        <aside className="lf-first">
          <div>
            <strong>创建你的第一个账户</strong>
            <p>选择现金、银行卡或电子钱包，开始记录收支。</p>
          </div>
          <Link className="ant-btn ant-btn-primary" to="/accounts">
            <PlusOutlined /> 去建账户
          </Link>
        </aside>
      )}
      <div className={`report-grid${dashboard ? ' is-home' : ' is-analysis'}`}>
        <div className="report-column report-overview">
          <SummaryStatCard title={label} data={summary.data} {...status(summary)} />
          {dashboard && <RecentEntries range={range} />}
        </div>
        {dashboard ? (
          <>
            <div className="report-column report-side">
              {accountsPanel}
              {budgetPanel}
            </div>
            <div className="report-charts">
              {trendPanel}
              {piePanel}
              {topPanel}
            </div>
          </>
        ) : (
          <>
            {trendPanel}
            {piePanel}
            {accountsPanel}
            {budgetPanel}
            {topPanel}
          </>
        )}
      </div>
    </>
  );
}
