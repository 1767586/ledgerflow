import { EntryIcon } from './EntryIcon';
import { useQuery } from '@tanstack/react-query';
import { Card, Empty, Tag } from 'antd';
import { EditOutlined, RightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { transactionApi } from '../api/transactions';
import type { DateRange } from '../utils/dateRange';
import { formatMoney } from '../utils/format';
import { LoadError } from './ResponsiveFields';
import { CompactRecords, RecordItem } from './CompactRecords';

// Keep the overview's period separate from the user's filters on the detail page.
export function RecentEntries({ range }: { range: DateRange }) {
  const query = useQuery({
    queryKey: ['transactions', 'overview', range],
    queryFn: () => transactionApi.list({ ...range, page: 1, pageSize: 10, sort: 'date_desc' }),
  });
  const items = query.data?.items.slice(0, 5) ?? [];
  return (
    <Card className="dashboard-card recent-entries">
      <div className="panel-heading">
        <h2>最近账目</h2>
        <Link to="/transactions">
          账目明细 <RightOutlined />
        </Link>
      </div>
      {query.isError ? (
        <LoadError label="最近账目" retry={query.refetch} />
      ) : query.isSuccess && !items.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="这个月还没有账目">
          <Link to="/transactions/new">记一笔</Link>
        </Empty>
      ) : (
        <CompactRecords loading={query.isLoading}>
          {items.map((row) => {
            const incoming = row.type === 'INCOME';
            const tone = incoming ? 'income' : 'expense';
            return (
              <RecordItem
                key={row.id}
                lead={<EntryIcon item={row} />}
                name={<span className="recent-name">{row.note?.trim() || row.categoryName}</span>}
                meta={
                  <span className="recent-meta">
                    {row.date.slice(5)} · {row.note?.trim() ? `${row.categoryName} · ` : ''}
                    {row.accountName}
                  </span>
                }
                value={
                  <span className={`numeric ${tone}`}>
                    {incoming ? '+' : '−'}
                    {formatMoney(row.amount)}
                  </span>
                }
                actions={
                  <Link className="edit-recent" to={`/transactions/${row.id}/edit`}>
                    <EditOutlined /> 编辑账目
                  </Link>
                }
              >
                <div>
                  {row.date} · {incoming ? '收入' : '支出'} · {row.categoryName} · {row.accountName}
                </div>
                {row.note && <div>备注：{row.note}</div>}
                {row.tags.length > 0 && (
                  <div>
                    {row.tags.map((tag) => (
                      <Tag key={tag.id}>{tag.name}</Tag>
                    ))}
                  </div>
                )}
              </RecordItem>
            );
          })}
        </CompactRecords>
      )}
    </Card>
  );
}
