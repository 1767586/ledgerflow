import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Card, Empty, Progress, Skeleton } from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  BankOutlined,
  CreditCardOutlined,
  DownOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  MobileOutlined,
  RightOutlined,
  UpOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as echarts from 'echarts/core';
import { LineChart, BarChart, PieChart } from 'echarts/charts';
import { LegendComponent, TooltipComponent, GridComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';
import type {
  AccountBalance,
  CategoryBreakdownItem,
  CategoryStat,
  MonthlySummary,
  TrendPoint,
} from '../api/types';
import { budgetApi } from '../api/budgets';
import { formatMoney, yuan } from '../utils/format';
import { ACCOUNT_TYPE_LABEL } from '../constants/ledger';
import { useThemeStore } from '../stores/theme.store';
import { usePhone } from '../hooks/useNarrow';
import { LoadError } from './ResponsiveFields';

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  LegendComponent,
  TooltipComponent,
  GridComponent,
  CanvasRenderer,
]);

interface Status {
  loading?: boolean;
  retry?: () => void;
}
interface ChartProps<T> extends Status {
  title: string;
  data: T[];
  emptyText: string;
}

function Panel({
  title,
  loading,
  retry,
  children,
  action,
  className = '',
}: Status & {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={`dashboard-card ${className}`}>
      <div className="panel-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {retry ? (
        <LoadError retry={retry} label={title} />
      ) : loading ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : (
        children
      )}
    </Card>
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="panel-empty">
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} />
    </div>
  );
}

export function SummaryStatCard({
  title,
  data,
  loading,
  retry,
}: Status & { title: string; data?: MonthlySummary }) {
  const [hidden, setHidden] = useState(false);
  if (retry) return <LoadError label="收支汇总" retry={retry} />;
  const amount = (key: keyof MonthlySummary) => {
    if (!data || loading) return <strong className="numeric">—</strong>;
    if (hidden) return <strong className="numeric">••••••</strong>;
    const text = formatMoney(data[key]);
    return (
      <strong className={`numeric${text.length > 10 ? ' wide-amount' : ''}`}>
        <span className="unit">¥</span> <span className="amount-text">{text}</span>
      </strong>
    );
  };
  return (
    <section aria-label="收支汇总" className="summary-strip" aria-busy={loading}>
      <div className="summary-balance">
        <div className="summary-caption">
          {title}结余
          <Button
            type="text"
            aria-label={hidden ? '显示收支金额' : '隐藏收支金额'}
            aria-pressed={hidden}
            icon={hidden ? <EyeInvisibleOutlined /> : <EyeOutlined />}
            onClick={() => setHidden(!hidden)}
          />
        </div>
        {amount('balance')}
      </div>
      <div className="summary-detail income">
        <div className="summary-caption">
          <ArrowDownOutlined />
          {title}收入
        </div>
        {amount('income')}
      </div>
      <div className="summary-detail expense">
        <div className="summary-caption">
          <ArrowUpOutlined />
          {title}支出
        </div>
        {amount('expense')}
      </div>
    </section>
  );
}

