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
