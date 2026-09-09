import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

/**
 * 根模块：阶段 1 仅装配 Config / Prisma / Health。
 *
 * 后续阶段将按领域模块追加：
 *   - 阶段 2：AuthModule、UsersModule（JWT 双 Token + 管理员初始化）
 *   - 阶段 3：AccountsModule、CategoriesModule、TagsModule、TransactionsModule
 *   - 阶段 3：ReportsModule
 *   - 阶段 5：BudgetsModule、ImportsModule
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../.env'],
    }),
    PrismaModule,
    HealthModule,
  ],
})
export class AppModule {}
