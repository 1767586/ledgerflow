import { useSearchParams } from 'react-router-dom';
import { CompactRecords, RecordItem } from '../../components/CompactRecords';
import { LoadError } from '../../components/ResponsiveFields';
import { useCompactList } from '../../hooks/useNarrow';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  InputNumber,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs, { type Dayjs } from 'dayjs';
import { budgetApi } from '../../api/budgets';
import { categoryApi } from '../../api/categories';
import { getBusinessMessage } from '../../api/client';
import type { BudgetItem, Category } from '../../api/types';
import { formatMoney } from '../../utils/format';

const { Title, Text } = Typography;

/** 预算使用率预警颜色：<80% 绿、80%~100% 黄、≥100% 红（REQUIREMENTS §7.3） */
function usageColor(percentage: number): string {
  if (percentage >= 100) return 'var(--color-finance-expense)';
  if (percentage >= 80) return 'var(--color-finance-warning)';
  return 'var(--color-finance-income)';
}

function usageLabel(percentage: number): string {
  if (percentage >= 100) return '超支';
  if (percentage >= 80) return '接近上限';
  return '正常';
}

interface BudgetRow extends BudgetItem {
  /** 该月实际支出（未设时后端 status 无此行则视为 0） */
  spent: string;
  percentage: number;
}

/** 新增 / 编辑预算弹窗的字段 */
interface BudgetFormValues {
  categoryId: number;
  amount: number;
}

interface BudgetModalProps {
  open: boolean;
  month: string;
  /** 编辑中的预算；null 表示新增 */
  editing: BudgetItem | null;
  /** 可选支出分类：已启用，且该月尚未被其它预算占用 */
  options: Category[];
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: BudgetFormValues) => Promise<void>;
}

