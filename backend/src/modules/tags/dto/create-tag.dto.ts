import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

/**
 * 创建标签请求（REQUIREMENTS §3.3 Tag + §5.4）。
 * name ≤ 20 字符，userId 范围内唯一（@@unique）。已存在同名标签（含停用）时服务层会恢复/复用而非新建。
 */
export class CreateTagDto {
  @ApiProperty({ example: '报销', minLength: 1, maxLength: 20 })
  @IsString()
  @Length(1, 20)
  name!: string;
}
