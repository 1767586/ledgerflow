import type { AccountType, CategoryType, TransactionSort, TransactionType } from '../api/types';

/** 下拉选项与中文标签（单一来源，列表 / 表单 / 首页共用） */
export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  CASH: '现金',
  BANK_CARD: '银行卡',
  E_WALLET: '电子钱包',
  CREDIT_CARD: '信用卡',
};

export const CATEGORY_TYPE_LABEL: Record<CategoryType, string> = {
  INCOME: '收入',
  EXPENSE: '支出',
};

export const TRANSACTION_TYPE_LABEL: Record<TransactionType, string> = {
  INCOME: '收入',
  EXPENSE: '支出',
};

export const ACCOUNT_TYPE_OPTIONS = (Object.keys(ACCOUNT_TYPE_LABEL) as AccountType[]).map(
  (value) => ({ value, label: ACCOUNT_TYPE_LABEL[value] }),
);

export const CATEGORY_TYPE_OPTIONS = (Object.keys(CATEGORY_TYPE_LABEL) as CategoryType[]).map(
  (value) => ({ value, label: CATEGORY_TYPE_LABEL[value] }),
);

export const TRANSACTION_TYPE_OPTIONS = (
  Object.keys(TRANSACTION_TYPE_LABEL) as TransactionType[]
).map((value) => ({ value, label: TRANSACTION_TYPE_LABEL[value] }));

export const SORT_LABEL: Record<TransactionSort, string> = {
  date_desc: '日期 新→旧',
  date_asc: '日期 旧→新',
  amount_desc: '金额 高→低',
  amount_asc: '金额 低→高',
};

export const SORT_OPTIONS = (Object.keys(SORT_LABEL) as TransactionSort[]).map((value) => ({
  value,
  label: SORT_LABEL[value],
}));

/** 时间预设：返回区间字符串（dayjs 计算）。all 表示不限；custom 需要显式 from/to。 */
export type TimePreset = 'today' | '7d' | '30d' | 'month' | 'custom' | 'all';

export const TIME_PRESET_LABEL: Record<TimePreset, string> = {
  today: '今天',
  '7d': '近 7 天',
  '30d': '近 30 天',
  month: '本月',
  custom: '自定义',
  all: '全部',
};

export const TIME_PRESET_OPTIONS = (Object.keys(TIME_PRESET_LABEL) as TimePreset[]).map(
  (value) => ({ value, label: TIME_PRESET_LABEL[value] }),
);
