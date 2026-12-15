import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryType } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

/**
 * 创建分类请求（REQUIREMENTS §3.3 Category + §8.4.3）。
 *
 * 层级约束（服务层校验）：
 *   - parentId 可选；有父时父分类 type 必须与本分类 type 一致（§9.2），且父须为根级（层级 ≤ 2）；
 *   - 同级（userId + type + parentId）名称不可重复（§9.2，根级由服务层兜底、二级由 @@unique 兜底）。
 */
export class CreateCategoryDto {
  @ApiProperty({ example: '外卖', minLength: 1, maxLength: 16 })
  @IsString()
  @Length(1, 16)
  name!: string;

  @ApiProperty({ enum: CategoryType })
  @IsEnum(CategoryType)
  type!: CategoryType;

  @ApiPropertyOptional({ description: '父分类 id；省略则创建根级分类' })
  @IsOptional()
  @IsInt()
  @Min(1)
  parentId?: number;

  @ApiPropertyOptional({ description: '排序权重（同级内升序排列）；默认 0' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ description: '默认 true' })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
