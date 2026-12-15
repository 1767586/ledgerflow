/**
 * 报表接口（阶段 3 Dashboard 核心 4 项）。
 *
 *   GET /reports/summary            → 本月/区间收支汇总
 *   GET /reports/trend              → 最近 30 天（或自定义区间）逐日收支
 *   GET /reports/account-balances   → 各账户余额（Dashboard 账户余额卡统一数据源）
 *   GET /reports/top-categories     → Top N 支出分类（默认本月支出 Top5）
 *   GET /reports/category-breakdown → 支出分类金额 + 占比（饼图）
 */

import { apiClient } from './client';
import type {
  AccountBalance,
  CategoryBreakdownItem,
  CategoryStat,
  MonthlySummary,
  TransactionType,
  TrendPoint,
} from './types';

export interface ReportRangeParams {
  /** YYYY-MM-DD */
  from?: string;
  to?: string;
  type?: TransactionType;
  limit?: number;
}

export const reportApi = {
  async summary(params?: ReportRangeParams): Promise<MonthlySummary> {
    const { data } = await apiClient.get<MonthlySummary>('/reports/summary', { params });
    return data;
  },

  async trend(params?: ReportRangeParams): Promise<TrendPoint[]> {
    const { data } = await apiClient.get<TrendPoint[]>('/reports/trend', { params });
    return data;
  },

  /** Dashboard 账户余额卡（统一用本数据源，不用 /accounts） */
  async accountBalances(): Promise<AccountBalance[]> {
    const { data } = await apiClient.get<AccountBalance[]>('/reports/account-balances');
    return data;
  },

  async topCategories(params?: ReportRangeParams): Promise<CategoryStat[]> {
    const { data } = await apiClient.get<CategoryStat[]>('/reports/top-categories', { params });
    return data;
  },

  async categoryBreakdown(params?: ReportRangeParams): Promise<CategoryBreakdownItem[]> {
    const { data } = await apiClient.get<CategoryBreakdownItem[]>('/reports/category-breakdown', {
      params,
    });
    return data;
  },
};
