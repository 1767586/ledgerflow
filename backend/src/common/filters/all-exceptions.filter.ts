import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MulterError } from 'multer';
import { Request, Response } from 'express';
import { BusinessCode, BusinessCodeValue } from '../response/api-response.dto';

interface ErrorBody {
  code: BusinessCodeValue;
  message: string;
  data: null;
  details?: unknown;
}

/**
 * 全局异常过滤器：把所有异常转成统一信封（REQUIREMENTS §8.3）。
 *
 * 已知映射：
 * - HttpException → 沿用其 status，沿用 payload 中的 code/message；
 * - class-validator ValidationError → 40000 + details；
 * - Prisma 已知错误（P2002 唯一约束 / P2025 未找到 / P2003 外键约束）→ 40900 / 40400 / 40900；
 * - 其他 → 50000 + 通用文案（**不暴露堆栈、SQL、env**）。
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const body = this.buildBody(exception);
    const httpStatus = this.toHttpStatus(exception, body.code);

    if (httpStatus >= 500) {
      this.logger.error(
        `[${request.method} ${request.url}] code=${body.code} message=${body.message}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        `[${request.method} ${request.url}] code=${body.code} message=${body.message}`,
      );
    }

    response.status(httpStatus).json(body);
  }

  private buildBody(exception: unknown): ErrorBody {
    // 1. 业务异常（我们自己抛的）
    if (exception instanceof HttpException) {
      const resp = exception.getResponse();
      if (resp && typeof resp === 'object' && 'code' in resp && 'message' in resp) {
        const r = resp as { code?: number; message?: string; details?: unknown };
        return {
          code: (r.code as BusinessCodeValue) ?? BusinessCode.INTERNAL,
          message: r.message ?? exception.message,
          data: null,
          ...(r.details ? { details: r.details } : {}),
        };
      }
      return {
        code: this.mapHttpStatusToBusinessCode(exception.getStatus()),
        message: typeof resp === 'string' ? resp : exception.message,
        data: null,
      };
    }

    // 2. Prisma 已知错误
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          code: BusinessCode.CONFLICT,
          message: '资源唯一约束冲突',
          data: null,
        };
      }
      if (exception.code === 'P2025') {
        return {
          code: BusinessCode.NOT_FOUND,
          message: '资源不存在',
          data: null,
        };
      }
      if (exception.code === 'P2003') {
        return {
          code: BusinessCode.CONFLICT,
          message: '存在关联数据，无法删除',
          data: null,
        };
      }
    }

    // 3. multer 上传错误（大文件等）→ 400，而不是 500
    if (exception instanceof MulterError) {
      const message =
        exception.code === 'LIMIT_FILE_SIZE' ? '文件超出大小限制（≤10MB）' : '文件上传失败';
      return { code: BusinessCode.BAD_REQUEST, message, data: null };
    }

    // 4. 兜底
    return {
      code: BusinessCode.INTERNAL,
      message: '服务暂时不可用，请稍后重试',
      data: null,
    };
  }

  private toHttpStatus(exception: unknown, businessCode: BusinessCodeValue): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }
    if (businessCode === BusinessCode.NOT_FOUND) return HttpStatus.NOT_FOUND;
    if (businessCode === BusinessCode.CONFLICT) return HttpStatus.CONFLICT;
    if (businessCode === BusinessCode.BAD_REQUEST) return HttpStatus.BAD_REQUEST;
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private mapHttpStatusToBusinessCode(status: number): BusinessCodeValue {
    if (status === HttpStatus.BAD_REQUEST) return BusinessCode.BAD_REQUEST;
    if (status === HttpStatus.UNAUTHORIZED) return BusinessCode.UNAUTHORIZED;
    if (status === HttpStatus.FORBIDDEN) return BusinessCode.FORBIDDEN;
    if (status === HttpStatus.NOT_FOUND) return BusinessCode.NOT_FOUND;
    if (status === HttpStatus.CONFLICT) return BusinessCode.CONFLICT;
    if (status === HttpStatus.UNPROCESSABLE_ENTITY) return BusinessCode.BUSINESS_VALIDATION;
    return BusinessCode.INTERNAL;
  }
}
