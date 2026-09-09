import { HttpException, HttpStatus } from '@nestjs/common';
import { BusinessCodeValue } from '../response/api-response.dto';

/**
 * 业务异常：携带业务错误码与可选 details（字段级错误）。
 *
 *   throw new BusinessException(BusinessCode.CATEGORY_TYPE_MISMATCH, '收入账目不能关联支出分类');
 *
 * 异常过滤器会把它转成统一信封：
 *
 *   { code: 42201, message: '收入账目不能关联支出分类', data: null, details?: [...] }
 */
export class BusinessException extends HttpException {
  constructor(code: BusinessCodeValue, message: string, details?: unknown) {
    super({ code, message, data: null, details }, HttpStatus.UNPROCESSABLE_ENTITY);
  }
}
