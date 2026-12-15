import { ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

/** 分类列表查询参数。 */
export class QueryCategoriesDto {
  @ApiPropertyOptional({ enum: CategoryType, description: '按收支类型过滤' })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;

  @ApiPropertyOptional({ maxLength: 16, description: '分类名关键字（模糊）' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  keyword?: string;

  @ApiPropertyOptional({
    description: '是否包含已停用分类（管理页用）；默认 false = 只返回启用项',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  includeDisabled?: boolean;
}
