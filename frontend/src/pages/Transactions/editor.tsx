import { LoadError } from '../../components/ResponsiveFields';
import { usePhone } from '../../hooks/useNarrow';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Radio,
  Space,
  Typography,
} from 'antd';
import { ArrowLeftOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs, { type Dayjs } from 'dayjs';
import { accountApi, type CreateAccountPayload } from '../../api/accounts';
import { categoryApi } from '../../api/categories';
import { tagApi } from '../../api/tags';
import { transactionApi, type TransactionPayload } from '../../api/transactions';
import type { AccountType, TransactionType } from '../../api/types';
import { getBusinessMessage } from '../../api/client';
import { ACCOUNT_TYPE_OPTIONS, TRANSACTION_TYPE_OPTIONS } from '../../constants/ledger';

const { Title, Text } = Typography;

interface EditorForm {
  type: TransactionType;
  amount: number;
  accountId: number;
  categoryId?: number;
  date: Dayjs;
  note?: string;
  tagIds?: number[];
}

const TEXT_AMOUNT_MAX = 9999999999.99;

/** 账目编辑器（新增 / 编辑）。REQUIREMENTS §5：类型→金额→账户→分类→日期→备注→标签。 */
export function TransactionEditorPage({ mode }: { mode: 'new' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const phone = usePhone();
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const [form] = Form.useForm<EditorForm>();
  const type = Form.useWatch('type', form);

  const editingId = mode === 'edit' && id ? Number(id) : undefined;

  // 编辑回填
  const detailQ = useQuery({
    queryKey: ['transaction', editingId],
    queryFn: () => transactionApi.get(editingId as number),
    enabled: editingId != null,
  });

  useEffect(() => {
    if (editingId == null) {
      form.resetFields();
      form.setFieldsValue({ type: 'EXPENSE', date: dayjs() });
      return;
    }
    if (detailQ.data) {
      form.setFieldsValue({
        type: detailQ.data.type,
        amount: Number(detailQ.data.amount),
        accountId: detailQ.data.accountId,
        categoryId: detailQ.data.categoryId,
        date: dayjs(detailQ.data.date),
        note: detailQ.data.note ?? undefined,
        tagIds: detailQ.data.tags.map((t) => t.id),
      });
    }
  }, [detailQ.data, editingId, form]);

  // ---- 字典 ----
  const accountsQ = useQuery({ queryKey: ['accounts'], queryFn: () => accountApi.list() });
  const categoriesQ = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list(),
  });
  const tagsQ = useQuery({ queryKey: ['tags'], queryFn: () => tagApi.list() });
  const accounts = accountsQ.data ?? [];
  const allTags = tagsQ.data ?? [];

  const categories = useMemo(
    () => (type ? (categoriesQ.data?.filter((c) => c.type === type) ?? []) : []),
    [categoriesQ.data, type],
  );

  // 类型切换时清空分类（分类与类型联动）
  const handleTypeChange = useCallback(
    (nextType: TransactionType) => {
      const currentCategoryId = form.getFieldValue('categoryId');
      const currentCategory = categoriesQ.data?.find((c) => c.id === currentCategoryId);
      if (currentCategory && currentCategory.type !== nextType) {
        form.setFieldValue('categoryId', undefined);
      }
    },
    [categoriesQ.data, form],
  );

  // 快速建账户
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const createAccount = useMutation({
    mutationFn: (payload: CreateAccountPayload) => accountApi.create(payload),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
      await queryClient.invalidateQueries({ queryKey: ['report', 'account-balances'] });
      form.setFieldsValue({ accountId: created.id });
      setAccountModalOpen(false);
      message.success(`账户「${created.name}」已创建`);
    },
    onError: (err) => message.error(getBusinessMessage(err, '创建账户失败')),
  });

  const save = useMutation({
    mutationFn: async (payload: TransactionPayload) => {
      if (editingId != null) return transactionApi.update(editingId, payload);
      return transactionApi.create(payload);
    },
    onSuccess: async () => {
      if (editingId != null)
        queryClient.removeQueries({ queryKey: ['transaction', editingId], exact: true });
      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      await queryClient.invalidateQueries({ queryKey: ['budget-status'] });
      await queryClient.invalidateQueries({ queryKey: ['report'] });
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
      message.success(editingId != null ? '账目已更新' : '账目已保存');
      navigate('/transactions');
    },
    onError: (err) => message.error(getBusinessMessage(err, '保存失败')),
  });

  const onFinish = (values: EditorForm) => {
    if (!values.categoryId) return;
    const note = values.note?.trim();
    save.mutate({
      type: values.type,
      amount: values.amount,
      accountId: values.accountId,
      categoryId: values.categoryId,
      date: values.date.format('YYYY-MM-DD'),
      note: note ? note : editingId != null ? null : undefined,
      tagIds: values.tagIds ?? [],
    });
  };

  const disabledDate = (current: Dayjs) => current.isAfter(dayjs(), 'day');

  if (editingId != null && detailQ.isLoading) {
    return (
      <Card loading>
        <div style={{ minHeight: 300 }} />
      </Card>
    );
  }

  if (editingId != null && detailQ.isError)
    return <LoadError label="账目详情" retry={detailQ.refetch} />;
  return (
    <div className="tx-editor" data-ledger-type={type}>
      <Space className="editor-heading" style={{ marginBottom: 16 }}>
        <Button
          type="text"
          aria-label="返回账目明细"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/transactions')}
        />
        <Title level={4} style={{ margin: 0 }}>
          {editingId != null ? `编辑账目 #${editingId}` : '新增账目'}
        </Title>
      </Space>

      <Card>
        {(accountsQ.isError || categoriesQ.isError || tagsQ.isError) && (
          <LoadError
            label="表单选项"
            retry={() => {
              void accountsQ.refetch();
              void categoriesQ.refetch();
              void tagsQ.refetch();
            }}
          />
        )}
        {accountsQ.isSuccess && !accounts.length && (
          <Button
            block
            type="dashed"
            className="quick-account"
            icon={<PlusOutlined />}
            onClick={() => setAccountModalOpen(true)}
          >
            新建账户
          </Button>
        )}
        <Form<EditorForm>
          form={form}
          layout="vertical"
          requiredMark="optional"
          onFinish={onFinish}
          disabled={save.isPending}
          scrollToFirstError={{ block: 'center' }}
        >
          <Form.Item
            className="tx-kind"
            label="收支类型"
            name="type"
            rules={[{ required: true, message: '请选择收支类型' }]}
          >
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              className="tx-type"
              options={[...TRANSACTION_TYPE_OPTIONS].reverse()}
              onChange={(e) => handleTypeChange(e.target.value)}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                className="tx-amount"
                label="金额"
                name="amount"
                rules={[{ required: true, message: '请输入金额' }]}
              >
                <InputNumber
                  inputMode="decimal"
                  style={{ width: '100%' }}
                  prefix={<span aria-hidden="true">¥</span>}
                  min={0.01}
                  max={TEXT_AMOUNT_MAX}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                label="日期"
                name="date"
                rules={[{ required: true, message: '请选择日期' }]}
              >
                <DatePicker
                  inputReadOnly={phone}
                  style={{ width: '100%' }}
                  disabledDate={disabledDate}
                  allowClear={false}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                label="账户"
                name="accountId"
                rules={[{ required: true, message: '请选择账户' }]}
              >
                <Select
                  placeholder="选择账户"
                  showSearch
                  optionFilterProp="label"
                  options={accounts.map((a) => ({ value: a.id, label: a.name }))}
                  dropdownRender={(menu) => (
                    <>
                      {menu}
                      <div
                        style={{ padding: 8, borderTop: '1px solid var(--color-border-subtle)' }}
                      >
                        <Button
                          type="text"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => setAccountModalOpen(true)}
                        >
                          新建账户…
                        </Button>
                      </div>
                    </>
                  )}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                label="分类"
                name="categoryId"
                rules={[{ required: true, message: '请选择分类' }]}
              >
                <Select
                  placeholder={
                    type ? `选择${type === 'INCOME' ? '收入' : '支出'}分类` : '先选择收支类型'
                  }
                  disabled={!type}
                  showSearch
                  optionFilterProp="label"
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="标签（最多 10 个）" name="tagIds">
            <Select
              mode="multiple"
              maxTagCount="responsive"
              maxCount={10}
              placeholder="选择标签"
              options={allTags.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Form.Item>

          <Form.Item label="备注" name="note">
            <Input.TextArea rows={3} maxLength={200} showCount placeholder="选填，最多 200 字" />
          </Form.Item>

          <div className="save-bar">
            <Button type="primary" htmlType="submit" loading={save.isPending}>
              {editingId != null ? '保存修改' : '保存账目'}
            </Button>
            <Button onClick={() => navigate('/transactions')}>取消</Button>
          </div>
        </Form>
      </Card>

      <AccountQuickCreateModal
        open={accountModalOpen}
        onCancel={() => setAccountModalOpen(false)}
        submitting={createAccount.isPending}
        onSubmit={(payload) => createAccount.mutate(payload)}
      />
    </div>
  );
}

