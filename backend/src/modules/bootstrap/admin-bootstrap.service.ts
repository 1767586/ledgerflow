import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { seedCategoriesForUser } from './categories.seed';

/**
 * 启动期管理员自举（REQUIREMENTS §6.1）。
 *
 * 触发时机：NestJS `onApplicationBootstrap`，依赖全部初始化完成后。
 *
 * 行为：
 *   1. 查询 users 表；
 *   2. 若已有任意管理员 → 仅日志记录，**不重复创建**；
 *   3. 若无管理员：
 *      - ADMIN_USERNAME + ADMIN_PASSWORD 都存在且合法 → bcrypt 创建管理员；
 *        创建成功后立即调用 `seedCategoriesForUser` 幂等写入 16 个预置分类；
 *      - 否则仅打印提示，**不**抛错退出（避免 DB 暂时不可达时无法启动）。
 *
 * 安全约束：
 *   - 密码仅 bcrypt 哈希后入库；
 *   - 任何日志**不输出明文密码 / Token / DB 密码 / env 内容**。
 */
@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.run();
    } catch (err) {
      this.logger.error(`admin bootstrap failed: ${(err as Error).message}`, (err as Error).stack);
      // 不抛错：DB 不可达或临时错误不应阻止进程启动；
      // 用户可通过 CLI `npm run init:admin` 重试。
    }
  }

  /** 暴露给 CLI（scripts/init-admin.ts）复用 */
  async run(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      this.logger.warn('DATABASE_URL not set; skipping admin bootstrap');
      return;
    }
    const count = await this.users.count();
    if (count > 0) {
      this.logger.log(`admin bootstrap: ${count} user(s) exist, skip`);
      return;
    }
    const username = this.config.get<string>('ADMIN_USERNAME');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!username || !password) {
      this.logger.log(
        'admin bootstrap: no users and ADMIN_USERNAME/ADMIN_PASSWORD not set; run `npm run init:admin` to create one',
      );
      return;
    }
    // 合法性校验（与 LoginDto 一致；不写日志）
    if (!/^[a-zA-Z0-9_.-]{4,32}$/.test(username) || password.length < 8 || password.length > 128) {
      this.logger.warn(
        'admin bootstrap: ADMIN_USERNAME / ADMIN_PASSWORD not valid (username 4-32 [a-zA-Z0-9_.-], password 8-128); skipping',
      );
      return;
    }
    const safe = await this.users.create(username, password);
    const summary = await seedCategoriesForUser(this.prisma, safe.id);
    this.logger.log(
      `admin bootstrap: created user id=${safe.id} username=${username}; categories inserted=${summary.inserted} skipped=${summary.skipped}`,
    );
  }
}
