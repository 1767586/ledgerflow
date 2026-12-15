import { useState } from 'react';
import { Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { ReportGrid } from '../../components/ReportGrid';
import { RangeField } from '../../components/ResponsiveFields';
import { TIME_PRESET_LABEL } from '../../constants/ledger';
import { presetToRange } from '../../utils/dateRange';

const presets = ['today', '7d', '30d', 'month', 'custom'] as const;
type Preset = (typeof presets)[number];

export function ReportsPage() {
  const [preset, setPreset] = useState<Preset>('month');
  const [custom, setCustom] = useState<[Dayjs, Dayjs]>(() => [dayjs().startOf('month'), dayjs()]);
  const range =
    preset === 'custom'
      ? { from: custom[0].format('YYYY-MM-DD'), to: custom[1].format('YYYY-MM-DD') }
      : presetToRange(preset);
  return (
    <div className="dashboard reports-page">
      <div className="page-heading">
        <h1>统计报表</h1>
        <Button
          type="text"
          icon={<ReloadOutlined />}
          onClick={() => {
            setPreset('month');
            setCustom([dayjs().startOf('month'), dayjs()]);
          }}
        >
          重置为本月
        </Button>
      </div>
      <div className="report-filter">
        <div className="preset-group" role="group" aria-label="时间区间">
          {presets.map((p) => (
            <button type="button" key={p} aria-pressed={preset === p} onClick={() => setPreset(p)}>
              {TIME_PRESET_LABEL[p]}
            </button>
          ))}
        </div>
        {preset === 'custom' ? (
          <RangeField value={custom} onChange={(v) => v && setCustom(v)} />
        ) : (
          <span className="range-caption">
            {range.from} 至 {range.to}
          </span>
        )}
      </div>
      <ReportGrid
        label={preset === 'custom' ? '区间' : TIME_PRESET_LABEL[preset]}
        month={preset === 'month' ? dayjs().format('YYYY-MM') : undefined}
        range={range}
      />
      <p className="lf-footnote">仅统计所选区间内的有效账目。账户余额为当前值。</p>
    </div>
  );
}
