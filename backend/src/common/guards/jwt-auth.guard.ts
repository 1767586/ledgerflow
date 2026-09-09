import { ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { BusinessCode } from '../response/api-response.dto';

/**
 * 全局 JWT 守卫：
 *   - 由 `app.module.ts` 通过 `APP_GUARD` 注册为全局；
 *   - `@Public()` 标记的路由直接放行；
 *   - 错误码区分：
 *       40100 — 未提供 Access Token（未登录）；
 *       40101 — Access Token 失效或过期。
 *
 * 40103（Refresh Token 失效）由 `/auth/refresh` 在 service 内部抛
 * BusinessException，由过滤器统一包装为 HTTP 401 + envelope。
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt-access') {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }

  /**
   * 覆盖默认错误处理：区分"未带 token"与"token 失效"。
   */
  handleRequest<TUser = unknown>(
    err: Error | null,
    user: TUser | false,
    info: unknown,
    context: ExecutionContext,
  ): TUser {
    if (user && !err) {
      return user;
    }
    const req = context.switchToHttp().getRequest<{ headers: { authorization?: string } }>();
    const hasAuthHeader = Boolean(req.headers.authorization);

    if (!hasAuthHeader) {
      throw new UnauthorizedException({
        code: BusinessCode.UNAUTHORIZED,
        message: '未登录',
        data: null,
      });
    }

    // token 存在但验证失败 → 40101，触发前端自动 refresh
    this.logger.debug(`jwt validation failed: ${(info as Error)?.message ?? err?.message}`);
    throw new UnauthorizedException({
      code: BusinessCode.ACCESS_TOKEN_EXPIRED,
      message: '登录已过期，请刷新后重试',
      data: null,
    });
  }
}
