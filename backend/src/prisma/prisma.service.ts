import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Prisma 服务：阶段 1 仅暴露 client 实例供其他模块注入。
 *
 * **懒连接策略**：不主动在 `onModuleInit` 调用 `$connect()`，
 * 让 PrismaClient 在首次查询时才连接。这样在 `DATABASE_URL`
 * 暂未配置或 DB 暂时不可达时，Nest 进程仍能正常启动；
 * 调用方（如 `/health`）需自行在 try/catch 中处理连接失败。
 *
 * 后续阶段如需扩展（如日志中间件、soft delete 中间件）在此添加。
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    try {
      await this.$disconnect();
    } catch {
      // 关闭时连接已断也无妨，吞掉异常避免影响进程退出。
    }
  }
}