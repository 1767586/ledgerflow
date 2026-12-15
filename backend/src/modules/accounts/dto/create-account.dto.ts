import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '@prisma/client';
import {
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
 * 创建账户请求（REQUIREMENTS §3.3 Account）：
 *   - name 1–32，user 范围内可重复（不做唯一约束）；
 *   - initialBalance >= 0，DECIMAL(12,2) 上限 9999999999.99；
 *   - note <= 200。
 */
export class CreateAccountDto {
  @ApiProperty({ example: '工资卡', minLength: 1, maxLength: 32 })
  @IsString()
  @Length(1, 32)
  name!: string;

  @ApiProperty({ enum: AccountType })
  @IsEnum(AccountType)
  type!: AccountType;

  @ApiProperty({ example: 0, description: '初始余额 >= 0' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  initialBalance!: number;

  @ApiProperty({ required: false, maxLength: 200, description: '备注，不超过 200 字' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
