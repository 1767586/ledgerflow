import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { AuthModule } from './modules/auth/auth.module';
import { BootstrapModule } from './modules/bootstrap/bootstrap.module';
import { UsersModule } from './modules/users/users.module';
import { AccountsModule } from './modules/accounts/accounts.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { TagsModule } from './modules/tags/tags.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { ReportsModule } from './modules/reports/reports.module';
import { BudgetsModule } from './modules/budgets/budgets.module';

/**
 * 根模块：阶段 3 装配认证 + 业务核心模块，全局注册 JwtAuthGuard。
 *
 *   - AuthModule：登录 / 刷新 / 登出 / 当前用户 / 改密
 *   - UsersModule：bcrypt 哈希、密码校验、密码修改
 *   - BootstrapModule：OnApplicationBootstrap 触发管理员自举
 *   - AccountsModule / CategoriesModule / TagsModule：账目表单所需最小读取/创建接口
 *   - TransactionsModule：账目 CRUD + 软删除 + 账户余额事务重算
 *   - ReportsModule：Dashboard 汇总 / 趋势 / 账户余额 / 分类占比
 *
 * 后续阶段追加：阶段 5：BudgetsModule、ImportsModule。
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
    AccountsModule,
    CategoriesModule,
    TagsModule,
    TransactionsModule,
    ReportsModule,
    BudgetsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
