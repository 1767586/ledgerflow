import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, Matches, Max, Min } from 'class-validator';

/** YYYY-MM（月预算 key，如 "2026-09"） */
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * 创建/upsert 预算请求（REQUIREMENTS §8.4.7）。
 *   - categoryId 必须是当前用户 type=EXPENSE 的分类（INCOME/不存在/软删 → 422 BUDGET_CATEGORY_NOT_EXPENSE）；
 *   - month 格式 YYYY-MM；
 *   - amount 0.01 ~ 9999999999.99，至多两位小数。
 */
export class CreateBudgetDto {
  @ApiProperty({ example: 1, description: '支出分类 id' })
  @Type(() => Number)
  @IsInt()
  categoryId!: number;

  @ApiProperty({ example: '2026-09', description: '预算月份 YYYY-MM' })
  @Matches(MONTH_RE, { message: 'month 格式须为 YYYY-MM' })
  month!: string;

  @ApiProperty({ example: 2000, description: '月预算金额（元），> 0' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  amount!: number;
}
