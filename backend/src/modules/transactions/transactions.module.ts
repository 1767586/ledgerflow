import { Module } from '@nestjs/common';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { TransactionsIoService } from './transactions-io.service';

/**
 * 账目模块（阶段 3 完整 CRUD + 软删除 + 账户余额事务重算；
 * 阶段 5 追加 CSV 导入 / 导出 / 模板：TransactionsIoService）。
 */
@Module({
  controllers: [TransactionsController],
  providers: [TransactionsService, TransactionsIoService],
})
export class TransactionsModule {}