const accountIcons = {
  CASH: <WalletOutlined />,
  BANK_CARD: <BankOutlined />,
  CREDIT_CARD: <CreditCardOutlined />,
  E_WALLET: <MobileOutlined />,
};
export function BalancesCard({
  accounts,
  loading,
  retry,
}: Status & { accounts: AccountBalance[] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Panel
      title="当前账户余额"
      loading={loading}
      retry={retry}
      action={
        <Link to="/accounts">
          管理 <RightOutlined />
        </Link>
      }
    >
      {accounts.length === 0 ? (
        <Placeholder text="暂无账户" />
      ) : (
        <>
          <ul className="balance-rows">
            {(expanded ? accounts : accounts.slice(0, 4)).map((a) => {
              const negative = Number(a.currentBalance) < 0;
              return (
                <li key={a.id}>
                  <span className={`account-icon ${a.type}`}>{accountIcons[a.type]}</span>
                  <span className="account-name">
                    {a.name}
                    <small>
                      {ACCOUNT_TYPE_LABEL[a.type]}
                      {!a.enabled && ' · 已停用'}
                    </small>
                  </span>
                  <span className={`account-value numeric${negative ? ' expense' : ''}`}>
                    {yuan(a.currentBalance)}
                    {negative && (
                      <small>
                        <WarningOutlined /> 已透支
                      </small>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {accounts.length > 4 && (
            <Button
              type="text"
              block
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? (
                <>
                  收起 <UpOutlined />
                </>
              ) : (
                <>
                  全部 {accounts.length} 个账户 <DownOutlined />
                </>
              )}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}

/** Canvas does not resolve CSS variables. Palette is paired with tokens.css. */
function usePalette() {
  const dark = useThemeStore((s) => s.theme === 'dark');
  return useMemo(
    () => ({
      text: dark ? '#bacee0' : '#526477',
      line: dark ? '#324058' : '#e5eaf2',
      surface: dark ? '#17212b' : '#ffffff',
      income: dark ? '#3bd9ac' : '#138165',
      expense: dark ? '#ff8295' : '#c75253',
      categories: dark
        ? [
            '#7c9eff',
            '#43c7c6',
            '#edb55f',
            '#8cacca',
            '#eb8396',
            '#6cb4f4',
            '#8ccca5',
            '#efd899',
            '#cab2f8',
          ]
        : [
            '#377fb9',
            '#24aaa8',
            '#eaa845',
            '#8f7859',
            '#e67588',
            '#579cdf',
            '#65b485',
            '#caa349',
            '#58797f',
          ],
    }),
    [dark],
  );
}
function moneyTip(value: unknown) {
  return Number.isFinite(Number(value)) ? yuan(Number(value).toFixed(2)) : String(value ?? '');
}
function ticks(n: number) {
  return n >= 1e8
    ? `${+(n / 1e8).toFixed(2)}亿`
    : n >= 1e4
      ? `${+(n / 1e4).toFixed(2)}万`
      : String(n);
}
function Plot({ option, height, label }: { option: EChartsOption; height: number; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef<echarts.ECharts>();
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const chart = echarts.init(element);
    instance.current = chart;
    // The parent can change width without a window resize, e.g. on rail collapse.
    void document.fonts.ready.then(() => {
      if (!chart.isDisposed()) chart.resize();
    });
    const observer = new ResizeObserver(() => {
      if (element.clientWidth && element.clientHeight && !chart.isDisposed()) chart.resize();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      chart.dispose();
      instance.current = undefined;
    };
  }, []);
  useLayoutEffect(() => {
    instance.current?.setOption(
      {
        ...option,
        textStyle: { fontFamily: "'Noto Sans SC', 'Source Han Sans SC', sans-serif" },
        animation: false,
      },
      { notMerge: true },
    );
  }, [option]);
  return (
    <div ref={host} className="lf-chart" role="figure" aria-label={label} style={{ height }} />
  );
}

export function TrendCard({ title, data, emptyText, ...status }: ChartProps<TrendPoint>) {
  const palette = usePalette();
  const phone = usePhone();
  const option = useMemo<EChartsOption>(
    () => ({
      color: [palette.income, palette.expense],
      tooltip: {
        confine: true,
        trigger: 'axis',
        backgroundColor: palette.surface,
        borderColor: palette.line,
        textStyle: { color: palette.text },
        valueFormatter: moneyTip,
      },
      legend: {
        data: ['收入', '支出'],
        top: 0,
        right: 0,
        itemWidth: 14,
        itemHeight: 8,
        icon: 'roundRect',
        itemGap: 20,
        textStyle: { color: palette.text },
      },
      grid: { left: 2, right: 19, top: 44, bottom: 5, containLabel: true },
      xAxis: {
        type: 'category',
        data: data.map((p) => p.date.slice(5)),
        boundaryGap: false,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { hideOverlap: true, margin: 13, color: palette.text },
      },
      yAxis: {
        type: 'value',
        splitNumber: 4,
        axisLabel: { formatter: ticks, color: palette.text },
        splitLine: { lineStyle: { type: 'dashed', color: palette.line } },
      },
      series: (['income', 'expense'] as const).map((key) => ({
        name: key === 'income' ? '收入' : '支出',
        type: 'line' as const,
        smooth: 0.2,
        showSymbol: data.length < 8,
        symbolSize: 7,
        lineStyle: { width: 2.4 },
        areaStyle: { opacity: 0.055 },
        data: data.map((p) => Number(p[key])),
      })),
    }),
    [data, palette],
  );
  return (
    <Panel title={title} {...status}>
      {data.length && data.some((p) => Number(p.income) || Number(p.expense)) ? (
        <Plot label={title} option={option} height={phone ? 206 : 236} />
      ) : (
        <Placeholder text={emptyText} />
      )}
    </Panel>
  );
}

export function CategoryPieCard({
  title,
  data,
  emptyText,
  ...status
}: ChartProps<CategoryBreakdownItem>) {
  const palette = usePalette();
  const phone = usePhone();
  const option = useMemo<EChartsOption>(
    () => ({
      color: palette.categories,
      tooltip: {
        confine: true,
        trigger: 'item',
        backgroundColor: palette.surface,
        borderColor: palette.line,
        textStyle: { color: palette.text },
        formatter: '{b}: ¥{c}（{d}%）',
      },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 0,
        top: 'center',
        height: '85%',
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        itemGap: 14,
        pageIconSize: 14,
        formatter(name: string) {
          const matches = data.filter((item) => (item.name || '未分类') === name);
          return matches.length === 1 ? `${name}  ${matches[0].percentage.toFixed(1)}%` : name;
        },
        pageTextStyle: { color: palette.text },
        textStyle: { color: palette.text, width: phone ? 104 : 125, overflow: 'truncate' },
      },
      series: [
        {
          type: 'pie',
          radius: ['51%', '72%'],
          center: ['30%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 4, borderColor: palette.surface, borderWidth: 2 },
          label: { show: false },
          data: data.map((item) => ({ name: item.name || '未分类', value: Number(item.amount) })),
        },
      ],
      media: [
        {
          query: { maxWidth: 322 },
          option: {
            series: [{ radius: ['43%', '61%'], center: ['28%', '50%'] }],
            legend: { textStyle: { width: 90 } },
          },
        },
      ],
    }),
    [palette, data, phone],
  );
  return (
    <Panel title={title} {...status}>
      {data.length ? (
        <Plot label={title} option={option} height={phone ? 204 : 236} />
      ) : (
        <Placeholder text={emptyText} />
      )}
    </Panel>
  );
}

export function TopCategoriesCard({ title, data, emptyText, ...status }: ChartProps<CategoryStat>) {
  const palette = usePalette();
  const option = useMemo<EChartsOption>(() => {
    const rows = [...data].reverse();
    return {
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: palette.surface,
        borderColor: palette.line,
        textStyle: { color: palette.text },
        valueFormatter: moneyTip,
      },
      grid: {
        left: 2,
        right: Math.min(135, 15 + Math.max(8, ...rows.map((r) => yuan(r.amount).length)) * 7),
        top: 4,
        bottom: 0,
        containLabel: true,
      },
      xAxis: { type: 'value', show: false },
      yAxis: {
        type: 'category',
        data: rows.map((r) => r.name || '未分类'),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: palette.text, width: 62, overflow: 'truncate', interval: 0 },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r) => Number(r.amount)),
          barMaxWidth: 12,
          itemStyle: { color: palette.expense, borderRadius: 4 },
          label: {
            show: true,
            position: 'right',
            distance: 7,
            color: palette.text,
            formatter: (p) => moneyTip(p.value),
          },
        },
      ],
    };
  }, [data, palette]);
  return (
    <Panel title={title} {...status}>
      {data.length ? (
        <Plot label={title} option={option} height={218} />
      ) : (
        <Placeholder text={emptyText} />
      )}
    </Panel>
  );
}

export function BudgetCard({ month }: { month?: string }) {
  const status = useQuery({
    queryKey: ['budget-status', month],
    queryFn: () => budgetApi.status(month),
    enabled: Boolean(month),
  });
  const [expanded, setExpanded] = useState(false);
  const items = status.data ?? [];
  return (
    <Panel
      title={month ? `${month.slice(0, 4)} 年 ${Number(month.slice(-2))} 月预算` : '月度预算'}
      loading={status.isLoading}
      retry={status.isError ? () => void status.refetch() : undefined}
      action={
        <Link to={month ? `/budgets?month=${month}` : '/budgets'}>
          管理 <RightOutlined />
        </Link>
      }
    >
      {!month ? (
        <Placeholder text="预算按自然月统计，请到预算管理查看各月进度" />
      ) : items.length === 0 ? (
        <Placeholder text="该月还没有设置预算" />
      ) : (
        <>
          <div className="budget-rows">
            {(expanded ? items : items.slice(0, 3)).map((item) => {
              const pct = item.percentage;
              const level = pct >= 100 ? 'expense' : pct >= 80 ? 'warning' : 'income';
              return (
                <div key={item.categoryId}>
                  <div className="budget-head">
                    <strong>{item.categoryName}</strong>
                    <span className={level}>
                      {pct >= 100 ? '超支 ' : pct >= 80 ? '接近上限 ' : ''}
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <Progress
                    percent={Math.min(100, pct)}
                    showInfo={false}
                    strokeColor={`var(--color-finance-${level})`}
                    size="small"
                  />
                  <small className="numeric">
                    {yuan(item.spent)} / {formatMoney(item.amount)}
                  </small>
                </div>
              );
            })}
          </div>
          {items.length > 3 && (
            <Button
              type="text"
              block
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? '收起' : `全部 ${items.length} 项预算`}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
