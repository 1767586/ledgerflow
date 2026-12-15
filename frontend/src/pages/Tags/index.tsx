import { TagOutlined } from '@ant-design/icons';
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
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag as AntTag,
  Typography,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tagApi } from '../../api/tags';
import { getBusinessMessage } from '../../api/client';
import type { Tag } from '../../api/types';

const { Title, Text } = Typography;

interface TagModalProps {
  open: boolean;
  /** 编辑中的标签；null 表示新增 */
  editing: Tag | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: { name: string }) => Promise<void>;
}

function TagModal({ open, editing, submitting, onCancel, onSubmit }: TagModalProps) {
  const [form] = Form.useForm<{ name: string }>();

  const initialValues = editing ? { name: editing.name } : { name: undefined };

  return (
    <Modal
      open={open}
      title={editing ? '重命名标签' : '新增标签'}
      okText={editing ? '保存' : '新增'}
      cancelText="取消"
      confirmLoading={submitting}
      destroyOnClose
      onCancel={onCancel}
      onOk={() => form.submit()}
    >
      <Form<{ name: string }>
        initialValues={initialValues}
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        clearOnDestroy
      >
        <Form.Item
          name="name"
          label="标签名"
          rules={[
            { required: true, message: '请输入标签名' },
            { max: 20, message: '标签名不超过 20 字' },
          ]}
        >
          <Input placeholder="如：报销 / 差旅" maxLength={20} showCount />
        </Form.Item>
        {editing && (
          <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
            重命名后，历史账目的该标签展示同步更新（按 ID 关联）。
          </Text>
        )}
      </Form>
    </Modal>
  );
}

/**
 * 标签管理页（P07）。
 * 列表 + 新增 / 重命名 / 停用 / 删除（REQUIREMENTS §7.2 / §8.4.4）。
 * name 在 user 范围内唯一；删除由后端按引用情况决定硬删或停用（§5.2）；
 * 被引用标签停用后，历史账目仍显示原名（§5.3）。
 */
export function TagsPage() {
  const { message } = AntApp.useApp();
  const queryClient = useQueryClient();

  const [modal, setModal] = useState<{ open: boolean; editing: Tag | null }>({
    open: false,
    editing: null,
  });
  const [submitting, setSubmitting] = useState(false);

  const tagsQ = useQuery({
    queryKey: ['tags', 'all'],
    queryFn: () => tagApi.listAll(),
  });
  const tags = useMemo(() => tagsQ.data ?? [], [tagsQ.data]);

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['tags'] });
  }, [queryClient]);

  const handleSubmit = useCallback(
    async (values: { name: string }) => {
      setSubmitting(true);
      try {
        const name = values.name.trim();
        if (modal.editing) {
          await tagApi.update(modal.editing.id, { name });
          message.success('标签已重命名');
        } else {
          await tagApi.create({ name });
          message.success('标签已新增');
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
    async (row: Tag) => {
      try {
        await tagApi.update(row.id, { enabled: !row.enabled });
        message.success(row.enabled ? '标签已停用' : '标签已启用');
        await invalidate();
      } catch (err) {
        message.error(getBusinessMessage(err, '操作失败'));
      }
    },
    [invalidate, message],
  );

  const handleRemove = useCallback(
    async (row: Tag) => {
      try {
        const res = await tagApi.remove(row.id);
        if (res.mode === 'hard') {
          message.success('标签已删除');
        } else {
          message.warning('该标签已被账目引用，已转为停用（历史账目仍展示原名）');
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
    (row: Tag) => (
      <Space size="small" wrap>
        <Button
          type="link"
          size="small"
          icon={<EditOutlined />}
          onClick={() => setModal({ open: true, editing: row })}
        >
          {row.enabled ? '重命名' : '改名启用'}
        </Button>
        <Button type="link" size="small" onClick={() => handleToggleEnabled(row)}>
          {row.enabled ? '停用' : '启用'}
        </Button>
        <Popconfirm
          title="删除该标签？"
          description="被账目引用时将自动转为停用；未引用则彻底删除。"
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
    [handleRemove, handleToggleEnabled],
  );
  const columns = useMemo<ColumnsType<Tag>>(() => {
    return [
      {
        title: '标签名',
        dataIndex: 'name',
        key: 'name',
        render: (name: string, row) => (
          <Text strong={row.enabled} type={row.enabled ? undefined : 'secondary'}>
            {name}
          </Text>
        ),
      },
      {
        title: '状态',
        dataIndex: 'enabled',
        key: 'enabled',
        width: 100,
        render: (enabled: boolean) =>
          enabled ? <AntTag color="success">启用</AntTag> : <AntTag color="default">已停用</AntTag>,
      },
      {
        title: '操作',
        key: 'action',
        width: 270,
        render: (_, row) => actions(row),
      },
    ];
  }, [actions]);

  return (
    <div className="tags">
      <div className="page-heading">
        <Title level={4} style={{ margin: 0 }}>
          标签管理
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModal({ open: true, editing: null })}
        >
          新增标签
        </Button>
      </div>

      <Card className="records-panel">
        {tagsQ.isError ? (
          <LoadError retry={tagsQ.refetch} />
        ) : compact ? (
          <CompactRecords
            loading={tagsQ.isLoading}
            empty={tags.length ? undefined : '还没有标签，点击“新增标签”开始'}
          >
            {tags.map((row) => (
              <RecordItem
                key={row.id}
                lead={
                  <span className="account-icon">
                    <TagOutlined />
                  </span>
                }
                name={row.name}
                value={
                  <AntTag color={row.enabled ? 'success' : 'default'}>
                    {row.enabled ? '启用' : '已停用'}
                  </AntTag>
                }
                actions={actions(row)}
              />
            ))}
          </CompactRecords>
        ) : (
          <Table<Tag>
            rowKey="id"
            loading={tagsQ.isLoading}
            columns={columns}
            dataSource={tags}
            pagination={false}
            locale={{
              emptyText:
                tags.length === 0 && !tagsQ.isLoading
                  ? '还没有标签，点击右上角"新增标签"开始'
                  : undefined,
            }}
          />
        )}
      </Card>

      <TagModal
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
