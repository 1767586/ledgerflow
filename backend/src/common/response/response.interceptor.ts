import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { ApiResponse, BusinessCode } from './api-response.dto';

/**
 * 全局成功响应拦截器：把所有 controller 返回值包成统一信封：
 *
 *   { code: 0, message: 'success', data: <original> }
 *
 * 注意：拦截器只处理 controller 的返回值；异常路径由 AllExceptionsFilter 负责。
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data: T) => ({
        code: BusinessCode.SUCCESS,
        message: 'success',
        data,
      })),
    );
  }
}