function BudgetModal({
  open,
  month,
  editing,
  options,
  submitting,
  onCancel,
  onSubmit,
}: BudgetModalProps) {
  const [form] = Form.useForm<BudgetFormValues>();

  // 打开时回填：编辑回填原值；新增给当前月、清空选择
  const initialValues = editing
    ? { categoryId: editing.categoryId, amount: Number(editing.amount) }
    : { categoryId: undefined, amount: undefined };

  return (
    <Modal
      open={open}
      title={editing ? '编辑预算' : '新增预算'}
      okText={editing ? '保存' : '新增'}
      cancelText="取消"
      confirmLoading={submitting}
      destroyOnClose
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Form<BudgetFormValues>
        initialValues={initialValues}
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        clearOnDestroy
      >
        <Form.Item
          name="categoryId"
          label="支出分类"
          rules={[{ required: true, message: '请选择支出分类' }]}
        >
          <Select
            placeholder="请选择支出分类"
            showSearch
            optionFilterProp="label"
            options={options.map((c) => ({ value: c.id, label: c.name }))}
            disabled={options.length === 0}
          />
        </Form.Item>
        <Form.Item
          name="amount"
          label={`预算金额（${month}）`}
          rules={[{ required: true, message: '请输入预算金额' }]}
        >
          <InputNumber
            inputMode="decimal"
            style={{ width: '100%' }}
            min={0.01}
            max={9_999_999_999.99}
            precision={2}
            placeholder="如 2000"
            prefix="¥"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function BudgetsPage() {
  const { message } = AntApp.useApp();
  const queryClient = useQueryClient();

  // 选中月份 YYYY-MM，缺省当月（后端对缺失月份同样按当月处理，这里显式传入）
  const [params, setParams] = useSearchParams();
  const requested = params.get('month');
  const month =
    requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : dayjs().format('YYYY-MM');
  const [modal, setModal] = useState<{ open: boolean; editing: BudgetItem | null }>({
    open: false,
    editing: null,
  });
  const [submitting, setSubmitting] = useState(false);

  // 支出分类（/categories 只返回启用项）
  const catsQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list(),
  });
  const expenseCategories = useMemo(
    () => (catsQ.data ?? []).filter((c) => c.type === 'EXPENSE'),
    [catsQ.data],
  );

  const budgetsQ = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => budgetApi.list(month),
  });
  const statusQ = useQuery({
    queryKey: ['budget-status', month],
    queryFn: () => budgetApi.status(month),
  });

  /** 行 = 预算列表（含 id 供编辑/删除）+ 支出进度；status 与 list 按分类对齐 */
  const rows = useMemo<BudgetRow[]>(() => {
    const byCat = new Map((statusQ.data ?? []).map((s) => [s.categoryId, s]));
    return (budgetsQ.data ?? []).map((b) => {
      const st = byCat.get(b.categoryId);
      return {
        ...b,
        spent: st?.spent ?? '0.00',
        percentage: st?.percentage ?? 0,
      };
    });
  }, [budgetsQ.data, statusQ.data]);

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['budgets', month] });
    await queryClient.invalidateQueries({ queryKey: ['budget-status', month] });
  }, [queryClient, month]);

  /**
   * 弹窗可选分类 = 已启用支出分类中，该月尚未被预算占用的（编辑时放行当前行本身，
   * 否则换成已占用分类会被后端以 409 拒绝）。
   */
  const modalOptions = useMemo(() => {
    const blocked = new Set(rows.map((r) => r.categoryId));
    if (modal.editing) blocked.delete(modal.editing.categoryId);
    return expenseCategories.filter((c) => !blocked.has(c.id));
  }, [expenseCategories, rows, modal.editing]);

  const handleSubmit = useCallback(
    async (values: BudgetFormValues) => {
      setSubmitting(true);
      try {
        if (modal.editing) {
          await budgetApi.update(modal.editing.id, values);
          message.success('预算已更新');
        } else {
          await budgetApi.upsert({ categoryId: values.categoryId, month, amount: values.amount });
          message.success('预算已新增');
        }
        setModal({ open: false, editing: null });
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, modal.editing ? '保存失败' : '新增失败'));
      } finally {
        setSubmitting(false);
      }
    },
    [invalidate, message, modal.editing, month],
  );

  const handleRemove = useCallback(
    async (id: number) => {
      try {
        await budgetApi.remove(id);
        message.success('预算已删除');
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '删除失败'));
      }
    },
    [invalidate, message],
  );

  const compact = useCompactList();
  const actions = useCallback(
    (row: BudgetRow) => (
      <Space size="small" wrap>
        <Button
          type="link"
          size="small"
          icon={<EditOutlined />}
          onClick={() => setModal({ open: true, editing: row })}
        >
          编辑
        </Button>
        <Popconfirm
          title="删除该预算？"
          description="仅删除预算设置，不影响历史账目。"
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
    [handleRemove],
  );
  const columns = useMemo<ColumnsType<BudgetRow>>(() => {
    return [
      {
        title: '支出分类',
        dataIndex: 'categoryName',
        key: 'categoryName',
        render: (name: string) => (
          <Space size="small">
            <span>{name}</span>
            <Tag>支出</Tag>
          </Space>
        ),
      },
      {
        title: '预算金额',
        dataIndex: 'amount',
        key: 'amount',
        width: 160,
        align: 'right',
        render: (amount: string) => <span className="numeric tabular">{formatMoney(amount)}</span>,
      },
      {
        title: '已支出',
        dataIndex: 'spent',
        key: 'spent',
        width: 160,
        align: 'right',
        render: (spent: string) => <span className="numeric tabular">{formatMoney(spent)}</span>,
      },
      {
        title: '使用率',
        key: 'usage',
        width: 272,
        render: (_, row) => {
          const color = usageColor(row.percentage);
          return (
            <Space size="middle" style={{ width: '100%' }}>
              <Progress
                size="small"
                percent={Math.min(row.percentage, 100)}
                strokeColor={color}
                showInfo={false}
                style={{ width: 110, margin: 0 }}
              />
              <Text className="numeric tabular" style={{ color, whiteSpace: 'nowrap' }}>
                {row.percentage.toFixed(1)}%
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {usageLabel(row.percentage)}
              </Text>
            </Space>
          );
        },
      },
      {
        title: '操作',
        key: 'action',
        width: 158,
        render: (_, row) => actions(row),
      },
    ];
  }, [actions]);

  const handleMonthChange = useCallback(
    (d: Dayjs | null) => {
      if (d) {
        setParams({ month: d.format('YYYY-MM') }, { replace: true });
        setModal({ open: false, editing: null });
      }
    },
    [setParams],
  );

  const hasExpenseCategory = expenseCategories.length > 0;
  const openCreate = useCallback(() => setModal({ open: true, editing: null }), []);

  return (
    <div className="budgets">
      <div className="page-heading">
        <Title level={4} style={{ margin: 0 }}>
          预算管理
        </Title>
        <Space wrap className="page-tools">
          <DatePicker
            picker="month"
            inputReadOnly
            aria-label="预算月份"
            value={dayjs(`${month}-01`)}
            onChange={handleMonthChange}
            allowClear={false}
            style={{ width: 130 }}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreate}
            disabled={!hasExpenseCategory || budgetsQ.isLoading || budgetsQ.isError}
            title={hasExpenseCategory ? '' : '尚未启用支出分类，无法新增预算'}
          >
            新增预算
          </Button>
        </Space>
      </div>

      {!hasExpenseCategory && catsQ.isSuccess && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="暂无支出分类"
          description="预算只能为支出分类设置。请先在“分类设置”中启用至少一个支出分类。"
        />
      )}

      <Card className="records-panel">
        {budgetsQ.isError || statusQ.isError || catsQ.isError ? (
          <LoadError
            retry={() => {
              void budgetsQ.refetch();
              void statusQ.refetch();
              void catsQ.refetch();
            }}
          />
        ) : compact ? (
          <CompactRecords
            loading={budgetsQ.isLoading || statusQ.isLoading}
            empty={rows.length ? undefined : '该月还没有设置预算'}
          >
            {rows.map((row) => (
              <RecordItem
                key={row.id}
                name={row.categoryName}
                meta={`已支出 ¥ ${formatMoney(row.spent)}`}
                value={
                  <span style={{ color: usageColor(row.percentage) }}>
                    {row.percentage.toFixed(1)}%<small>{usageLabel(row.percentage)}</small>
                  </span>
                }
                actions={actions(row)}
              >
                <div>预算金额：¥ {formatMoney(row.amount)}</div>
                <Progress
                  percent={Math.min(100, row.percentage)}
                  strokeColor={usageColor(row.percentage)}
                  showInfo={false}
                />
              </RecordItem>
            ))}
          </CompactRecords>
        ) : (
          <Table<BudgetRow>
            rowKey="id"
            loading={budgetsQ.isLoading || statusQ.isLoading}
            columns={columns}
            dataSource={rows}
            pagination={false}
            locale={{
              emptyText:
                rows.length === 0 && !(budgetsQ.isLoading || statusQ.isLoading) ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      hasExpenseCategory ? `当前月份（${month}）还没有设置预算` : '暂无数据'
                    }
                  />
                ) : undefined,
            }}
          />
        )}
      </Card>

      <BudgetModal
        key={modal.editing?.id ?? 'new'}
        open={modal.open}
        month={month}
        editing={modal.editing}
        options={modalOptions}
        submitting={submitting}
        onCancel={() => setModal({ open: false, editing: null })}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
