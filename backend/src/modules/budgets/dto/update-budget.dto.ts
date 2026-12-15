import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';
import { MONTH_RE } from './create-budget.dto';

/**
 * 更新预算请求（REQUIREMENTS §8.4.7）。全部可选：只更新传入字段。
 * 变更 categoryId / month 时，若目标组合与另一条预算冲突 → 409。
 */
export class UpdateBudgetDto {
  @ApiPropertyOptional({ example: 2, description: '支出分类 id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiPropertyOptional({ example: '2026-10', description: '预算月份 YYYY-MM' })
  @IsOptional()
  @Matches(MONTH_RE, { message: 'month 格式须为 YYYY-MM' })
  month?: string;

  @ApiPropertyOptional({ example: 2500, description: '月预算金额（元），> 0' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  amount?: number;
}
