import { RangeField } from '../../components/ResponsiveFields';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, App as AntApp, Button, Card, Space, Table, Typography, Upload } from 'antd';
import type { UploadRequestOption } from 'rc-upload/lib/interface';
import { DownloadOutlined, FileExcelOutlined, UploadOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { getBusinessMessage } from '../../api/client';
import { importExportApi } from '../../api/importExport';
import type { ImportFailure, ImportResult } from '../../api/types';

const { Title, Text, Paragraph } = Typography;

/** 默认导入示例说明（与后端 CSV_HEADER 保持一致） */
const COLUMN_HINT = 'type,amount,date,account,category,tags,note';

/**
 * 导入导出页（阶段 5 P11）。
 *
 * 能力（CSV）：
 *   - 模板下载：得到带表头的 CSV 模板（UTF-8 BOM，Excel 可直接打开）；
 *   - 导入：Upload 上传 CSV，后端全有或全无（任一行失败则整文件不写库），失败逐行给原因；
 *   - 导出：将当前用户全部有效账目导出为 CSV（可选日期区间），与模板同列、可回导。
 *
 * 范围说明：Excel(xlsx) 导入 / 导出在后续阶段提供，本页仅 CSV。
 */
export function ImportExportPage() {
  const { message } = AntApp.useApp();
  const client = useQueryClient();

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const [result, setResult] = useState<ImportResult | null>(null);
  // 每次上传重新选文件，避免同一文件重复触发
  const uploadKey = useRef(0);

  const downloadTemplate = useCallback(async () => {
    setDownloadingTemplate(true);
    try {
      await importExportApi.downloadTemplate();
      message.success('模板已下载');
    } catch (err) {
      message.error(getBusinessMessage(err, '模板下载失败'));
    } finally {
      setDownloadingTemplate(false);
    }
  }, [message]);

  const exportCsv = useCallback(async () => {
    setExporting(true);
    try {
      await importExportApi.downloadExportCsv(
        range.from && range.to ? { from: range.from, to: range.to } : undefined,
      );
      message.success(
        range.from && range.to
          ? `已导出 ${range.from} ~ ${range.to} 的账目 CSV`
          : '已导出全部账目 CSV',
      );
    } catch (err) {
      message.error(getBusinessMessage(err, '导出失败'));
    } finally {
      setExporting(false);
    }
  }, [message, range]);

  const handleRangeChange = useCallback((dates: [Dayjs | null, Dayjs | null] | null) => {
    if (dates && dates[0] && dates[1]) {
      setRange({ from: dates[0].format('YYYY-MM-DD'), to: dates[1].format('YYYY-MM-DD') });
    } else {
      setRange({});
    }
  }, []);

  const handleUpload = useCallback(
    async (options: UploadRequestOption) => {
      const { file, onSuccess, onError } = options;
      setUploading(true);
      setResult(null);
      try {
        const res = await importExportApi.upload(file as File);
        setResult(res);
        if (res.success > 0) {
          for (const key of ['transactions', 'accounts', 'report', 'budget-status'])
            void client.invalidateQueries({ queryKey: [key] });
        }
        if (res.failed > 0) {
          message.warning(`导入完成：成功 ${res.success} 条，失败 ${res.failed} 条`);
        } else {
          message.success(
            res.message ?? (res.success > 0 ? `成功导入 ${res.success} 条账目` : '未导入任何数据'),
          );
        }
        onSuccess?.(res);
      } catch (err) {
        message.error(getBusinessMessage(err, '导入失败'));
        onError?.(err as Error);
      } finally {
        setUploading(false);
        // 重新挂载 Dragger，清空内部文件列表，便于再次选择同一文件
        uploadKey.current += 1;
      }
    },
    [message, client],
  );

  const failureColumns = useMemo<ColumnsType<ImportFailure>>(
    () => [
      {
        title: '行号',
        dataIndex: 'row',
        width: 90,
        render: (row: number) => <span className="numeric tabular">{row}</span>,
      },
      { title: '失败原因', dataIndex: 'reason' },
    ],
    [],
  );

  return (
    <div className="io">
      <Title level={4} style={{ marginBottom: 16 }}>
        导入导出
      </Title>

      <div className="io-grid">
        {/* 导出 */}
        <Card title="导出账目（CSV）">
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Text type="secondary">
              将当前全部有效账目导出为 CSV（含 UTF-8 BOM，Excel
              可直接打开；与模板同列，可再次导入）。 可选日期区间，省略则导出全部。
            </Text>
            <div className="io-actions">
              <RangeField
                allowClear
                value={range.from && range.to ? [dayjs(range.from), dayjs(range.to)] : null}
                onChange={handleRangeChange}
              />
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                loading={exporting}
                onClick={exportCsv}
              >
                导出 CSV
              </Button>
            </div>
          </Space>
        </Card>

        {/* 模板 */}
        <Card title="下载导入模板">
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Text type="secondary">
              模板列序：<Text code>{COLUMN_HINT}</Text>
              （type：INCOME/EXPENSE；金额 ≤2 位小数；日期 YYYY-MM-DD 且不晚于今天；账户 /
              分类按名称匹配当前启用项；tags 多个以
              <Text code>|</Text> 或 <Text code>;</Text> 分隔；note ≤200 字）。
            </Text>
            <Button
              icon={<FileExcelOutlined />}
              loading={downloadingTemplate}
              onClick={downloadTemplate}
            >
              下载模板
            </Button>
          </Space>
        </Card>

        {/* 导入 */}
        <Card title="导入账目（CSV）">
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Text type="secondary">
              上传符合模板格式的
              CSV。为防数据部分丢失，采用“全有或全无”：任一行校验失败则整文件不写入，
              并逐行给出失败原因，修正后可重新上传。
            </Text>
            <Upload.Dragger
              accept=".csv,text/csv"
              maxCount={1}
              showUploadList={false}
              disabled={uploading}
              customRequest={handleUpload}
              key={uploadKey.current}
            >
              <p className="ant-upload-drag-icon">
                <UploadOutlined />
              </p>
              <p className="ant-upload-text">点击或拖拽 CSV 文件到此处上传</p>
              <p className="ant-upload-hint">单次最多 10MB；导入前可先下载模板对照列序</p>
            </Upload.Dragger>
          </Space>
        </Card>

        {/* 导入结果 */}
        {result && (
          <Card title="导入结果">
            {result.failed === 0 ? (
              <Alert
                type="success"
                showIcon
                message={result.message ?? `成功导入 ${result.success} 条账目`}
              />
            ) : (
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <Alert
                  type="warning"
                  showIcon
                  message={`本次共 ${result.total} 条，成功 ${result.success} 条，失败 ${result.failed} 条`}
                  description="失败数据未写入数据库。请按下方原因修正 CSV 后重新上传。"
                />
                <Paragraph style={{ marginBottom: 0 }}>
                  <Text type="secondary">失败明细（行号为文件中的原始行，含表头行）：</Text>
                </Paragraph>
                <Table<ImportFailure>
                  rowKey="row"
                  size="small"
                  columns={failureColumns}
                  dataSource={result.failures}
                  pagination={false}
                  scroll={{ y: 320 }}
                />
              </Space>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
