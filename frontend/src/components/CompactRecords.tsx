import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';
import { DownOutlined } from '@ant-design/icons';
import { Empty, Skeleton } from 'antd';
import { useReduceMotion } from '../hooks/useNarrow';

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

// Only one copy of the text exists. Keep native disclosure semantics and keyboard operation.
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
  const anim = useRef<Animation | null>(null);
  const contentAnim = useRef<Animation | null>(null);
  const reduce = useReduceMotion();
  useEffect(
    () => () => {
      anim.current?.cancel();
    },
    [],
  );
  const toggle = (event: MouseEvent<HTMLElement>) => {
    const summary = event.currentTarget;
    const row = summary.parentElement as HTMLDetailsElement;
    const body = summary.nextElementSibling as HTMLElement;
    if (reduce || !row.animate) return;
    event.preventDefault();
    if (anim.current) {
      anim.current.reverse();
      contentAnim.current?.reverse();
      return;
    }
    const opening = !row.open;
    const top = summary.getBoundingClientRect().height;
    row.open = true;
    const full = row.getBoundingClientRect().height;
    const motion = row.animate(
      [
        { height: `${top}px`, clipPath: `inset(0 0 0 0 round 16px)` },
        { height: `${full}px`, clipPath: 'inset(0 0 0 0 round 0px)' },
      ],
      {
        duration: 205,
        easing: 'cubic-bezier(.2,.7,.2,1)',
        direction: opening ? 'normal' : 'reverse',
      },
    );
    const fade = body.animate(
      [
        { opacity: 0, clipPath: 'inset(0 0 100% 0 round 16px)' },
        { opacity: 0, offset: 0.44 },
        { opacity: 1, clipPath: 'inset(0 0 0% 0 round 0px)' },
      ],
      { duration: 205, direction: opening ? 'normal' : 'reverse' },
    );
    anim.current = motion;
    contentAnim.current = fade;
    motion.onfinish = () => {
      if (anim.current !== motion) return;
      row.open = motion.playbackRate > 0 ? opening : !opening;
      fade.cancel();
      anim.current = null;
      contentAnim.current = null;
    };
    motion.oncancel = () => fade.cancel();
  };
  return (
    <details className={`lf-record${lead ? ' has-lead' : ''}${nested ? ' nested' : ''}`}>
      <summary onClick={toggle}>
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
