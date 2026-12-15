import { ApiPropertyOptional } from '@nestjs/swagger';
import { AccountType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * 更新账户请求（REQUIREMENTS §3.3 Account + §8.4.2）：
 *   - 全字段可选（PATCH 语义）；
 *   - 编辑 initialBalance 后服务端在同一事务内触发余额重算；
 *   - enabled 支持停用 / 启用切换。
 */
export class UpdateAccountDto {
  @ApiPropertyOptional({ example: '工资卡', minLength: 1, maxLength: 32 })
  @IsOptional()
  @IsString()
  @Length(1, 32)
  name?: string;

  @ApiPropertyOptional({ enum: AccountType })
  @IsOptional()
  @IsEnum(AccountType)
  type?: AccountType;

  @ApiPropertyOptional({ example: 0, description: '初始余额 >= 0；变更后触发余额重算' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  initialBalance?: number;

  @ApiPropertyOptional({ maxLength: 200, description: '备注，不超过 200 字；传空串清空' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;

  @ApiPropertyOptional({ description: '停用 / 启用' })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
