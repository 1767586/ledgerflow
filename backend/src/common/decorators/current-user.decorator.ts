import { ExecutionContext, createParamDecorator } from '@nestjs/common';

/**
 * 取当前用户（来自 JwtAuthGuard 注入到 request.user 的对象）。
 * 要求方法已使用 JwtAuthGuard（或更宽松的 AuthGuard('jwt-access')）。
 *
 * 用法：
 *   @UseGuards(JwtAuthGuard)
 *   @Get('me')
 *   me(@CurrentUser() user: { id: number; username: string }) { ... }
 */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<{ user?: unknown }>();
  return req.user;
});