/** 快捷建账户弹窗（账目页内完成账户创建，刷新下拉）。 */
function AccountQuickCreateModal({
  open,
  onCancel,
  onSubmit,
  submitting,
}: {
  open: boolean;
  onCancel: () => void;
  onSubmit: (payload: CreateAccountPayload) => void;
  submitting: boolean;
}) {
  const [form] = Form.useForm<CreateAccountPayload & { type: AccountType }>();
  const [initialBalanceFocused, setInitialBalanceFocused] = useState(false);

  const handleOk = async () => {
    const values = await form.validateFields();
    onSubmit({
      name: values.name.trim(),
      type: values.type,
      initialBalance: values.initialBalance ?? 0,
      ...(values.note?.trim() ? { note: values.note.trim() } : {}),
    });
  };

  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ type: 'CASH', initialBalance: 0 });
      setInitialBalanceFocused(true);
    }
  }, [form, open]);

  return (
    <Modal
      title="新建账户"
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      confirmLoading={submitting}
      okText="创建"
      cancelText="取消"
      destroyOnClose
    >
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item
          label="账户名称"
          name="name"
          rules={[{ required: true, max: 32, message: '请输入账户名称' }]}
        >
          <Input placeholder="如：日常钱包 / 工资卡" maxLength={32} />
        </Form.Item>
        <Form.Item label="账户类型" name="type" rules={[{ required: true }]}>
          <Select options={ACCOUNT_TYPE_OPTIONS} />
        </Form.Item>
        <Form.Item
          label="初始余额"
          name="initialBalance"
          tooltip="创建后可随时在账目页开始记账"
          extra="账户当前余额 = 初始余额 + 后续有效收支之和"
        >
          <InputNumber
            inputMode="decimal"
            style={{ width: '100%' }}
            prefix="¥"
            min={0}
            precision={2}
            autoFocus={initialBalanceFocused && !window.matchMedia('(pointer: coarse)').matches}
            onFocus={() => setInitialBalanceFocused(false)}
            placeholder="0.00"
          />
        </Form.Item>
        <Form.Item label="备注" name="note">
          <Input maxLength={200} placeholder="选填" />
        </Form.Item>
      </Form>
      <Text type="secondary" style={{ fontSize: 12 }}>
        创建后将自动选中此账户。
      </Text>
    </Modal>
  );
}
