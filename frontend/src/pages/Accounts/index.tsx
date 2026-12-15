import { CreditCardOutlined } from '@ant-design/icons';
import { CompactRecords, RecordItem } from '../../components/CompactRecords';
import { LoadError } from '../../components/ResponsiveFields';
import { useCompactList } from '../../hooks/useNarrow';
import { useCallback, useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accountApi } from '../../api/accounts';
import { getBusinessMessage } from '../../api/client';
import type { Account, AccountType } from '../../api/types';
import { formatMoney } from '../../utils/format';
import { ACCOUNT_TYPE_LABEL, ACCOUNT_TYPE_OPTIONS } from '../../constants/ledger';

const { Title, Text } = Typography;

/** 新增 / 编辑账户弹窗字段 */
interface AccountFormValues {
  name: string;
  type: AccountType;
  initialBalance: number;
  note?: string;
}

interface AccountModalProps {
  open: boolean;
  /** 编辑中的账户；null 表示新增 */
  editing: Account | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: AccountFormValues) => Promise<void>;
}

function AccountModal({ open, editing, submitting, onCancel, onSubmit }: AccountModalProps) {
  const [form] = Form.useForm<AccountFormValues>();

  const initialValues = editing
    ? {
        name: editing.name,
        type: editing.type,
        initialBalance: Number(editing.initialBalance),
        note: editing.note ?? undefined,
      }
    : { name: undefined, type: undefined, initialBalance: 0, note: undefined };

  return (
    <Modal
      open={open}
      title={editing ? '编辑账户' : '新增账户'}
      okText={editing ? '保存' : '新增'}
      cancelText="取消"
      confirmLoading={submitting}
      destroyOnClose
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Form<AccountFormValues>
        initialValues={initialValues}
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        clearOnDestroy
      >
        <Form.Item
          name="name"
          label="账户名称"
          rules={[
            { required: true, message: '请输入账户名称' },
            { max: 32, message: '账户名称不超过 32 字' },
          ]}
        >
          <Input placeholder="如：工资卡 / 现金" maxLength={32} showCount />
        </Form.Item>
        <Form.Item
          name="type"
          label="账户类型"
          rules={[{ required: true, message: '请选择账户类型' }]}
        >
          <Select options={ACCOUNT_TYPE_OPTIONS} placeholder="请选择账户类型" />
        </Form.Item>
        <Form.Item
          name="initialBalance"
          label={editing ? '初始余额（变更将自动重算当前余额）' : '初始余额'}
          rules={[{ required: true, message: '请输入初始余额' }]}
          extra="初始余额 ≥ 0；账户可因记账出现负余额（展示为红色警示，不影响记账）"
        >
          <InputNumber
            inputMode="decimal"
            style={{ width: '100%' }}
            min={0}
            max={9_999_999_999.99}
            precision={2}
            prefix="¥"
            placeholder="0.00"
          />
        </Form.Item>
        <Form.Item name="note" label="备注" rules={[{ max: 200, message: '备注不超过 200 字' }]}>
          <Input.TextArea rows={2} maxLength={200} showCount placeholder="选填，不超过 200 字" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/**
 * 账户管理页（P06）。
 * 列表 + 新增 / 编辑 / 停用 / 删除 + 余额重算按钮（REQUIREMENTS §7.2 / §8.4.2）。
 * 负余额以红色警示呈现（§5.1）；删除由后端按引用情况决定硬删或停用（§5.2）。
 */
export function AccountsPage() {
  const { message } = AntApp.useApp();
  const queryClient = useQueryClient();

  const [modal, setModal] = useState<{ open: boolean; editing: Account | null }>({
    open: false,
    editing: null,
  });
  const [submitting, setSubmitting] = useState(false);

  const accountsQ = useQuery({
    queryKey: ['accounts', 'all'],
    queryFn: () => accountApi.listAll(),
  });
  const accounts = useMemo(() => accountsQ.data ?? [], [accountsQ.data]);

  /** 账户变更影响账目下拉、报表与仪表盘余额卡 */
  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['accounts'] });
    await queryClient.invalidateQueries({ queryKey: ['report'] });
  }, [queryClient]);

  const handleSubmit = useCallback(
    async (values: AccountFormValues) => {
      setSubmitting(true);
      try {
        if (modal.editing) {
          const changedInitial = values.initialBalance !== Number(modal.editing.initialBalance);
          await accountApi.update(modal.editing.id, values);
          message.success(changedInitial ? '账户已保存，余额已重算' : '账户已保存');
        } else {
          await accountApi.create(values);
          message.success('账户已新增');
        }
        setModal({ open: false, editing: null });
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, modal.editing ? '保存失败' : '新增失败'));
      } finally {
        setSubmitting(false);
      }
    },
    [invalidate, message, modal.editing],
  );

  const handleToggleEnabled = useCallback(
    async (row: Account) => {
      try {
        await accountApi.update(row.id, { enabled: !row.enabled });
        message.success(row.enabled ? '账户已停用' : '账户已启用');
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '操作失败'));
      }
    },
    [invalidate, message],
  );

  const handleRemove = useCallback(
    async (row: Account) => {
      try {
        const res = await accountApi.remove(row.id);
        if (res.mode === 'hard') {
          message.success('账户已删除');
        } else {
          message.warning('该账户已被账目引用，已转为停用（历史账目仍展示原名）');
        }
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '删除失败'));
      }
    },
    [invalidate, message],
  );

  const handleRecalc = useCallback(
    async (row: Account) => {
      try {
        const res = await accountApi.recalculate(row.id);
        message.success(`余额已重算：${formatMoney(res.currentBalance)}`);
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '重算失败'));
      }
    },
    [invalidate, message],
  );

  const handleRecalcAll = useCallback(async () => {
    try {
      const res = await accountApi.recalculateAll();
      message.success(`已按公式重算 ${res.updated} 个账户余额`);
      await invalidate();
    } catch (err) {
      message.error(getBusinessMessage(err, '重算失败'));
    }
  }, [invalidate, message]);

  const compact = useCompactList();
  const actions = useCallback(
    (row: Account) => (
      <Space size="small" wrap>
        <Button
          type="link"
          size="small"
          icon={<EditOutlined />}
          onClick={() => setModal({ open: true, editing: row })}
        >
          编辑
        </Button>
        <Button
          type="link"
          size="small"
          icon={<ReloadOutlined />}
          onClick={() => handleRecalc(row)}
        >
          重算
        </Button>
        <Button type="link" size="small" onClick={() => handleToggleEnabled(row)} disabled={false}>
          {row.enabled ? '停用' : '启用'}
        </Button>
        <Popconfirm
          title="删除该账户？"
          description={
            row.enabled
              ? '若已被账目引用将自动转为停用；未引用则彻底删除。'
              : '未引用将彻底删除，被引用则保持停用。'
          }
          okText="删除"
          cancelText="取消"
          onConfirm={() => handleRemove(row)}
        >
          <Button type="link" size="small" danger icon={<DeleteOutlined />}>
            删除
          </Button>
        </Popconfirm>
      </Space>
    ),
    [handleRecalc, handleRemove, handleToggleEnabled],
  );
  const columns = useMemo<ColumnsType<Account>>(() => {
    return [
      {
        title: '名称',
        dataIndex: 'name',
        key: 'name',
        width: 136,
        ellipsis: true,
        render: (name: string, row) => (
          <Text strong={row.enabled} type={row.enabled ? undefined : 'secondary'}>
            {name}
          </Text>
        ),
      },
      {
        title: '类型',
        dataIndex: 'type',
        key: 'type',
        width: 105,
        render: (type: AccountType) => <Tag>{ACCOUNT_TYPE_LABEL[type]}</Tag>,
      },
      {
        title: '初始余额',
        dataIndex: 'initialBalance',
        key: 'initialBalance',
        width: 130,
        align: 'right',
        render: (v: string) => <span className="numeric tabular">{formatMoney(v)}</span>,
      },
      {
        title: '当前余额',
        dataIndex: 'currentBalance',
        key: 'currentBalance',
        width: 180,
        align: 'right',
        render: (v: string) => {
          const negative = Number(v) < 0;
          return (
            <Space size="small" wrap>
              {negative && (
                <WarningOutlined
                  style={{ color: 'var(--color-finance-negative-balance)', fontSize: 14 }}
                />
              )}
              <span
                className="numeric tabular"
                style={{
                  fontWeight: 600,
                  color: negative
                    ? 'var(--color-finance-negative-balance)'
                    : 'var(--color-finance-income)',
                }}
              >
                {formatMoney(v)}
              </span>
              {negative && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  已透支
                </Text>
              )}
            </Space>
          );
        },
      },
      {
        title: '备注',
        dataIndex: 'note',
        key: 'note',
        ellipsis: true,
        render: (n: string | null) => n || <Text type="secondary">—</Text>,
      },
      {
        title: '状态',
        dataIndex: 'enabled',
        key: 'enabled',
        width: 90,
        render: (enabled: boolean) =>
          enabled ? <Tag color="success">启用</Tag> : <Tag color="default">已停用</Tag>,
      },
      {
        title: '操作',
        key: 'action',
        width: 256,
        render: (_, row) => actions(row),
      },
    ];
  }, [actions]);

  return (
    <div className="accounts">
      <div className="page-heading">
        <Title level={4} style={{ margin: 0 }}>
          账户管理
        </Title>
        <Space wrap className="page-tools">
          <Button icon={<ReloadOutlined />} onClick={handleRecalcAll}>
            全部重算余额
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setModal({ open: true, editing: null })}
          >
            新增账户
          </Button>
        </Space>
      </div>

      <Card className="records-panel">
        {accountsQ.isError ? (
          <LoadError retry={accountsQ.refetch} />
        ) : compact ? (
          <CompactRecords
            loading={accountsQ.isLoading}
            empty={accounts.length ? undefined : '还没有账户，点击“新增账户”开始'}
          >
            {accounts.map((row) => (
              <RecordItem
                key={row.id}
                lead={
                  <span className={`account-icon ${row.type}`}>
                    <CreditCardOutlined />
                  </span>
                }
                name={row.name}
                meta={`${ACCOUNT_TYPE_LABEL[row.type]} · ${row.enabled ? '启用' : '已停用'}`}
                value={
                  <span className={Number(row.currentBalance) < 0 ? 'expense numeric' : 'numeric'}>
                    ¥ {formatMoney(row.currentBalance)}
                    {Number(row.currentBalance) < 0 && (
                      <small>
                        <WarningOutlined /> 已透支
                      </small>
                    )}
                  </span>
                }
                actions={actions(row)}
              >
                <div>初始余额：¥ {formatMoney(row.initialBalance)}</div>
                <div>备注：{row.note || '—'}</div>
              </RecordItem>
            ))}
          </CompactRecords>
        ) : (
          <Table<Account>
            rowKey="id"
            loading={accountsQ.isLoading}
            columns={columns}
            dataSource={accounts}
            pagination={false}
            locale={{
              emptyText:
                accounts.length === 0 && !accountsQ.isLoading
                  ? '还没有账户，点击右上角"新增账户"开始'
                  : undefined,
            }}
          />
        )}
      </Card>

      <AccountModal
        key={modal.editing?.id ?? 'new'}
        open={modal.open}
        editing={modal.editing}
        submitting={submitting}
        onCancel={() => setModal({ open: false, editing: null })}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
