import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { MONTH_RE } from './create-budget.dto';

/** 预算按月查询（缺省当月）。 */
export class QueryBudgetsDto {
  @ApiPropertyOptional({ example: '2026-09', description: '预算月份 YYYY-MM，缺省当月' })
  @IsOptional()
  @Matches(MONTH_RE, { message: 'month 格式须为 YYYY-MM' })
  month?: string;
}
