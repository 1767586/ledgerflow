import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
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
import { TransactionEditorPage } from './editor';

const { Title, Text } = Typography;

export function TransactionsListPage() {
  const navigate = useNavigate();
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
  }, [queryClient]);

  const handleRemove = useCallback(
    async (id: number) => {
      await transactionApi.remove(id);
      await invalidateAfterChange();
    },
    [invalidateAfterChange],
  );

  const columns = useMemo<ColumnsType<TransactionItem>>(() => {
    return [
      {
        title: '日期',
        dataIndex: 'date',
        width: 110,
        render: (d: string) => <span className="numeric tabular">{d}</span>,
      },
      {
        title: '类型',
        dataIndex: 'type',
        width: 70,
        render: (type: TransactionItem['type']) =>
          type === 'INCOME' ? <Tag color="success">收入</Tag> : <Tag color="error">支出</Tag>,
      },
      { title: '分类', dataIndex: 'categoryName', width: 120, ellipsis: true },
      { title: '账户', dataIndex: 'accountName', width: 120, ellipsis: true },
      {
        title: '金额',
        dataIndex: 'amount',
        width: 140,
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
        width: 160,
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
        width: 130,
        render: (_, row) => (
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
              description="删除后该账户余额将相应变动（软删除，可随时在报表中排除）。"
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
      },
    ];
  }, [handleRemove, navigate]);

  return (
    <div className="tx-list">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
        }}
      >
        <Title level={4} style={{ margin: 0 }}>
          账目明细
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate('/transactions/new')}
        >
          记一笔
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap size={[8, 8]}>
          <Select
            style={{ width: 130 }}
            options={TIME_PRESET_OPTIONS}
            value={filters.preset}
            onChange={handlePresetChange}
          />
          {filters.preset === 'custom' && (
            <DatePicker.RangePicker
              value={filters.from && filters.to ? [dayjs(filters.from), dayjs(filters.to)] : null}
              allowClear={false}
              disabledDate={(d) => d.isAfter(dayjs(), 'day')}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  applyFilters({
                    from: dates[0].format('YYYY-MM-DD'),
                    to: dates[1].format('YYYY-MM-DD'),
                  });
                }
              }}
            />
          )}
          <Select
            style={{ width: 90 }}
            placeholder="类型"
            allowClear
            options={[
              { value: 'INCOME', label: '收入' },
              { value: 'EXPENSE', label: '支出' },
            ]}
            value={filters.type}
            onChange={(type) => applyFilters({ type })}
          />
          <Select
            style={{ width: 150 }}
            placeholder="账户"
            allowClear
            showSearch
            optionFilterProp="label"
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            value={filters.accountId}
            onChange={(accountId) => applyFilters({ accountId })}
          />
          <Select
            style={{ width: 150 }}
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
            mode="multiple"
            style={{ minWidth: 160, maxWidth: 260 }}
            placeholder="标签"
            allowClear
            showSearch
            optionFilterProp="label"
            maxTagCount="responsive"
            options={allTags.map((t) => ({ value: t.id, label: t.name }))}
            value={filters.tagIds}
            onChange={(tagIds: number[]) =>
              applyFilters({ tagIds: tagIds.length ? tagIds : undefined })
            }
          />
          <InputNumber
            style={{ width: 120 }}
            placeholder="最小金额"
            min={0}
            precision={2}
            value={filters.minAmount}
            onChange={(v) => applyFilters({ minAmount: v ?? undefined })}
          />
          <InputNumber
            style={{ width: 120 }}
            placeholder="最大金额"
            min={0}
            precision={2}
            value={filters.maxAmount}
            onChange={(v) => applyFilters({ maxAmount: v ?? undefined })}
          />
          <Input.Search
            style={{ width: 200 }}
            placeholder="备注关键字，回车搜索"
            allowClear
            value={keywordDraft}
            onChange={(e) => setKeywordDraft(e.target.value)}
            onSearch={() => applyFilters({ keyword: keywordDraft.trim() || undefined })}
          />
          <Select
            style={{ width: 140 }}
            options={SORT_OPTIONS}
            value={filters.sort}
            onChange={(sort) => applyFilters({ sort })}
          />
          <Button icon={<ReloadOutlined />} onClick={resetFilters}>
            重置
          </Button>
        </Space>
      </Card>

      <Card>
        <Table<TransactionItem>
          rowKey="id"
          loading={listQ.isLoading}
          columns={columns}
          dataSource={items}
          scroll={{ x: 'max-content' }}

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
      </Card>

      {filters.preset !== 'all' && pagination && range.from && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          时间范围：{range.from} ~ {range.to}（{TIME_PRESET_LABEL[filters.preset]}）
        </Text>
      )}
    </div>
  );
}

export { TransactionEditorPage };
