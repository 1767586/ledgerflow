import { useMemo, useState } from 'react';
import { Button, Card, Col, DatePicker, Row, Select, Space, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import dayjs, { type Dayjs } from 'dayjs';
import { reportApi } from '../../api/reports';
import {
  BalancesCard,
  BudgetPlaceholderCard,
  CategoryPieCard,
  SummaryStatCard,
  TopCategoriesCard,
  TrendCard,
} from '../../components/ReportCards';
import { TIME_PRESET_LABEL, TIME_PRESET_OPTIONS } from '../../constants/ledger';
import type { TimePreset } from '../../constants/ledger';
import { presetToRange } from '../../utils/dateRange';

const { Title, Text } = Typography;

/** 报表页可选预设（无"全部"——报表接口区间必须明确，自定义与默认本月为主） */
const REPORT_PRESETS: TimePreset[] = ['today', '7d', '30d', 'month', 'custom'];

/**
 * 统计报表页（P08，阶段 4）。
 *
 * 与仪表盘共用 6 图块，但支持自定义时间区间（REQUIREMENTS §11.1）：
 * 顶部预设（今天 / 近 7 天 / 近 30 天 / 本月）+ 自定义 RangePicker；
 * 切换即刷新 summary / trend / breakdown / top-categories。账户余额为点值数据不随区间。
 */
export function ReportsPage() {
  const now = useMemo(() => dayjs(), []);
  const [preset, setPreset] = useState<TimePreset>('month');
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs] | null>(null);

  const handlePresetChange = (next: TimePreset) => {
    setPreset(next);
    // 进入"自定义"但尚未选过区间时，先以本月兜底，避免请求落在空区间
    if (next === 'custom' && !customRange) {
      setCustomRange([now.startOf('month'), now]);
    }
  };

  const reset = () => {
    setPreset('month');
    setCustomRange(null);
  };

  const range = useMemo(() => {
    if (preset === 'custom') {
      return customRange
        ? {
            from: customRange[0].format('YYYY-MM-DD'),
            to: customRange[1].format('YYYY-MM-DD'),
          }
        : presetToRange('month');
    }
    return presetToRange(preset);
  }, [preset, customRange]);

  const periodLabel =
    preset === 'custom'
      ? range.from
        ? `${range.from} ~ ${range.to}`
        : '自定义'
      : TIME_PRESET_LABEL[preset];

  const summaryQ = useQuery({
    queryKey: ['report', 'summary', range],
    queryFn: () => reportApi.summary(range),
  });
  const balancesQ = useQuery({
    queryKey: ['report', 'account-balances'],
    queryFn: () => reportApi.accountBalances(),
  });
  const trendQ = useQuery({
    queryKey: ['report', 'trend', range],
    queryFn: () => reportApi.trend(range),
  });
  const breakdownQ = useQuery({
    queryKey: ['report', 'category-breakdown', range],
    queryFn: () => reportApi.categoryBreakdown(range),
  });
  const topQ = useQuery({
    queryKey: ['report', 'top-categories', range],
    queryFn: () => reportApi.topCategories({ ...range, type: 'EXPENSE', limit: 5 }),
  });

  const accounts = useMemo(() => balancesQ.data ?? [], [balancesQ.data]);
  const trend = useMemo(() => trendQ.data ?? [], [trendQ.data]);
  const breakdown = useMemo(() => breakdownQ.data ?? [], [breakdownQ.data]);
  const top = useMemo(() => topQ.data ?? [], [topQ.data]);

  const periodText = (label: string) => `${label}（${periodLabel}）`;

  return (
    <div className="dashboard">
      <div className="dashboard__header">
        <Title level={4} style={{ margin: 0 }}>
          统计报表
        </Title>
        <Text type="secondary">自定义时间区间收支分析 · 仅统计有效账目（不含已删除）</Text>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap size={[8, 8]}>
          <span style={{ fontWeight: 600 }}>时间区间</span>
          <Select
            style={{ width: 130 }}
            value={preset}
            onChange={handlePresetChange}
            options={TIME_PRESET_OPTIONS.filter((o) =>
              REPORT_PRESETS.includes(o.value as TimePreset),
            )}
          />
          {preset === 'custom' && (
            <DatePicker.RangePicker
              value={customRange}
              allowClear={false}
              disabledDate={(d) => d.isAfter(now, 'day')}
              onChange={(range) => setCustomRange(range as [Dayjs, Dayjs] | null)}
            />
          )}
          <Button icon={<ReloadOutlined />} onClick={reset}>
            重置为本月
          </Button>
          {preset === 'custom' && range.from && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              当前区间：{range.from} ~ {range.to}
            </Text>
          )}
        </Space>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={16}>
          <SummaryStatCard
            title={periodText('收支汇总')}
            data={summaryQ.data}
            loading={summaryQ.isLoading}
          />
        </Col>
        <Col xs={24} md={8}>
          <BalancesCard accounts={accounts} loading={balancesQ.isLoading} />
        </Col>

        <Col xs={24} md={16}>
          <TrendCard
            title={periodText('收支趋势')}
            data={trend}
            loading={trendQ.isLoading}
            emptyText="该区间暂无收支"
          />
        </Col>
        <Col xs={24} md={8}>
          <CategoryPieCard
            title={periodText('支出分类占比')}
            data={breakdown}
            loading={breakdownQ.isLoading}
            emptyText="该区间暂无支出"
          />
        </Col>

        <Col xs={24} md={16}>
          <TopCategoriesCard
            title={periodText('支出 Top 5')}
            data={top}
            loading={topQ.isLoading}
            emptyText="该区间暂无支出"
          />
        </Col>
        <Col xs={24} md={8}>
          <BudgetPlaceholderCard title={periodText('预算进度')} />
        </Col>
      </Row>
    </div>
  );
}
