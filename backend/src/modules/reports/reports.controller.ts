import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { QueryReportsDto } from './dto/query-reports.dto';
import { ReportsService } from './reports.service';

/**
 * 报表接口（阶段 3 Dashboard 核心 4 项）。
 * 全局 JwtAuthGuard 已兜底鉴权。所有统计均排除软删账目。
 */
@ApiTags('reports')
@ApiBearerAuth('access-token')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('summary')
  @ApiOperation({
    summary: '月度收支汇总',
    description: '默认本月收入/支出/结余；可传 from/to 自定义',
  })
  summary(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryReportsDto) {
    return this.reports.summary(user.id, query);
  }

  @Get('trend')
  @ApiOperation({
    summary: '收支趋势',
    description: '默认最近 30 天逐日收支；可传 from/to 自定义区间',
  })
  trend(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryReportsDto) {
    return this.reports.trend(user.id, query);
  }

  @Get('account-balances')
  @ApiOperation({ summary: '各账户余额', description: '返回当前用户全部账户及其 currentBalance' })
  accountBalances(@CurrentUser() user: { id: number; username: string }) {
    return this.reports.accountBalances(user.id);
  }

  @Get('top-categories')
  @ApiOperation({
    summary: 'Top N 分类支出',
    description: '默认本月的支出 Top 5（type=EXPENSE），可传 limit/type/from/to',
  })
  topCategories(
    @CurrentUser() user: { id: number; username: string },
    @Query() query: QueryReportsDto,
  ) {
    return this.reports.topCategories(user.id, query);
  }

  @Get('category-breakdown')
  @ApiOperation({
    summary: '分类占比',
    description: '默认本月的支出分类金额及占比（type=EXPENSE），可传 type/from/to',
  })
  categoryBreakdown(
    @CurrentUser() user: { id: number; username: string },
    @Query() query: QueryReportsDto,
  ) {
    return this.reports.categoryBreakdown(user.id, query);
  }

  @Get('budget-progress')
  @ApiOperation({ summary: '预算执行进度', description: '第一阶段返回空数组（预算业务在阶段 5）' })
  budgetProgress(@CurrentUser() user: { id: number; username: string }) {
    return this.reports.budgetProgress(user.id);
  }
}
