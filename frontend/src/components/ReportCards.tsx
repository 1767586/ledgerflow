/**
 * 报表共用图块（阶段 4：Dashboard 与 报表页 P08 复用）。
 *
 * 每块返回一张自带标题的 <Card className="dashboard-card">；页面只负责
 * 摆 Row/Col、发起 useQuery 并把 data 传入。避免两页重复构造图表 option。
 *
 * 图表（ECharts）走 canvas，无法解析 CSS 变量：柱/线/饼主色用字面量
 * （与 tokens.css 财务色一致），文字/网格线/提示框按主题传入字面量色。
 */
import { useMemo } from 'react';
import { Card, Col, Empty, Row, Statistic, Tag, Typography } from 'antd';
import { WalletOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import type {
  AccountBalance,
  CategoryBreakdownItem,
  CategoryStat,
  MonthlySummary,
  TrendPoint,
} from '../api/types';
import { formatMoney, yuan } from '../utils/format';
import { ACCOUNT_TYPE_LABEL } from '../constants/ledger';
import { useThemeStore } from '../stores/theme.store';

const { Text } = Typography;

// 图表主色（不随主题，两态通用）
const INCOME_COLOR = '#059669';
const EXPENSE_COLOR = '#E11D48';

/** 各图表共用，仅文字 / 分隔线 / 提示框按亮暗切换 */
function useChartPalette() {
  const dark = useThemeStore((s) => s.theme) === 'dark';
  return {
    dark,
    text: dark ? '#E2E8F0' : '#0B1C30',
    splitLine: dark ? '#334155' : '#E2E8F0',
    axisLine: dark ? '#475569' : '#CBD5E1',
    tooltipBg: dark ? '#1E293B' : '#FFFFFF',
    tooltipBorder: dark ? '#475569' : '#E2E8F0',
    pieBorder: dark ? '#1E293B' : '#FFFFFF',
  };
}

/** ECharts tooltip 金额文本（值可能是 number 或 string） */
function moneyTip(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? yuan(n.toFixed(2)) : String(value ?? '');
}

/** ECharts 仅在图表适配层把金额字符串转 number */
function chartValue(value: string): number {
  return Number(value);
}

/** 空数据占位高度，与图表高一致，避免布局跳动 */
const EMPTY_H = 300;

/* ============================================================
   1. 收支汇总卡（本月/区间 收入 / 支出 / 结余）
   ============================================================ */
export function SummaryStatCard({
  title = '收支汇总',
  data,
  loading,
}: {
  title?: string;
  data?: MonthlySummary | null;
  loading?: boolean;
}) {
  return (
    <Card className="dashboard-card" loading={loading}>
      <div className="dashboard-card__title">{title}</div>
      <Row gutter={[16, 16]}>
        <Col span={8}>
          <Statistic
            title="收入"
            value={data ? Number(data.income) : 0}
            precision={2}
            prefix="¥"
            valueStyle={{ color: 'var(--color-finance-income)' }}
          />
        </Col>
        <Col span={8}>
          <Statistic
            title="支出"
            value={data ? Number(data.expense) : 0}
            precision={2}
            prefix="¥"
            valueStyle={{ color: 'var(--color-finance-expense)' }}
          />
        </Col>
        <Col span={8}>
          <Statistic
            title="结余"
            value={data ? Number(data.balance) : 0}
            precision={2}
            prefix="¥"
            valueStyle={{
              color:
                data && Number(data.balance) < 0
                  ? 'var(--color-finance-negative-balance)'
                  : 'var(--color-finance-income)',
            }}
          />
        </Col>
      </Row>
    </Card>
  );
}

/* ============================================================
   2. 账户余额卡（当前余额，点值数据）
   ============================================================ */
export function BalancesCard({
  title = '账户余额',
  accounts,
  loading,
}: {
  title?: string;
  accounts: AccountBalance[];
  loading?: boolean;
}) {
  return (
    <Card className="dashboard-card" loading={loading}>
      <div className="dashboard-card__title">
        <WalletOutlined style={{ marginRight: 6 }} />
        {title}
      </div>
      {accounts.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无账户" />
      ) : (
        <div className="dashboard-balances">
          {accounts.map((a) => (
            <BalanceCardInner key={a.id} account={a} />
          ))}
        </div>
      )}
    </Card>
  );
}

function BalanceCardInner({ account }: { account: AccountBalance }) {
  const negative = Number(account.currentBalance) < 0;
  return (
    <Card size="small" className="dashboard-balance-card">
      <div className="dashboard-balance-card__head">
        <Text strong>{account.name}</Text>
        <Tag color="default" style={{ marginInlineEnd: 0 }}>
          {ACCOUNT_TYPE_LABEL[account.type]}
        </Tag>
      </div>
      <div
        style={{
          fontSize: 20,
          fontWeight: 600,
          color: negative ? 'var(--color-finance-negative-balance)' : 'var(--color-on-surface)',
        }}
      >
        {formatMoney(account.currentBalance)}
      </div>
    </Card>
  );
}

/* ============================================================
   3. 收支趋势折线（按日）
   ============================================================ */
