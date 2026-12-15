import { type ReactNode } from 'react';
import { DownOutlined } from '@ant-design/icons';
import { Empty, Skeleton } from 'antd';

/** Render the list only instead of mounting a second, visually hidden table. */
export function CompactRecords({
  loading,
  empty,
  children,
}: {
  loading: boolean;
  empty?: string;
  children: ReactNode;
}) {
  if (loading) return <Skeleton active className="records-loading" />;
  if (empty) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty} />;
  return <div className="lf-records">{children}</div>;
}

/** Native disclosure works by tap, Enter and Space. Events for edit/delete live outside summary. */
export function RecordItem({
  lead,
  name,
  meta,
  value,
  actions,
  children,
  nested = false,
}: {
  lead?: ReactNode;
  name: ReactNode;
  meta?: ReactNode;
  value?: ReactNode;
  actions: ReactNode;
  children?: ReactNode;
  nested?: boolean;
}) {
  return (
    <details className={`lf-record${nested ? ' nested' : ''}`}>
      <summary>
        {lead && <span className="record-lead">{lead}</span>}
        <span className="record-main">
          <strong>{name}</strong>
          {meta && <small>{meta}</small>}
        </span>
        {value && <span className="record-value">{value}</span>}
        <DownOutlined className="record-chevron" />
      </summary>
      <div className="record-body">
        {children}
        <div className="record-actions">{actions}</div>
      </div>
    </details>
  );
}
