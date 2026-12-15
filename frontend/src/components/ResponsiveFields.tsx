import { useState } from 'react';
import { Alert, Button, DatePicker, Modal } from 'antd';
import { CalendarOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { usePhone } from '../hooks/useNarrow';

type Period = [Dayjs, Dayjs];

/** On phones the two-panel calendar won't fit. Draft both dates before applying the range. */
export function RangeField({
  value,
  onChange,
  allowClear = false,
}: {
  value: Period | null;
  onChange: (next: Period | null) => void;
  allowClear?: boolean;
}) {
  const phone = usePhone();
  const [draft, setDraft] = useState<[string, string] | null>(null);
  const today = dayjs().format('YYYY-MM-DD');
  const [from, to] = draft ?? ['', ''];
  const invalid = !from || !to || from > to || to > today;
  if (!phone)
    return (
      <DatePicker.RangePicker
        value={value}
        allowClear={allowClear}
        disabledDate={(d) => d.isAfter(dayjs(), 'day')}
        onChange={(dates) => onChange(dates?.[0] && dates[1] ? [dates[0], dates[1]] : null)}
      />
    );
  return (
    <>
      <Button
        className="lf-range"
        icon={<CalendarOutlined />}
        onClick={() =>
          setDraft([
            value?.[0].format('YYYY-MM-DD') ?? dayjs().startOf('month').format('YYYY-MM-DD'),
            value?.[1].format('YYYY-MM-DD') ?? today,
          ])
        }
      >
        {value
          ? `${value[0].format('YYYY-MM-DD')} 至 ${value[1].format('YYYY-MM-DD')}`
          : '选择日期范围'}
      </Button>
      <Modal
        title="日期范围"
        open={Boolean(draft)}
        onCancel={() => setDraft(null)}
        okText="确定"
        cancelText="取消"
        okButtonProps={{ disabled: invalid }}
        onOk={() => {
          if (invalid) return;
          onChange([dayjs(from), dayjs(to)]);
          setDraft(null);
        }}
      >
        <div className="lf-dates">
          <label>
            开始日期
            <input
              type="date"
              value={from}
              max={today}
              onChange={(e) => setDraft([e.target.value, to])}
            />
          </label>
          <label>
            结束日期
            <input
              type="date"
              value={to}
              min={from || undefined}
              max={today}
              onChange={(e) => setDraft([from, e.target.value])}
            />
          </label>
          {invalid && (
            <span role="alert">
              请选择完整日期，开始日期不能晚于结束日期，结束日期不能晚于今天。
            </span>
          )}
          {allowClear && (
            <Button
              onClick={() => {
                onChange(null);
                setDraft(null);
              }}
            >
              清除范围，导出全部
            </Button>
          )}
        </div>
      </Modal>
    </>
  );
}

export function LoadError({ retry, label = '数据' }: { retry: () => void; label?: string }) {
  return (
    <Alert
      type="error"
      showIcon
      message={`${label}加载失败`}
      action={<Button onClick={retry}>重试</Button>}
    />
  );
}
