/**
 * 账目接口（阶段 3 完整 CRUD）。
 *
 *   POST   /api/v1/transactions        → 新增（事务内写账 + 重算账户余额）
 *   GET    /api/v1/transactions        → 列表（分页 + 筛选 + 排序，返回 Paginated）
 *   GET    /api/v1/transactions/:id    → 详情（编辑回填）
 *   PATCH  /api/v1/transactions/:id    → 编辑（换账户时旧、新账户都重算）
 *   DELETE /api/v1/transactions/:id    → 软删（写 deletedAt 并从余额/报表排除）
 */

import { apiClient } from './client';
import type { Paginated, TransactionItem, TransactionSort, TransactionType } from './types';

/** 列表查询参数（与后端 QueryTransactionsDto 对齐，省略不传即可） */
export interface QueryTransactionsParams {
  page?: number;
  pageSize?: number;
  from?: string; // YYYY-MM-DD
  to?: string;
  type?: TransactionType;
  accountId?: number;
  categoryId?: number;
  tagIds?: number[];
  keyword?: string;
  minAmount?: number;
  maxAmount?: number;
  sort?: TransactionSort;
}

export interface TransactionPayload {
  type: TransactionType;
  /** 金额 > 0，至多两位小数 */
  amount: number;
  accountId: number;
  categoryId: number;
  date: string; // YYYY-MM-DD，<= 今天
  /** 传 null 表示清空备注（后端 @IsOptional 跳过 null） */
  note?: string | null;
  tagIds?: number[];
}

export type UpdateTransactionPayload = Partial<TransactionPayload>;

export const transactionApi = {
  async list(params?: QueryTransactionsParams): Promise<Paginated<TransactionItem>> {
    const { data } = await apiClient.get<Paginated<TransactionItem>>('/transactions', { params });
    return data;
  },

  async get(id: number): Promise<TransactionItem> {
    const { data } = await apiClient.get<TransactionItem>(`/transactions/${id}`);
    return data;
  },

  async create(payload: TransactionPayload): Promise<TransactionItem> {
    const { data } = await apiClient.post<TransactionItem>('/transactions', payload);
    return data;
  },

  async update(id: number, payload: UpdateTransactionPayload): Promise<TransactionItem> {
    const { data } = await apiClient.patch<TransactionItem>(`/transactions/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<{ deleted: boolean }> {
    const { data } = await apiClient.delete<{ deleted: boolean }>(`/transactions/${id}`);
    return data;
  },
};
