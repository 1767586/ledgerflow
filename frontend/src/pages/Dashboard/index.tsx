import { useMemo, useState } from 'react';
import { Button, Card, Col, DatePicker, Row, Space, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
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

const { Title, Text } = Typography;

/**
 * 仪表盘首页（阶段 4 补成"6 图"，REQUIREMENTS §4.1.3 / README 阶段 4）。
 *
 *   1. 收支汇总卡（随选中月份）
 *   2. 账户余额卡（点值数据，不随月份）
 *   3. 近 30 天收支趋势折线（至今日，不随月份）
 *   4. 支出分类占比饼图（随选中月份）
 *   5. 支出 Top 5 柱状图（随选中月份）
 *   6. 预算进度空状态卡（预算业务阶段 5 填充）
 *
 * 顶部月份选择器驱动 1 / 4 / 5 三块（跨月自动更新）。
 * 无可用账户时顶部展示"创建你的第一个账户"引导卡。
 */
export function DashboardPage() {
  const navigate = useNavigate();
  const now = useMemo(() => dayjs(), []);
  const [month, setMonth] = useState<Dayjs>(() => now.startOf('month'));
  const isCurrentMonth = month.isSame(now, 'month');
  const rangeLabel = isCurrentMonth ? '本月' : `${month.format('YYYY-MM')}`;

  const range = useMemo(
    () => ({
      from: month.startOf('month').format('YYYY-MM-DD'),
      to: month.endOf('month').format('YYYY-MM-DD'),
    }),
    [month],
  );

  const summaryQ = useQuery({
    queryKey: ['report', 'summary', range],
    queryFn: () => reportApi.summary(range),
  });
  const balancesQ = useQuery({
    queryKey: ['report', 'account-balances'],
    queryFn: () => reportApi.accountBalances(),
  });
  // 趋势固定近 30 天（§12.3 仪表盘默认），不随月份切换
  const trendQ = useQuery({ queryKey: ['report', 'trend'], queryFn: () => reportApi.trend() });
  const breakdownQ = useQuery({
    queryKey: ['report', 'category-breakdown', range],
    queryFn: () => reportApi.categoryBreakdown(range),
  });
  const topQ = useQuery({
    queryKey: ['report', 'top-categories', range],
    queryFn: () => reportApi.topCategories({ ...range, type: 'EXPENSE', limit: 5 }),
  });

  const accounts = useMemo(() => balancesQ.data ?? [], [balancesQ.data]);
  const noAccount = balancesQ.isSuccess && accounts.length === 0;
  const trend = useMemo(() => trendQ.data ?? [], [trendQ.data]);
  const breakdown = useMemo(() => breakdownQ.data ?? [], [breakdownQ.data]);
  const top = useMemo(() => topQ.data ?? [], [topQ.data]);
  const emptyForMonth = isCurrentMonth ? '本月暂无支出' : '该月暂无支出';

  return (
    <div className="dashboard">
      <div className="dashboard__header dashboard__header--row">
        <div>
          <Title level={4} style={{ margin: 0 }}>
            仪表盘
          </Title>
          <Text type="secondary">收支概览 · 仅统计有效账目（不含已删除）</Text>
        </div>
        <Space size={8}>
          {!isCurrentMonth && (
            <Button size="small" onClick={() => setMonth(now.startOf('month'))}>
              回本月
            </Button>
          )}
          <DatePicker
            picker="month"
            value={month}
            allowClear={false}
            disabledDate={(d) => d.isAfter(now, 'month')}
            onChange={(d) => d && setMonth(d.startOf('month'))}
            style={{ width: 130 }}
          />
        </Space>
      </div>

      {noAccount && (
        <Card
          className="dashboard-guide"
          style={{ marginBottom: 16, background: 'var(--color-surface-container)' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <Text strong style={{ fontSize: 16 }}>
                你还没有可用账户
              </Text>
              <div>
                <Text type="secondary">
                  先建一个账户（现金 / 银行卡…），即可开始记账并查看图表。
                </Text>
              </div>
            </div>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/transactions/new')}
            >
              去记第一笔
            </Button>
          </div>
        </Card>
      )}

      <Row gutter={[16, 16]}>
        {/* 1 + 2 */}
        <Col xs={24} md={16}>
          <SummaryStatCard
            title={`${rangeLabel}收支汇总`}
            data={summaryQ.data}
            loading={summaryQ.isLoading}
          />
        </Col>
        <Col xs={24} md={8}>
          <BalancesCard accounts={accounts} loading={balancesQ.isLoading} />
        </Col>

        {/* 3 + 4 */}
        <Col xs={24} md={16}>
          <TrendCard
            title="近 30 天收支趋势"
            data={trend}
            loading={trendQ.isLoading}
            emptyText="近 30 天暂无收支"
          />
        </Col>
        <Col xs={24} md={8}>
          <CategoryPieCard
            title={`${rangeLabel}支出分类占比`}
            data={breakdown}
            loading={breakdownQ.isLoading}
            emptyText={emptyForMonth}
          />
        </Col>

        {/* 5 + 6 */}
        <Col xs={24} md={16}>
          <TopCategoriesCard
            title={`${rangeLabel}支出 Top 5`}
            data={top}
            loading={topQ.isLoading}
            emptyText={emptyForMonth}
          />
        </Col>
        <Col xs={24} md={8}>
          <BudgetPlaceholderCard title={`${rangeLabel}预算进度`} />
        </Col>
      </Row>
    </div>
  );
}
