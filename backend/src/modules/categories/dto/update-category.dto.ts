import { ApiPropertyOptional } from '@nestjs/swagger';
import { CategoryType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * 更新分类请求（REQUIREMENTS §8.4.3 + §9.2），全字段可选（PATCH）。
 *
 * 服务层兼容性校验：
 *   - 修改 type：若分类为二级（有父）或自身有子分类，父子 type 必须与新 type 一致；
 *     若被未软删账目引用，账目类型必须与新 type 一致，否则 422；
 *   - 修改 parentId：父分类存在、属于该用户、type 与自身一致；自身须无子分类（保持层级 ≤ 2）；
 *   - 修改 name：同级不可重复。
 */
export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: '外卖', minLength: 1, maxLength: 16 })
  @IsOptional()
  @IsString()
  @Length(1, 16)
  name?: string;

  @ApiPropertyOptional({ enum: CategoryType })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;

  @ApiPropertyOptional({ description: '父分类 id；传 null 可提升为根级（须自身无子分类）' })
  @IsOptional()
  @ValidateIf((o: UpdateCategoryDto) => o.parentId !== null && o.parentId !== undefined)
  @IsInt()
  @Min(1)
  parentId?: number | null;

  @ApiPropertyOptional({ description: '排序权重（同级内升序排列）' })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ description: '停用 / 启用' })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
