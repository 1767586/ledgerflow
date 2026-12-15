import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * 标签列表查询参数。
 * includeDisabled=true 时返回含停用项的全量（管理页用）；
 * 默认只返回启用项（账目表单下拉保持既有契约）。
 */
export class QueryTagsDto {
  @ApiPropertyOptional({
    description: '是否包含已停用标签（管理页用）；默认 false = 只返回启用项',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  includeDisabled?: boolean;
}
