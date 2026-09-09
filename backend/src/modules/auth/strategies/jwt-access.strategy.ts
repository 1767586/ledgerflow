import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { BusinessCode } from '../../../common/response/api-response.dto';
import { UsersService } from '../../users/users.service';

/**
 * Access Token 的 JWT payload 形状。
 */
export interface JwtAccessPayload {
  sub: number; // userId
  username: string;
}

/**
 * Access Token 验证策略（passport-jwt）。
 *
 * 失败时由 JwtAuthGuard 统一处理：区分 40100（未带 token）与 40101（token 失效）。
 */
@Injectable()
export class JwtAccessStrategy extends PassportStrategy(Strategy, 'jwt-access') {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    const secret = config.get<string>('JWT_ACCESS_SECRET');
    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET is required');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  /**
   * Passport 把 validate 返回值挂到 request.user；这里返回 `{ id, username }`。
   * 若用户已不存在（极端情况，例如数据库被清空），返回 40101 触发前端 refresh。
   */
  async validate(payload: JwtAccessPayload): Promise<{ id: number; username: string }> {
    const user = await this.users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException({
        code: BusinessCode.ACCESS_TOKEN_EXPIRED,
        message: '登录已过期，请刷新后重试',
        data: null,
      });
    }
    return { id: user.id, username: user.username };
  }
}
