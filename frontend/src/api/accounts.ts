/**
 * 账户接口（管理页完整集）。
 *
 *   GET    /api/v1/accounts                    → 启用账户列表（账目表单下拉）
 *   GET    /api/v1/accounts?includeDisabled=true → 含停用全量（管理页）
 *   POST   /api/v1/accounts                    → 新建账户
 *   GET    /api/v1/accounts/:id                → 详情（编辑回填）
 *   PATCH  /api/v1/accounts/:id                → 编辑（改 initialBalance 触发余额重算）
 *   DELETE /api/v1/accounts/:id                → 删除（引用→停用 mode=disabled / 无引用→硬删 mode=hard）
 *   POST   /api/v1/accounts/:id/recalculate    → 重算单个账户余额
 *   POST   /api/v1/accounts/recalculate-all    → 重算全部账户余额
 *
 * 注意：Dashboard 的账户余额卡统一走 GET /reports/account-balances；余额字段为两位小数字符串。
 */

import { apiClient } from './client';
import type { Account, AccountType, DeleteResult } from './types';

export interface CreateAccountPayload {
  name: string;
  type: AccountType;
  initialBalance: number;
  note?: string;
}

export interface UpdateAccountPayload {
  name?: string;
  type?: AccountType;
  initialBalance?: number;
  note?: string | null;
  enabled?: boolean;
}

export const accountApi = {
  /** 启用账户列表（账目表单下拉；不含停用项） */
  async list(): Promise<Account[]> {
    const { data } = await apiClient.get<Account[]>('/accounts');
    return data;
  },

  /** 全量列表（含停用项，管理页用） */
  async listAll(): Promise<Account[]> {
    const { data } = await apiClient.get<Account[]>('/accounts', {
      params: { includeDisabled: true },
    });
    return data;
  },

  async create(payload: CreateAccountPayload): Promise<Account> {
    const { data } = await apiClient.post<Account>('/accounts', payload);
    return data;
  },

  async get(id: number): Promise<Account> {
    const { data } = await apiClient.get<Account>(`/accounts/${id}`);
    return data;
  },

  async update(id: number, payload: UpdateAccountPayload): Promise<Account> {
    const { data } = await apiClient.patch<Account>(`/accounts/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<DeleteResult> {
    const { data } = await apiClient.delete<DeleteResult>(`/accounts/${id}`);
    return data;
  },

  /** 重算单个账户余额，返回 { id, currentBalance } */
  async recalculate(id: number): Promise<{ id: number; currentBalance: string }> {
    const { data } = await apiClient.post<{ id: number; currentBalance: string }>(
      `/accounts/${id}/recalculate`,
    );
    return data;
  },

  /** 重算全部账户余额，返回 { updated } */
  async recalculateAll(): Promise<{ updated: number }> {
    const { data } = await apiClient.post<{ updated: number }>('/accounts/recalculate-all');
    return data;
  },
};
