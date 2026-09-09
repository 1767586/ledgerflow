import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

type DbStatus = 'ok' | 'down' | 'unknown';

interface HealthPayload {
  status: 'ok' | 'degraded';
  uptime: number;
  timestamp: string;
  db: DbStatus;
}

/**
 * 健康检查端点。位于根路径 `/health`，**不**在 `/api/v1` 前缀下。
 *
 * 行为约定（REQUIREMENTS §2.5 / Z.3 建议）：
 * - 进程在线 → 始终返回 HTTP 200；
 * - 同时探测数据库可达性：在 ~1.5 s 超时内执行 `SELECT 1`；
 * - 数据库不可达时 db='down'，但 HTTP 仍返回 200（liveness 优先），
 *   调用方通过 db 字段判断就绪（readiness）状态。
 */
@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: '健康检查', description: '返回服务运行时间与数据库可达性' })
  async check(): Promise<HealthPayload> {
    const db = await this.probeDb();
    return {
      status: db === 'down' ? 'degraded' : 'ok',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      db,
    };
  }

  private async probeDb(): Promise<DbStatus> {
    if (!process.env.DATABASE_URL) {
      return 'unknown';
    }
    try {
      // Prisma `$queryRaw` 必须使用标签模板（Prisma.sql`...`），带 1.5 s 超时避免挂起。
      const timeout = new Promise<'down'>((resolve) => setTimeout(() => resolve('down'), 1500));
      const query = this.prisma.$queryRaw(Prisma.sql`SELECT 1`).then(() => 'ok' as const);
      return await Promise.race([query, timeout]);
    } catch {
      return 'down';
    }
  }
}
