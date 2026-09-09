import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { CookieOptions, Request, Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessCode, BusinessCodeValue } from '../../common/response/api-response.dto';
import { BusinessException } from '../../common/exceptions/business.exception';
import { UsersService } from '../users/users.service';
import { JwtAccessPayload } from './strategies/jwt-access.strategy';

export const REFRESH_COOKIE_NAME = 'refresh_token';

export interface LoginResult {
  accessToken: string;
  expiresIn: number;
  user: { id: number; username: string };
}

export interface RefreshResult {
  accessToken: string;
  expiresIn: number;
}

interface AccessTtlInfo {
  /** 剩余秒数 */
  expiresIn: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // ============================================================
  // Cookie 配置
  // ============================================================

  private get refreshCookieOptions(): CookieOptions {
    const ttl = this.config.get<string>('JWT_REFRESH_TTL', '7d');
    const secure = this.config.get<string>('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: this.parseTtlMs(ttl),
    };
  }

  private get accessTtl(): string {
    return this.config.get<string>('JWT_ACCESS_TTL', '1h');
  }

  private get refreshTtl(): string {
    return this.config.get<string>('JWT_REFRESH_TTL', '7d');
  }

  private parseTtlMs(ttl: string): number {
    // 简易支持：30s / 15m / 1h / 7d
    const m = /^(\d+)([smhd])$/.exec(ttl.trim());
    if (!m) return 7 * 24 * 60 * 60 * 1000;
    const n = Number(m[1]);
    switch (m[2]) {
      case 's':
        return n * 1000;
      case 'm':
        return n * 60 * 1000;
      case 'h':
        return n * 60 * 60 * 1000;
      case 'd':
        return n * 24 * 60 * 60 * 1000;
      default:
        return 7 * 24 * 60 * 60 * 1000;
    }
  }

  private expiresInSeconds(ttl: string): number {
    return Math.floor(this.parseTtlMs(ttl) / 1000);
  }

  // ============================================================
  // Token 工具
  // ============================================================

  private signAccessToken(
    userId: number,
    username: string,
  ): { token: string; info: AccessTtlInfo } {
    const payload: JwtAccessPayload = { sub: userId, username };
    const token = this.jwt.sign(payload, {
      secret: this.config.get<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.accessTtl,
    });
    return { token, info: { expiresIn: this.expiresInSeconds(this.accessTtl) } };
  }

  private generateRefreshToken(): { raw: string; hash: string } {
    const raw = randomBytes(32).toString('hex');
    const hash = createHash('sha256').update(raw).digest('hex');
    return { raw, hash };
  }

  private hashRefreshToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  private setRefreshCookie(res: Response, raw: string): void {
    res.cookie(REFRESH_COOKIE_NAME, raw, this.refreshCookieOptions);
  }

