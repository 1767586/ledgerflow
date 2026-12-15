import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { ApiResponse, BusinessCode } from './api-response.dto';
import { RAW_RESPONSE_KEY } from '../decorators/raw-response.decorator';

/**
 * 全局成功响应拦截器：把所有 controller 返回值包成统一信封：
 *
 *   { code: 0, message: 'success', data: <original> }
 *
 * 注意：
 *   - 拦截器只处理 controller 的返回值；异常路径由 AllExceptionsFilter 负责。
 *   - 标记 @RawResponse() 的方法（如 CSV 模板 / 导出下载）跳过信封，直接返回原始响应体。
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T>> {
    const raw = Reflect.getMetadata(RAW_RESPONSE_KEY, context.getHandler());
    if (raw) return next.handle() as Observable<ApiResponse<T>>;
    return next.handle().pipe(
      map((data: T) => ({
        code: BusinessCode.SUCCESS,
        message: 'success',
        data,
      })),
    );
  }
}
