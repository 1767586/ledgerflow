import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';

/**
 * 账户模块（阶段 3 最小接口）。
 * 仅提供账目编辑器所需：启用账户下拉（列表）+ 快捷创建账户。
 * 账户管理（编辑/停用/删除/重算）留待管理页阶段。
 */
@Module({
  controllers: [AccountsController],
  providers: [AccountsService],
})
export class AccountsModule {}
