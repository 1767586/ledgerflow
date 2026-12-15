import { useState } from 'react';
import { Button, DatePicker } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { ReportGrid } from '../../components/ReportGrid';

export function DashboardPage() {
  const now = dayjs();
  const [month, setMonth] = useState<Dayjs>(() => now.startOf('month'));
  const current = month.isSame(now, 'month');
  return (
    <div className="dashboard">
      <div className="page-heading overview-heading">
        <h1>收支概览</h1>
        <div className="month-stepper">
          {!current && (
            <Button type="link" onClick={() => setMonth(now.startOf('month'))}>
              回本月
            </Button>
          )}
          <Button
            type="text"
            aria-label="上个月"
            icon={<LeftOutlined />}
            onClick={() => setMonth((m) => m.subtract(1, 'month'))}
          />
          <DatePicker
            picker="month"
            value={month}
            allowClear={false}
            inputReadOnly
            aria-label="选择月份"
            format="YYYY年M月"
            disabledDate={(d) => d.isAfter(now, 'month')}
            onChange={(d) => d && setMonth(d.startOf('month'))}
            suffixIcon={null}
            variant="borderless"
          />
          <Button
            type="text"
            aria-label="下个月"
            icon={<RightOutlined />}
            disabled={current}
            onClick={() => setMonth((m) => m.add(1, 'month'))}
          />
        </div>
      </div>
      <ReportGrid
        dashboard
        label={current ? '本月' : `${month.format('M')}月`}
        month={month.format('YYYY-MM')}
        range={{
          from: month.startOf('month').format('YYYY-MM-DD'),
          to: month.endOf('month').format('YYYY-MM-DD'),
        }}
      />
      <p className="lf-footnote">仅统计有效账目。账户余额和近 30 天的收支趋势不随所选月份变化。</p>
    </div>
  );
}