  private clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/' });
  }

  // ============================================================
  // 登录 / 刷新 / 退出 / 当前用户 / 改密
  // ============================================================

  async login(username: string, plainPassword: string, res: Response): Promise<LoginResult> {
    const user = await this.users.findByUsername(username);
    // 不区分用户名不存在 / 密码错误，统一返回"凭据无效"以防枚举
    if (!user) {
      this.logger.warn(`login failed: user not found username=${username}`);
      throw new BusinessException(
        BusinessCode.UNAUTHORIZED as BusinessCodeValue,
        '用户名或密码错误',
        undefined,
        HttpStatus.UNAUTHORIZED,
      );
    }
    const ok = await this.users.verifyPassword(plainPassword, user.passwordHash);
    if (!ok) {
      this.logger.warn(`login failed: bad password username=${username}`);
      throw new BusinessException(
        BusinessCode.UNAUTHORIZED as BusinessCodeValue,
        '用户名或密码错误',
        undefined,
        HttpStatus.UNAUTHORIZED,
      );
    }

    const { raw, hash } = this.generateRefreshToken();
    const expiresAt = new Date(Date.now() + this.parseTtlMs(this.refreshTtl));

    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: hash, expiresAt },
    });

    const { token: accessToken, info } = this.signAccessToken(user.id, user.username);
    this.setRefreshCookie(res, raw);

    this.logger.log(`login ok: userId=${user.id} username=${username}`);
    return {
      accessToken,
      expiresIn: info.expiresIn,
      user: { id: user.id, username: user.username },
    };
  }

  async refresh(req: Request, res: Response): Promise<RefreshResult> {
    const raw = (req as Request & { cookies?: Record<string, string> }).cookies?.[
      REFRESH_COOKIE_NAME
    ];
    if (!raw) {
      throw new BusinessException(
        BusinessCode.REFRESH_TOKEN_INVALID as BusinessCodeValue,
        '会话已过期，请重新登录',
        undefined,
        HttpStatus.UNAUTHORIZED,
      );
    }
    const hash = this.hashRefreshToken(raw);
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } });
    if (!existing || existing.revoked || existing.expiresAt < new Date()) {
      throw new BusinessException(
        BusinessCode.REFRESH_TOKEN_INVALID as BusinessCodeValue,
        '会话已过期，请重新登录',
        undefined,
        HttpStatus.UNAUTHORIZED,
      );
    }

    // 轮换：撤销旧、签新
    const user = await this.users.findById(existing.userId);
    if (!user) {
      throw new BusinessException(
        BusinessCode.REFRESH_TOKEN_INVALID as BusinessCodeValue,
        '会话已过期，请重新登录',
        undefined,
        HttpStatus.UNAUTHORIZED,
      );
    }

    const { raw: newRaw, hash: newHash } = this.generateRefreshToken();
    const newExpiresAt = new Date(Date.now() + this.parseTtlMs(this.refreshTtl));

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revoked: true },
      }),
      this.prisma.refreshToken.create({
        data: { userId: user.id, tokenHash: newHash, expiresAt: newExpiresAt },
      }),
    ]);

    const { token: accessToken, info } = this.signAccessToken(user.id, user.username);
    this.setRefreshCookie(res, newRaw);

    this.logger.log(`refresh ok: userId=${user.id} (rotated)`);
    return { accessToken, expiresIn: info.expiresIn };
  }

  async logout(req: Request, res: Response): Promise<void> {
    const raw = (req as Request & { cookies?: Record<string, string> }).cookies?.[
      REFRESH_COOKIE_NAME
    ];
    if (raw) {
      const hash = this.hashRefreshToken(raw);
      await this.prisma.refreshToken
        .updateMany({ where: { tokenHash: hash, revoked: false }, data: { revoked: true } })
        .catch((err: unknown) => {
          // 已撤销的 token 再 updateMany 抛错不影响退出流程
          this.logger.warn(`logout token revoke warn: ${(err as Error).message}`);
        });
    }
    this.clearRefreshCookie(res);
    this.logger.log('logout ok');
  }

  async me(userId: number) {
    const user = await this.users.findById(userId);
    if (!user) {
      // 不应发生；如发生则按 404 处理（避免泄漏）
      throw new BusinessException(
        BusinessCode.NOT_FOUND as BusinessCodeValue,
        '用户不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.users.toSafe(user);
  }

  async changePassword(userId: number, oldPassword: string, newPassword: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND as BusinessCodeValue,
        '用户不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    const ok = await this.users.verifyPassword(oldPassword, user.passwordHash);
    if (!ok) {
      throw new BusinessException(
        BusinessCode.UNAUTHORIZED as BusinessCodeValue,
        '当前密码不正确',
        undefined,
        HttpStatus.UNAUTHORIZED,
      );
    }
    if (oldPassword === newPassword) {
      throw new BusinessException(
        BusinessCode.BUSINESS_VALIDATION as BusinessCodeValue,
        '新密码不能与旧密码相同',
      );
    }
    await this.users.changePassword(userId, newPassword);
  }
}
