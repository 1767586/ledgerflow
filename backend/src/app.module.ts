import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { AuthModule } from './modules/auth/auth.module';
import { BootstrapModule } from './modules/bootstrap/bootstrap.module';
import { UsersModule } from './modules/users/users.module';

/**
 * 根模块：阶段 2 装配 Auth / Users / Bootstrap，全局注册 JwtAuthGuard。
 *
 *   - AuthModule：登录 / 刷新 / 登出 / 当前用户 / 改密
 *   - UsersModule：bcrypt 哈希、密码校验、密码修改
 *   - BootstrapModule：OnApplicationBootstrap 触发管理员自举
 *
 * 后续阶段将按领域模块追加：
 *   - 阶段 3：AccountsModule、CategoriesModule、TagsModule、TransactionsModule、ReportsModule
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
    UsersModule,
    AuthModule,
    BootstrapModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
