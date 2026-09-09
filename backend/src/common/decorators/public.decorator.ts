import { SetMetadata } from '@nestjs/common';

/**
 * 标记路由为公开，跳过 JWT 守卫（REQUIREMENTS §6.3 公开接口白名单）。
 *
 * 公开白名单：
 *   - GET /health
 *   - POST /api/v1/auth/login
 *   - POST /api/v1/auth/refresh
 *   - GET /api/v1/docs
 *   - GET /api/v1/docs-json
 *
 * 用法：@Public() 打在 controller 方法或类上。
 */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);
