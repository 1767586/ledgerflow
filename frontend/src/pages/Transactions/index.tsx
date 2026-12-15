import { CompactRecords, RecordItem } from '../../components/CompactRecords';
import { RangeField, LoadError } from '../../components/ResponsiveFields';
import { useCompactList } from '../../hooks/useNarrow';
import { getBusinessMessage } from '../../api/client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  App as AntApp,
  Pagination,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  EditOutlined,
  FilterOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { accountApi } from '../../api/accounts';
import { categoryApi } from '../../api/categories';
import { tagApi } from '../../api/tags';
import { transactionApi } from '../../api/transactions';
import type { TransactionItem } from '../../api/types';
import { formatMoney } from '../../utils/format';
import { presetToRange } from '../../utils/dateRange';
import {
  CATEGORY_TYPE_LABEL,
  SORT_OPTIONS,
  TIME_PRESET_OPTIONS,
  TIME_PRESET_LABEL,
} from '../../constants/ledger';
import type { TimePreset } from '../../constants/ledger';
import { loadTxState, saveTxState, DEFAULT_TX_STATE } from './list-state';
import type { TxListState } from './list-state';

const { Text } = Typography;

export function TransactionsListPage() {
  const navigate = useNavigate();
  const compact = useCompactList();
  const { message } = AntApp.useApp();
  const [expanded, setExpanded] = useState(false);
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<TxListState>(() => loadTxState());
  // 关键字输入草稿：回车/点搜索才真正筛选，避免每敲一个字符都重置分页
  const [keywordDraft, setKeywordDraft] = useState(filters.keyword ?? '');

  /** 更新筛选并重置到第一页、持久化到 sessionStorage */
  const applyFilters = useCallback((patch: Partial<TxListState>) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch, page: 1 };
      saveTxState(next);
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    setKeywordDraft('');
    setFilters(DEFAULT_TX_STATE);
    saveTxState(DEFAULT_TX_STATE);
  }, []);

  // 其它筛选变化时同步关键字回显
  useEffect(() => {
    setKeywordDraft(filters.keyword ?? '');
  }, [filters.keyword]);

  /** 时间预设：切到"自定义"且尚无区间时，用本月兜底，避免列表落在空区间 */
  const handlePresetChange = useCallback(
    (preset: TimePreset) => {
      if (preset === 'custom' && (!filters.from || !filters.to)) {
        const today = dayjs();
        applyFilters({
          preset,
          from: today.startOf('month').format('YYYY-MM-DD'),
          to: today.format('YYYY-MM-DD'),
        });
        return;
      }
      applyFilters({ preset });
    },
    [applyFilters, filters.from, filters.to],
  );

  const setPage = useCallback((page: number, pageSize: number) => {
    setFilters((prev) => {
      const next = { ...prev, page, pageSize };
      saveTxState(next);
      return next;
    });
  }, []);

  // ---- 字典数据 ----
  const accountsQ = useQuery({ queryKey: ['accounts'], queryFn: () => accountApi.list() });
  const categoriesQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list(),
  });
  const tagsQ = useQuery({ queryKey: ['tags'], queryFn: () => tagApi.list() });
  const accounts = useMemo(() => accountsQ.data ?? [], [accountsQ.data]);
  const allCategories = useMemo(() => categoriesQ.data ?? [], [categoriesQ.data]);
  const allTags = useMemo(() => tagsQ.data ?? [], [tagsQ.data]);
  // 分类下拉与当前"类型"筛选联动
  const categories = useMemo(
    () => (filters.type ? allCategories.filter((c) => c.type === filters.type) : allCategories),
    [allCategories, filters.type],
  );

  // ---- 列表查询 ----
  const range = useMemo<{ from?: string; to?: string }>(() => {
    if (filters.preset === 'custom') return { from: filters.from, to: filters.to };
    return presetToRange(filters.preset);
  }, [filters]);

  const params = useMemo(() => {
    return {
      page: filters.page,
      pageSize: filters.pageSize,
      sort: filters.sort,
      ...range,
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.tagIds && filters.tagIds.length > 0 ? { tagIds: filters.tagIds } : {}),
      ...(filters.keyword ? { keyword: filters.keyword } : {}),
      ...(filters.minAmount != null ? { minAmount: filters.minAmount } : {}),
      ...(filters.maxAmount != null ? { maxAmount: filters.maxAmount } : {}),
    };
  }, [filters, range]);

  const listQ = useQuery({
    queryKey: ['transactions', params],
    queryFn: () => transactionApi.list(params),
  });

  const { items, pagination } = listQ.data ?? { items: [], pagination: null };

  /** 增/改/删都会影响余额，联动刷新账目列表、报表与账户字典 */
  const invalidateAfterChange = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['transactions'] });
    await queryClient.invalidateQueries({ queryKey: ['report'] });
    await queryClient.invalidateQueries({ queryKey: ['accounts'] });
    await queryClient.invalidateQueries({ queryKey: ['budget-status'] });
  }, [queryClient]);

  const handleRemove = useCallback(
    async (id: number) => {
      try {
        await transactionApi.remove(id);
        if (items.length === 1 && filters.page > 1) setPage(filters.page - 1, filters.pageSize);
        await invalidateAfterChange();
        message.success('账目已删除');
      } catch (error) {
        message.error(getBusinessMessage(error, '删除失败，请重试'));
      }
    },
    [filters.page, filters.pageSize, items.length, setPage, invalidateAfterChange, message],
  );

  const actions = useCallback(
    (row: TransactionItem) => (
      <Space size="small">
        <Button
          type="link"
          size="small"
          icon={<EditOutlined />}
          onClick={() => navigate(`/transactions/${row.id}/edit`)}
        >
          编辑
        </Button>
        <Popconfirm
          title="删除这笔账目？"
          description="删除后会更新账户余额，报表将不再统计这笔账目。"
          okText="删除"
          cancelText="取消"
          onConfirm={() => handleRemove(row.id)}
        >
          <Button type="link" size="small" danger icon={<DeleteOutlined />}>
            删除
          </Button>
        </Popconfirm>
      </Space>
    ),
    [handleRemove, navigate],
  );
  const activeFilters = [
    filters.type,
    filters.accountId,
    filters.categoryId,
    filters.tagIds?.length,
    filters.minAmount,
    filters.maxAmount,
  ].filter((v) => v != null).length;
  const columns = useMemo<ColumnsType<TransactionItem>>(() => {
    return [
      {
        title: '日期',
        dataIndex: 'date',
        width: 118,
        render: (d: string) => <span className="numeric tabular">{d}</span>,
      },
      {
        title: '类型',
        dataIndex: 'type',
        width: 82,
        render: (type: TransactionItem['type']) =>
          type === 'INCOME' ? <Tag color="success">收入</Tag> : <Tag color="error">支出</Tag>,
      },
      { title: '分类', dataIndex: 'categoryName', width: 106, ellipsis: true },
      { title: '账户', dataIndex: 'accountName', width: 106, ellipsis: true },
      {
        title: '金额',
        dataIndex: 'amount',
        width: 126,
        align: 'right',
        render: (amount: string, row) => (
          <span
            className="numeric tabular"
            style={{
              fontWeight: 600,
              color:
                row.type === 'INCOME'
                  ? 'var(--color-finance-income)'
                  : 'var(--color-finance-expense)',
            }}
          >
            {row.type === 'INCOME' ? '+' : '-'}
            {formatMoney(amount)}
          </span>
        ),
      },
      {
        title: '标签',
        dataIndex: 'tags',
        width: 100,
        ellipsis: true,
        render: (tags: TransactionItem['tags']) =>
          tags.length === 0 ? (
            <Text type="secondary">—</Text>
          ) : (
            tags.map((t) => (
              <Tag key={t.id} style={{ marginBottom: 2 }}>
                {t.name}
              </Tag>
            ))
          ),
      },
      { title: '备注', dataIndex: 'note', ellipsis: true, render: (n: string | null) => n || '—' },
      {
        title: '操作',
        key: 'action',
        width: 162,
        render: (_, row) => actions(row),
      },
    ];
  }, [actions]);

  return (
    <div className="tx-list">
      <div className="page-heading">
        <h1>账目明细</h1>
        <Text type="secondary">{pagination && `共 ${pagination.total} 笔`}</Text>
      </div>
      <section className="tx-filters" aria-label="账目筛选">
        <div className="filter-bar">
          <Select
            aria-label="时间区间"
            options={TIME_PRESET_OPTIONS}
            value={filters.preset}
            onChange={handlePresetChange}
          />
          <Select
            aria-label="排序方式"
            options={SORT_OPTIONS}
            value={filters.sort}
            onChange={(sort) => applyFilters({ sort })}
          />
          <form
            className="tx-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters({ keyword: keywordDraft.trim() || undefined });
            }}
          >
            <Input
              aria-label="备注关键字"
              placeholder="搜索备注"
              maxLength={200}
              allowClear
              value={keywordDraft}
              enterKeyHint="search"
              onChange={(e) => setKeywordDraft(e.target.value)}
              onClear={() => applyFilters({ keyword: undefined })}
            />
            <Button aria-label="搜索" htmlType="submit" icon={<SearchOutlined />} />
          </form>
          <Button
            icon={<FilterOutlined />}
            aria-expanded={expanded}
            aria-controls="advanced"
            data-count={activeFilters || undefined}
            aria-label={`${expanded ? '收起筛选' : '筛选'}${activeFilters ? `，${activeFilters} 个条件` : ''}`}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? '收起' : '筛选'}
            {activeFilters ? ` (${activeFilters})` : ''}
          </Button>
          <Button
            className="tx-reset"
            icon={<ReloadOutlined />}
            aria-label="重置筛选"
            onClick={resetFilters}
          >
            <span>重置</span>
          </Button>
        </div>
        {filters.preset === 'custom' && (
          <div className="custom-dates">
            <RangeField
              value={filters.from && filters.to ? [dayjs(filters.from), dayjs(filters.to)] : null}
              onChange={(dates) =>
                dates &&
                applyFilters({
                  from: dates[0].format('YYYY-MM-DD'),
                  to: dates[1].format('YYYY-MM-DD'),
                })
              }
            />
          </div>
        )}
        <div id="advanced" className="filter-more" hidden={!expanded}>
          <Select
            aria-label="收支类型"
            placeholder="类型"
            allowClear
            options={[
              { value: 'INCOME', label: '收入' },
              { value: 'EXPENSE', label: '支出' },
            ]}
            value={filters.type}
            onChange={(type) =>
              applyFilters({
                type,
                categoryId:
                  type && allCategories.find((c) => c.id === filters.categoryId)?.type !== type
                    ? undefined
                    : filters.categoryId,
              })
            }
          />
          <Select
            aria-label="筛选账户"
            placeholder="账户"
            allowClear
            showSearch
            optionFilterProp="label"
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            value={filters.accountId}
            onChange={(accountId) => applyFilters({ accountId })}
          />
          <Select
            aria-label="筛选分类"
            placeholder="分类"
            allowClear
            showSearch
            optionFilterProp="label"
            options={categories.map((c) => ({
              value: c.id,
              label: `${c.name}（${CATEGORY_TYPE_LABEL[c.type]}）`,
            }))}
            value={filters.categoryId}
            onChange={(categoryId) => applyFilters({ categoryId })}
          />
          <Select
            aria-label="筛选标签"
            mode="multiple"
            placeholder="标签"
            allowClear
            showSearch
            optionFilterProp="label"
            maxTagCount="responsive"
            maxCount={10}
            options={allTags.map((t) => ({ value: t.id, label: t.name }))}
            value={filters.tagIds}
            onChange={(tagIds: number[]) =>
              applyFilters({ tagIds: tagIds.length ? tagIds : undefined })
            }
          />
          <InputNumber
            aria-label="最小金额"
            placeholder="最小金额"
            min={0}
            precision={2}
            inputMode="decimal"
            value={filters.minAmount}
            onChange={(v) => applyFilters({ minAmount: v ?? undefined })}
          />
          <InputNumber
            aria-label="最大金额"
            placeholder="最大金额"
            min={0}
            precision={2}
            inputMode="decimal"
            value={filters.maxAmount}
            onChange={(v) => applyFilters({ maxAmount: v ?? undefined })}
          />
        </div>
        {expanded && (accountsQ.isError || tagsQ.isError || categoriesQ.isError) && (
          <LoadError
            label="筛选选项"
            retry={() => {
              void accountsQ.refetch();
              void tagsQ.refetch();
              void categoriesQ.refetch();
            }}
          />
        )}
      </section>
      <Card className="records-panel">
        {listQ.isError ? (
          <LoadError label="账目" retry={listQ.refetch} />
        ) : compact ? (
          <>
            <CompactRecords
              loading={listQ.isLoading}
              empty={!items.length ? '没有符合条件的账目' : undefined}
            >
              {items.map((row) => {
                const income = row.type === 'INCOME';
                const tone = income ? 'income' : 'expense';
                return (
                  <RecordItem
                    key={row.id}
                    lead={
                      <span className={`tx-symbol ${tone}`}>
                        {income ? <ArrowDownOutlined /> : <ArrowUpOutlined />}
                      </span>
                    }
                    name={row.categoryName}
                    meta={`${row.date} · ${row.accountName}`}
                    value={
                      <span className={`numeric ${tone}`}>
                        {income ? '+' : '−'}
                        {formatMoney(row.amount)}
                      </span>
                    }
                    actions={actions(row)}
                  >
                    <div>
                      {income ? '收入' : '支出'} · {row.accountName}
                    </div>
                    <div>
                      标签：
                      {row.tags.length
                        ? row.tags.map((tag) => <Tag key={tag.id}>{tag.name}</Tag>)
                        : '—'}
                    </div>
                    <div>备注：{row.note || '—'}</div>
                  </RecordItem>
                );
              })}
            </CompactRecords>
            {(Boolean(pagination?.total) || filters.page > 1) && (
              <div className="compact-pagination">
                <Select
                  aria-label="每页条数"
                  value={filters.pageSize}
                  options={[10, 20, 50].map((n) => ({ label: `${n} 条/页`, value: n }))}
                  onChange={(size) => setPage(1, size)}
                />
                <Pagination
                  simple={{ readOnly: true }}
                  showSizeChanger={false}
                  total={pagination?.total ?? 0}
                  pageSize={filters.pageSize}
                  current={filters.page}
                  onChange={setPage}
                />
              </div>
            )}
          </>
        ) : (
          <Table<TransactionItem>
            rowKey="id"
            loading={listQ.isLoading}
            columns={columns}
            dataSource={items}
            tableLayout="fixed"
            locale={{ emptyText: '没有符合条件的账目' }}
            pagination={{
              current: pagination?.page ?? filters.page,
              pageSize: pagination?.pageSize ?? filters.pageSize,
              total: pagination?.total ?? 0,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 条`,
              onChange: setPage,
            }}
          />
        )}
      </Card>
      {filters.preset !== 'all' && pagination && range.from && (
        <p className="lf-footnote">
          时间范围：{range.from} 至 {range.to}（{TIME_PRESET_LABEL[filters.preset]}）
        </p>
      )}
    </div>
  );
}
