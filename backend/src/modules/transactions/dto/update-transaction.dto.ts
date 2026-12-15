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
 * 编辑账目请求（字段均可选，未传则保持原值）。
 * 换账户/类型/金额时，事务内对旧、新账户重算余额。
 */
export class UpdateTransactionDto {
  @ApiProperty({ enum: TransactionType, required: false })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiProperty({ required: false, description: '金额 > 0' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  amount?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  accountId?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  categoryId?: number;

  @ApiProperty({ required: false, example: '2026-09-09', description: 'YYYY-MM-DD，<= 今天' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date 格式须为 YYYY-MM-DD' })
  date?: string;

  @ApiProperty({ required: false, maxLength: 200, description: '传 null 可清空备注' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;

  @ApiProperty({ required: false, type: [Number], description: '<= 10 个、去重；不传则保持原标签' })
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
