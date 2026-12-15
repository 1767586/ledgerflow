import { ApiProperty } from '@nestjs/swagger';
import { TransactionType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 报表通用查询参数（均可选；默认按本月，Dashboard 场景可传 from/to）。 */
export class QueryReportsDto {
  @ApiProperty({ required: false, example: '2026-09-01' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'from 格式须为 YYYY-MM-DD' })
  from?: string;

  @ApiProperty({ required: false, example: '2026-09-30' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'to 格式须为 YYYY-MM-DD' })
  to?: string;

  @ApiProperty({ enum: TransactionType, required: false, description: '分类统计用；默认 EXPENSE' })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiProperty({ required: false, default: 5, description: 'Top N 条数，范围 1–20' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}
