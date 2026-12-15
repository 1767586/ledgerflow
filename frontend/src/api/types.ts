/**
 * 统一响应信封类型（与后端 src/common/response/api-response.dto.ts 对应）。
 *
 *   { code: 0, message: 'success', data: T }
 */
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

/** 后端业务错误码（同步自 backend/src/common/response/api-response.dto.ts） */
export const BusinessCode = {
  SUCCESS: 0,
  BAD_REQUEST: 40000,
  UNAUTHORIZED: 40100,
  ACCESS_TOKEN_EXPIRED: 40101,
  REFRESH_TOKEN_INVALID: 40103,
  FORBIDDEN: 40300,
  NOT_FOUND: 40400,
  CONFLICT: 40900,
  BUSINESS_VALIDATION: 42200,
  CATEGORY_TYPE_MISMATCH: 42201,
  BUDGET_CATEGORY_NOT_EXPENSE: 42202,
  CATEGORY_NAME_CONFLICT: 42203,
  INTERNAL: 50000,
} as const;

export type BusinessCodeValue = (typeof BusinessCode)[keyof typeof BusinessCode];

/** 列表分页（与后端一致） */
export interface Paginated<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/** 阶段 2 占位：Access Token 仅保存在内存（Zustand store），不写 localStorage / cookie */
export interface AuthState {
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
}

// ============================================================
// 阶段 3 业务域类型（与后端 Prisma enum / DTO / service 对齐）
// ============================================================

/** 枚举值：与后端 Prisma enum 字符串一致 */
export type AccountType = 'CASH' | 'BANK_CARD' | 'E_WALLET' | 'CREDIT_CARD';
export type CategoryType = 'INCOME' | 'EXPENSE';
export type TransactionType = 'INCOME' | 'EXPENSE';

/** 账目列表排序键（与后端 QueryTransactionsDto.sort 对齐） */
export type TransactionSort = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

/**
 * 金额约定：后端统一输出"两位小数字符串"（如 "123.45"）。
 * 前端展示时格式化；图表需 number 时仅在图表数据适配层局部 Number(value)。
 */
export interface Account {
  id: number;
  name: string;
  type: AccountType;
  initialBalance: string;
  currentBalance: string;
  note: string | null;
  enabled: boolean;
}

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  parentId: number | null;
  system: boolean;
  enabled: boolean;
  sortOrder: number;
}

/** 分类树节点（GET /categories/tree 返回，管理页展示用；叶子 children 为空数组） */
export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[];
}

/** 删除 / 停用结果（mode 供前端提示） */
export interface DeleteResult {
  deleted: true;
  mode: 'hard' | 'disabled';
}

export interface Tag {
  id: number;
  name: string;
  enabled: boolean;
}

/** 单笔账目（GET /transactions 返回项） */
export interface TransactionItem {
  id: number;
  type: TransactionType;
  amount: string;
  /** YYYY-MM-DD */
  date: string;
  note: string | null;
  accountId: number;
  accountName: string;
  categoryId: number;
  categoryName: string;
  categoryType: CategoryType;
  tags: { id: number; name: string }[];
  createdAt: string;
  updatedAt: string;
}

/** 报表：本月收支汇总（GET /reports/summary） */
export interface MonthlySummary {
  income: string;
  expense: string;
  balance: string;
}

/** 报表：各账户余额（GET /reports/account-balances） */
export interface AccountBalance {
  id: number;
  name: string;
  type: AccountType;
  currentBalance: string;
  enabled: boolean;
}

/** 报表：按日收支趋势点（GET /reports/trend） */
export interface TrendPoint {
  date: string;
  income: string;
  expense: string;
}

/** 报表：分类金额项（Top N / 占比共用） */
export interface CategoryStat {
  categoryId: number;
  name: string;
  amount: string;
}

/** 报表：分类占比（GET /reports/category-breakdown） */
export interface CategoryBreakdownItem extends CategoryStat {
  percentage: number;
}

// ============================================================
// 阶段 5 域类型：预算管理（P10）/ 数据导入导出（P11）
// ============================================================

/** 预算行（GET /budgets，POST /budgets，PATCH /budgets/:id） */
export interface BudgetItem {
  id: number;
  categoryId: number;
  categoryName: string;
  /** 预算金额，两位小数字符串 */
  amount: string;
  /** YYYY-MM */
  month: string;
}

/** 预算执行状态项（GET /budgets/status） */
export interface BudgetStatusItem {
  categoryId: number;
  categoryName: string;
  /** 预算金额 */
  amount: string;
  /** 该月实际支出 */
  spent: string;
  /** 使用率（0~100+，保留一位小数；≥100 表示超支） */
  percentage: number;
}

/** CSV 导入单行失败原因（row 为文件内原始行号，含表头行） */
export interface ImportFailure {
  row: number;
  reason: string;
}

/** CSV 导入结果（POST /transactions/import；任一行失败则整文件不写库） */
export interface ImportResult {
  total: number;
  success: number;
  failed: number;
  failures: ImportFailure[];
  message?: string;
}
