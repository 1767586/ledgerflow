/**
 * 预算接口（阶段 5 P10）。
 *
 *   GET    /api/v1/budgets         → 按月预算列表（query month=YYYY-MM，缺省当月）
 *   POST   /api/v1/budgets         → 新增 / upsert（按 user+category+month 唯一，冲突更新金额）
 *   PATCH  /api/v1/budgets/:id     → 更新（可改分类 / 月份 / 金额）
 *   DELETE /api/v1/budgets/:id     → 硬删
 *   GET    /api/v1/budgets/status  → 该月预算执行状态（预算 vs 实际支出 + 使用率）
 *
 * 约束：预算只能绑定 type=EXPENSE 分类（INCOME / 不存在 → 422 BUDGET_CATEGORY_NOT_EXPENSE）。
 */

import { apiClient } from './client';
import type { BudgetItem, BudgetStatusItem } from './types';

/** 新增 / 更新预算载荷（month 为 YYYY-MM） */
export interface BudgetPayload {
  categoryId: number;
  /** YYYY-MM */
  month: string;
  /** 金额 > 0，至多两位小数 */
  amount: number;
}

export type UpdateBudgetPayload = Partial<BudgetPayload>;

export const budgetApi = {
  /** 按月列出当前用户预算（缺省当月） */
  async list(month?: string): Promise<BudgetItem[]> {
    const { data } = await apiClient.get<BudgetItem[]>('/budgets', {
      params: month ? { month } : {},
    });
    return data;
  },

  /** 该月预算执行状态（预算 vs 实际支出），用于进度条 / 颜色预警 */
  async status(month?: string): Promise<BudgetStatusItem[]> {
    const { data } = await apiClient.get<BudgetStatusItem[]>('/budgets/status', {
      params: month ? { month } : {},
    });
    return data;
  },

  /** 新增 / 保存预算（同分类同月重复保存会更新金额而非重复创建） */
  async upsert(payload: BudgetPayload): Promise<BudgetItem> {
    const { data } = await apiClient.post<BudgetItem>('/budgets', payload);
    return data;
  },

  async update(id: number, payload: UpdateBudgetPayload): Promise<BudgetItem> {
    const { data } = await apiClient.patch<BudgetItem>(`/budgets/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<{ deleted: boolean }> {
    const { data } = await apiClient.delete<{ deleted: boolean }>(`/budgets/${id}`);
    return data;
  },
};
