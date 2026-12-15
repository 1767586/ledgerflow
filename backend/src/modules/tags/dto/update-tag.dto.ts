import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';

/**
 * 更新标签请求（REQUIREMENTS §8.4.4），全字段可选（PATCH）。
 * name ≤ 20，userId 范围内唯一；改名后历史账目标签展示同步更新（按 ID 关联，取最新名）。
 */
export class UpdateTagDto {
  @ApiPropertyOptional({ example: '报销', minLength: 1, maxLength: 20 })
  @IsOptional()
  @IsString()
  @Length(1, 20)
  name?: string;

  @ApiPropertyOptional({ description: '停用 / 启用' })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