export function TrendCard({
  title = '收支趋势',
  data,
  loading,
  emptyText = '暂无数据',
  height = 300,
}: {
  title?: string;
  data: TrendPoint[];
  loading?: boolean;
  emptyText?: string;
  height?: number;
}) {
  const palette = useChartPalette();

  const option = useMemo<EChartsOption>(
    () => ({
      textStyle: { color: palette.text },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text },
        valueFormatter: moneyTip,
      },
      legend: { data: ['收入', '支出'], top: 0, textStyle: { color: palette.text } },
      grid: { left: 8, right: 16, top: 32, bottom: 0, containLabel: true },
      xAxis: {
        type: 'category',
        data: data.map((p) => p.date.slice(5)), // YYYY-MM-DD → MM-DD
        boundaryGap: false,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: palette.text },
        splitLine: { lineStyle: { color: palette.splitLine } },
      },
      series: [
        {
          name: '收入',
          type: 'line',
          smooth: true,
          showSymbol: false,
          lineStyle: { color: INCOME_COLOR },
          itemStyle: { color: INCOME_COLOR },
          areaStyle: { opacity: 0.08 },
          data: data.map((p) => chartValue(p.income)),
        },
        {
          name: '支出',
          type: 'line',
          smooth: true,
          showSymbol: false,
          lineStyle: { color: EXPENSE_COLOR },
          itemStyle: { color: EXPENSE_COLOR },
          areaStyle: { opacity: 0.08 },
          data: data.map((p) => chartValue(p.expense)),
        },
      ],
    }),
    [data, palette],
  );

  return (
    <Card className="dashboard-card" loading={loading}>
      <div className="dashboard-card__title">{title}</div>
      {data.length === 0 && !loading ? (
        <Empty
          style={{
            height: EMPTY_H,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          description={emptyText}
        />
      ) : (
        <ReactECharts option={option} style={{ height }} notMerge lazyUpdate />
      )}
    </Card>
  );
}

/* ============================================================
   4. 支出分类占比（环形饼图）
   ============================================================ */
export function CategoryPieCard({
  title = '支出分类占比',
  data,
  loading,
  emptyText = '暂无支出',
  height = 300,
}: {
  title?: string;
  data: CategoryBreakdownItem[];
  loading?: boolean;
  emptyText?: string;
  height?: number;
}) {
  const palette = useChartPalette();

  const option = useMemo<EChartsOption>(
    () => ({
      textStyle: { color: palette.text },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text },
        formatter: '{b}: ¥{c}（{d}%）',
      },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 0,
        top: 'middle',
        textStyle: { color: palette.text },
      },
      series: [
        {
          type: 'pie',
          radius: ['40%', '68%'],
          center: ['35%', '50%'],
          itemStyle: { borderRadius: 4, borderColor: palette.pieBorder, borderWidth: 1 },
          label: { show: false },
          data: data.map((b) => ({ name: b.name || '未分类', value: chartValue(b.amount) })),
        },
      ],
    }),
    [data, palette],
  );

  return (
    <Card className="dashboard-card" loading={loading}>
      <div className="dashboard-card__title">{title}</div>
      {data.length === 0 && !loading ? (
        <Empty
          style={{
            height: EMPTY_H,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          description={emptyText}
        />
      ) : (
        <ReactECharts option={option} style={{ height }} notMerge lazyUpdate />
      )}
    </Card>
  );
}

/* ============================================================
   5. 支出 Top N 柱状（横向，最大在顶部）
   ============================================================ */
export function TopCategoriesCard({
  title = '支出 Top 5',
  data,
  loading,
  emptyText = '暂无支出',
  height = 300,
}: {
  title?: string;
  data: CategoryStat[];
  loading?: boolean;
  emptyText?: string;
  height?: number;
}) {
  const palette = useChartPalette();

  const option = useMemo<EChartsOption>(() => {
    // y 轴自下而上排列，反转让金额最大者显示在最上方
    const rows = [...data].reverse();
    return {
      textStyle: { color: palette.text },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text },
        valueFormatter: moneyTip,
      },
      grid: { left: 8, right: 24, top: 8, bottom: 0, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: { color: palette.text },
        splitLine: { lineStyle: { color: palette.splitLine } },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => r.name || '未分类'),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { color: palette.text },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r) => chartValue(r.amount)),
          barMaxWidth: 28,
          itemStyle: { color: EXPENSE_COLOR, borderRadius: [0, 4, 4, 0] },
          label: {
            show: true,
            position: 'right',
            color: palette.text,
            formatter: (p) => moneyTip(p.value),
          },
        },
      ],
    };
  }, [data, palette]);

  return (
    <Card className="dashboard-card" loading={loading}>
      <div className="dashboard-card__title">{title}</div>
      {data.length === 0 && !loading ? (
        <Empty
          style={{
            height: EMPTY_H,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          description={emptyText}
        />
      ) : (
        <ReactECharts option={option} style={{ height }} notMerge lazyUpdate />
      )}
    </Card>
  );
}

/* ============================================================
   6. 预算进度空状态卡（预算业务在阶段 5 填充）
   ============================================================ */
export function BudgetPlaceholderCard({ title = '预算进度' }: { title?: string }) {
  return (
    <Card className="dashboard-card dashboard-card--placeholder">
      <div className="dashboard-card__title">{title}</div>
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          <Text type="secondary">
            预算与超支提醒将在下一阶段提供
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              本期仅作展示位
            </Text>
          </Text>
        }
      />
    </Card>
  );
}
