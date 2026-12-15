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
import { DeleteOutlined, EditOutlined, FolderAddOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { categoryApi } from '../../api/categories';
import { getBusinessMessage } from '../../api/client';
import type { CategoryTreeNode, CategoryType } from '../../api/types';
import { CATEGORY_TYPE_LABEL, CATEGORY_TYPE_OPTIONS } from '../../constants/ledger';

const { Title, Text } = Typography;

interface CategoryFormValues {
  name: string;
  type: CategoryType;
  sortOrder: number;
  enabled?: boolean;
}

interface CategoryModalState {
  open: boolean;
  /** 编辑中的分类；为 null 时表示新增 */
  editing: CategoryTreeNode | null;
  /** 新增子分类时的父节点；为 null 时表示新增根分类 */
  parent: CategoryTreeNode | null;
}

interface CategoryModalProps {
  state: CategoryModalState;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: CategoryFormValues) => Promise<void>;
}

function CategoryModal({ state, submitting, onCancel, onSubmit }: CategoryModalProps) {
  const [form] = Form.useForm<CategoryFormValues>();
  const { editing, parent } = state;
  const isChild = parent !== null;
  const isEdit = editing !== null;
  // type 锁定：新建子分类固定为父 type；编辑时二级分类（有父）须与父一致、有子分类不可改
  const typeLocked =
    isChild || (isEdit && (editing.parentId !== null || editing.children.length > 0));
  const fixedType: CategoryType | null = isChild
    ? parent!.type
    : isEdit && editing.type
      ? editing.type
      : null;

  const modalTitle = isEdit ? '编辑分类' : isChild ? `新增子分类（${parent!.name}）` : '新增根分类';
  const initialValues = isEdit
    ? {
        name: editing.name,
        type: editing.type,
        sortOrder: editing.sortOrder,
        enabled: editing.enabled,
      }
    : {
        name: undefined,
        type: fixedType ?? undefined,
        sortOrder: 0,
        enabled: true,
      };

  return (
    <Modal
      open={state.open}
      title={modalTitle}
      okText={isEdit ? '保存' : '新增'}
      cancelText="取消"
      confirmLoading={submitting}
      destroyOnClose
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Form<CategoryFormValues>
        initialValues={initialValues}
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        clearOnDestroy
      >
        <Form.Item
          name="name"
          label="分类名称"
          rules={[
            { required: true, message: '请输入分类名称' },
            { max: 16, message: '分类名称不超过 16 字' },
          ]}
        >
          <Input placeholder="如：外卖" maxLength={16} showCount />
        </Form.Item>
        <Form.Item
          name="type"
          label="收支类型"
          rules={[{ required: true, message: '请选择收支类型' }]}
        >
          <Select
            options={CATEGORY_TYPE_OPTIONS}
            placeholder="请选择收支类型"
            disabled={typeLocked}
          />
        </Form.Item>
        {!isEdit && isChild && (
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
            子分类类型与父分类一致（{CATEGORY_TYPE_LABEL[parent!.type]}
            ）；子分类下不能再新增子分类。
          </Text>
        )}
        {isEdit && editing.children.length > 0 && (
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
            该分类含 {editing.children.length} 个子分类，收支类型不可变更。
          </Text>
        )}
        <Form.Item name="sortOrder" label="排序（同级内从小到大排列）">
          <InputNumber
            inputMode="numeric"
            style={{ width: '100%' }}
            min={0}
            precision={0}
            placeholder="0"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/**
 * 分类管理页（P05）。
 * 树形列表 + 新增（根 / 子）/ 编辑 / 停用 / 删除 + 排序（REQUIREMENTS §7.2 / §8.4.3）。
 * 最多两级；父子 type 一致；同级重名由后端 422 拦截（§9.2）；预置分类（system）仅可停用。
 */
export function CategoriesPage() {
  const { message } = AntApp.useApp();
  const queryClient = useQueryClient();

  const [typeFilter, setTypeFilter] = useState<CategoryType | undefined>(undefined);
  const [modal, setModal] = useState<CategoryModalState>({
    open: false,
    editing: null,
    parent: null,
  });
  const [submitting, setSubmitting] = useState(false);

  const treeQ = useQuery({
    queryKey: ['categories', 'tree', typeFilter],
    queryFn: () => categoryApi.tree(typeFilter ? { type: typeFilter } : undefined),
  });
  const roots = useMemo(() => treeQ.data ?? [], [treeQ.data]);

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['categories'] });
  }, [queryClient]);

  const handleSubmit = useCallback(
    async (values: CategoryFormValues) => {
      setSubmitting(true);
      try {
        if (modal.editing) {
          await categoryApi.update(modal.editing.id, {
            name: values.name,
            type: values.type,
            sortOrder: values.sortOrder,
          });
          message.success('分类已更新');
        } else if (modal.parent) {
          await categoryApi.create({
            name: values.name,
            type: modal.parent.type,
            parentId: modal.parent.id,
            sortOrder: values.sortOrder,
          });
          message.success('子分类已新增');
        } else {
          await categoryApi.create({
            name: values.name,
            type: values.type,
            parentId: null,
            sortOrder: values.sortOrder,
          });
          message.success('分类已新增');
        }
        setModal({ open: false, editing: null, parent: null });
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '保存失败'));
      } finally {
        setSubmitting(false);
      }
    },
    [invalidate, message, modal],
  );

  const handleToggleEnabled = useCallback(
    async (row: CategoryTreeNode) => {
      try {
        await categoryApi.update(row.id, { enabled: !row.enabled });
        message.success(row.enabled ? '分类已停用' : '分类已启用');
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '操作失败'));
      }
    },
    [invalidate, message],
  );

  const handleRemove = useCallback(
    async (row: CategoryTreeNode) => {
      try {
        const res = await categoryApi.remove(row.id);
        if (res.mode === 'hard') {
          message.success('分类已删除');
        } else {
          message.warning('该分类被引用或是系统预置，已转为停用（历史账目仍展示原名）');
        }
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '删除失败'));
      }
    },
    [invalidate, message],
  );

  const compact = useCompactList();
  const actions = useCallback(
    (row: CategoryTreeNode) => (
      <Space size="small" wrap>
        {row.parentId === null && (
          <Button
            type="link"
            size="small"
            icon={<FolderAddOutlined />}
            onClick={() => setModal({ open: true, editing: null, parent: row })}
            disabled={row.children.length > 0 || !row.enabled}
            title={
              row.children.length > 0
                ? '该分类已有子分类'
                : !row.enabled
                  ? '请先启用该分类'
                  : '新增子分类'
            }
          >
            加子类
          </Button>
        )}
        <Button
          type="link"
          size="small"
          icon={<EditOutlined />}
          onClick={() => setModal({ open: true, editing: row, parent: null })}
        >
          编辑
        </Button>
        <Button type="link" size="small" onClick={() => handleToggleEnabled(row)}>
          {row.enabled ? '停用' : '启用'}
        </Button>
        {!row.system && (
          <Popconfirm
            title="删除该分类？"
            description="被引用或含子分类时将自动转为停用；未引用则彻底删除。"
            okText="删除"
            cancelText="取消"
            onConfirm={() => handleRemove(row)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        )}
      </Space>
    ),
    [handleRemove, handleToggleEnabled],
  );
  const categoryRecord = (row: CategoryTreeNode) => (
    <RecordItem
      key={row.id}
      nested={row.parentId !== null}
      name={row.name}
      meta={`${row.parentId === null ? '一级' : '二级'}${row.system ? ' · 系统预置' : ''} · ${row.enabled ? '启用' : '已停用'}`}
      value={
        <Tag color={row.type === 'INCOME' ? 'success' : 'error'}>
          {CATEGORY_TYPE_LABEL[row.type]}
        </Tag>
      }
      actions={actions(row)}
    >
      <div>同级排序：{row.sortOrder}</div>
    </RecordItem>
  );
  const columns = useMemo<ColumnsType<CategoryTreeNode>>(() => {
    return [
      {
        title: '名称',
        dataIndex: 'name',
        key: 'name',
        ellipsis: true,
        render: (name: string, row) => (
          <Space size="small" wrap>
            <Text strong={row.enabled} type={row.enabled ? undefined : 'secondary'}>
              {name}
            </Text>
            {row.system && (
              <Tag color="processing" style={{ marginInlineEnd: 0 }}>
                系统预置
              </Tag>
            )}
          </Space>
        ),
      },
      {
        title: '类型',
        dataIndex: 'type',
        key: 'type',
        width: 90,
        render: (type: CategoryType) =>
          type === 'EXPENSE' ? <Tag color="error">支出</Tag> : <Tag color="success">收入</Tag>,
      },
      {
        title: '层级',
        key: 'level',
        width: 80,
        render: (_, row) => (row.parentId === null ? <Text type="secondary">一级</Text> : '二级'),
      },
      {
        title: '排序',
        dataIndex: 'sortOrder',
        key: 'sortOrder',
        width: 70,
        align: 'right',
        render: (v: number) => <span className="numeric tabular">{v}</span>,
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
        width: 300,
        render: (_, row) => actions(row),
      },
    ];
  }, [actions]);

  return (
    <div className="categories">
      <div className="page-heading">
        <Title level={4} style={{ margin: 0 }}>
          分类设置
        </Title>
        <Space wrap className="page-tools">
          <Select
            style={{ width: 110 }}
            placeholder="全部类型"
            aria-label="收支类型筛选"
            allowClear
            value={typeFilter}
            onChange={(v: CategoryType | undefined) => setTypeFilter(v)}
            options={[
              { value: 'INCOME', label: '收入' },
              { value: 'EXPENSE', label: '支出' },
            ]}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setModal({ open: true, editing: null, parent: null })}
          >
            新增根分类
          </Button>
        </Space>
      </div>

      <Card className="records-panel">
        {treeQ.isError ? (
          <LoadError retry={treeQ.refetch} />
        ) : compact ? (
          <CompactRecords
            loading={treeQ.isLoading}
            empty={roots.length ? undefined : '没有符合条件的分类'}
          >
            {roots.map((root) => (
              <div key={root.id} className="category-group">
                {categoryRecord(root)}
                {root.children.length > 0 && (
                  <details className="category-children" open>
                    <summary>{root.children.length} 个子分类</summary>
                    {root.children.map(categoryRecord)}
                  </details>
                )}
              </div>
            ))}
          </CompactRecords>
        ) : (
          <Table<CategoryTreeNode>
            rowKey="id"
            loading={treeQ.isLoading}
            columns={columns}
            dataSource={roots}
            pagination={false}
            defaultExpandAllRows
            locale={{
              emptyText:
                roots.length === 0 && !treeQ.isLoading
                  ? '还没有分类，点击右上角"新增根分类"开始'
                  : undefined,
            }}
          />
        )}
      </Card>

      <CategoryModal
        key={modal.editing?.id ?? (modal.parent ? `child-${modal.parent.id}` : 'new')}
        state={modal}
        submitting={submitting}
        onCancel={() => setModal({ open: false, editing: null, parent: null })}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
