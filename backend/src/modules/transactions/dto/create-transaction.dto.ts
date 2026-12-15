import { ApiProperty } from '@nestjs/swagger';
import { TransactionType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * 新增账目请求（REQUIREMENTS §3.3 Transaction）：
 *   - amount > 0，DECIMAL(12,2) 上限 9999999999.99；
 *   - date 格式 YYYY-MM-DD 且 <= 今天（未来日期禁止）；
 *   - tagIds <= 10 个、去重（可为 JSON 数组或逗号分隔字符串）。
 */
export class CreateTransactionDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @ApiProperty({ example: 12.5, description: '金额 > 0' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  amount!: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  accountId!: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  categoryId!: number;

  @ApiProperty({ example: '2026-09-09', description: 'YYYY-MM-DD，<= 今天' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date 格式须为 YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ required: false, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;

  @ApiProperty({
    required: false,
    type: [Number],
    description: '<= 10 个、去重；可传数组或逗号分隔串',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null) return undefined;
    const list = Array.isArray(value) ? value : String(value).split(',');
    return list.map((s) => Number(String(s).trim())).filter((n) => Number.isInteger(n) && n > 0);
  })
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsInt({ each: true })
  tagIds?: number[];
}
