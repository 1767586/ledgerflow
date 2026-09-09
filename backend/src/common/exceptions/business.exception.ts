import { HttpException, HttpStatus } from '@nestjs/common';
import { BusinessCode, BusinessCodeValue } from '../response/api-response.dto';

/**
 * 业务异常：携带业务错误码、可选 details（字段级错误）与显式 HTTP 状态。
 *
 *   throw new BusinessException(BusinessCode.CATEGORY_TYPE_MISMATCH, '收入账目不能关联支出分类');
 *
 * 异常过滤器会把它转成统一信封：
 *
 *   { code: 42201, message: '收入账目不能关联支出分类', data: null, details?: [...] }
 *
 * HTTP 状态由传入的 `httpStatus` 决定；默认 `UNPROCESSABLE_ENTITY (422)`。
 * 401xx 业务码应传 `HttpStatus.UNAUTHORIZED (401)` 以满足需求 §8.2 表。
 */
export class BusinessException extends HttpException {
  constructor(
    code: BusinessCodeValue,
    message: string,
    details?: unknown,
    httpStatus: HttpStatus = HttpStatus.UNPROCESSABLE_ENTITY,
  ) {
    super({ code, message, data: null, details }, httpStatus);
  }
}

/** 业务码 → 推荐 HTTP 状态的快捷辅助（仅供未显式传参时使用） */
export function defaultHttpStatusForCode(code: BusinessCodeValue): HttpStatus {
  if (code === BusinessCode.UNAUTHORIZED) return HttpStatus.UNAUTHORIZED;
  if (code === BusinessCode.ACCESS_TOKEN_EXPIRED) return HttpStatus.UNAUTHORIZED;
  if (code === BusinessCode.REFRESH_TOKEN_INVALID) return HttpStatus.UNAUTHORIZED;
  if (code === BusinessCode.NOT_FOUND) return HttpStatus.NOT_FOUND;
  if (code === BusinessCode.FORBIDDEN) return HttpStatus.FORBIDDEN;
  if (code === BusinessCode.CONFLICT) return HttpStatus.CONFLICT;
  if (code === BusinessCode.BAD_REQUEST) return HttpStatus.BAD_REQUEST;
  return HttpStatus.UNPROCESSABLE_ENTITY;
}
