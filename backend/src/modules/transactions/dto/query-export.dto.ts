import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 账目导出 query。当前仅支持 format=csv（Excel 打开兼容）；xlsx 后续阶段再补。
 */
export class QueryExportDto {
  @ApiPropertyOptional({ example: 'csv', description: '导出格式，当前仅支持 csv' })
  @IsOptional()
  format?: string = 'csv';

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'from 格式须为 YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-09-30' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'to 格式须为 YYYY-MM-DD' })
  to?: string;
}
