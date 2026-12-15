import { ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryType } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

/**
 * 分类树查询参数（管理页用）。
 * 树接口返回含停用项的全量结构（停用 / 系统预置由 enabled / system 字段标记），
 * 不做 enable 过滤；type 可选，限定展示收入 / 支出之一。
 */
export class QueryCategoryTreeDto {
  @ApiPropertyOptional({ enum: CategoryType, description: '按收支类型过滤；缺省返回全部' })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;
}
