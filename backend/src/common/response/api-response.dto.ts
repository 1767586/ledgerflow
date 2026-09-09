/**
 * 统一响应信封类型（REQUIREMENTS §8.2）：
 *
 *   {
 *     "code": 0,
 *     "message": "success",
 *     "data": { ... }
 *   }
 *
 * 成功响应 code=0；业务异常 / 参数错误 / 资源不存在等见 backend/src/common/exceptions/business.exception.ts。
 */
export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
}

/** 列表接口统一分页结构（REQUIREMENTS §8.2） */
export interface Paginated<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/** 业务错误码（REQUIREMENTS §8.2 + 阶段 2/3 扩展位） */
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
