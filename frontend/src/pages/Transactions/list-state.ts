import type { TransactionSort, TransactionType } from '../../api/types';
import type { TimePreset } from '../../constants/ledger';

/**
 * 账目列表筛选状态（会话内保留：sessionStorage）。
 * 时间预设（含自定义区间）/ 类型 / 账户 / 分类 / 标签 / 关键字 / 金额区间 + 排序 + 分页。
 */
export interface TxListState {
  preset: TimePreset;
  /** preset === 'custom' 时生效：显式起止（YYYY-MM-DD） */
  from?: string;
  to?: string;
  type?: TransactionType;
  accountId?: number;
  categoryId?: number;
  tagIds?: number[];
  keyword?: string;
  minAmount?: number;
  maxAmount?: number;
  sort: TransactionSort;
  page: number;
  pageSize: number;
}

const STORAGE_KEY = 'ledgerflow.tx.list.v1';

/** 默认值：本月、日期降序、每页 20 */
export const DEFAULT_TX_STATE: TxListState = {
  preset: 'month',
  sort: 'date_desc',
  page: 1,
  pageSize: 20,
};

export function loadTxState(): TxListState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_TX_STATE, ...(JSON.parse(raw) as Partial<TxListState>) };
  } catch {
    /* 忽略损坏的会话状态 */
  }
  return { ...DEFAULT_TX_STATE };
}

export function saveTxState(state: TxListState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* 忽略存储失败 */
  }
}
