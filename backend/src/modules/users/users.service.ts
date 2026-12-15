import { Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';

const BCRYPT_COST = 10; // REQUIREMENTS §10 安全：bcrypt cost >= 10

export interface SafeUser {
  id: number;
  username: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** 把 User 转成不含 passwordHash 的安全对象 */
  toSafe(user: { id: number; username: string; createdAt: Date; updatedAt: Date }): SafeUser {
    return {
      id: user.id,
      username: user.username,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  count(): Promise<number> {
    return this.prisma.user.count();
  }

  findById(id: number) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByUsername(username: string) {
    return this.prisma.user.findUnique({ where: { username } });
  }

  /** 生成密码哈希（首次设置与 CLI 创建共用同一套 bcrypt 参数） */
  async hashPassword(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, BCRYPT_COST);
  }

  /** 创建管理员（CLI 初始化使用） */
  async create(username: string, plainPassword: string): Promise<SafeUser> {
    const passwordHash = await this.hashPassword(plainPassword);
    const user = await this.prisma.user.create({
      data: { username, passwordHash },
    });
    return this.toSafe(user);
  }

  /** 校验密码 */
  async verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, passwordHash);
  }

  /** 修改密码（同时撤销该用户全部 Refresh Token） */
  async changePassword(userId: number, newPlainPassword: string): Promise<void> {
    const passwordHash = await bcrypt.hash(newPlainPassword, BCRYPT_COST);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revoked: false },
        data: { revoked: true },
      }),
    ]);
    this.logger.log(`password changed for userId=${userId}, all refresh tokens revoked`);
  }
}
