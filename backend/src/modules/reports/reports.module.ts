import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

/**
 * 报表模块（阶段 3 Dashboard 核心接口）。
 * 仅实现首页所需的汇总/趋势/账户余额/分类占比；预算进度返回空（预算在阶段 5）。
 */
@Module({
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
