/**
 * 数据导入 / 导出（阶段 5 P11）。
 *
 *   GET  /api/v1/transactions/template → 下载 CSV 模板（含表头，UTF-8 BOM）
 *   POST /api/v1/transactions/import    → 上传 CSV（multipart），返回 ImportResult
 *   GET  /api/v1/transactions/export    → 导出当前用户全部有效账目为 CSV（可选 from/to）
 *
 * template / export 为原始文件响应（不套统一信封，见后端 @RawResponse），
 * 经 axios `responseType: 'blob'` 取 Blob，再走 downloadBlob 触发浏览器保存。
 */

import { apiClient } from './client';
import type { ImportResult } from './types';

/** 触发浏览器下载一个 Blob 为指定文件名 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 生成带时间戳的文件名，如 transactions-export-20260910-140501.csv */
function stampFilename(prefix: string, ext: string): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(
    d.getHours(),
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${prefix}-${stamp}.${ext}`;
}

export interface ExportCsvParams {
  /** YYYY-MM-DD；省略导出全部 */
  from?: string;
  to?: string;
}

export const importExportApi = {
  /** 取 CSV 模板（原始 Blob） */
  async getTemplate(): Promise<Blob> {
    const { data } = await apiClient.get<Blob>('/transactions/template', {
      responseType: 'blob',
    });
    return data;
  },

  /** 下载导入模板 */
  async downloadTemplate(): Promise<void> {
    const blob = await importExportApi.getTemplate();
    downloadBlob(blob, 'transactions-template.csv');
  },

  /** 上传 CSV 并返回导入结果（全有或全无：任一行失败则整文件不写库） */
  async upload(file: File | Blob): Promise<ImportResult> {
    const form = new FormData();
    form.append('file', file);
    // Override the shared JSON default for this request only. The browser supplies the boundary.
    const { data } = await apiClient.post<ImportResult>('/transactions/import', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  /** 取导出的 CSV（原始 Blob） */
  async getExportCsv(params?: ExportCsvParams): Promise<Blob> {
    const { data } = await apiClient.get<Blob>('/transactions/export', {
      params: { format: 'csv', ...params },
      responseType: 'blob',
    });
    return data;
  },

  /** 下载导出的 CSV */
  async downloadExportCsv(params?: ExportCsvParams): Promise<void> {
    const blob = await importExportApi.getExportCsv(params);
    downloadBlob(blob, stampFilename('transactions-export', 'csv'));
  },
};
