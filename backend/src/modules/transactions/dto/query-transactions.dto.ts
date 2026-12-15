import { ApiProperty } from '@nestjs/swagger';
import { TransactionType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SORTS = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc'] as const;

/** 账目列表查询（REQUIREMENTS §5.5 / §8.4.5）。全部条件走 query string。 */
export class QueryTransactionsDto {
  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiProperty({ required: false, default: 20, description: '可选 10/20/50' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([10, 20, 50])
  pageSize = 20;

  @ApiProperty({ required: false, example: '2026-09-01' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'from 格式须为 YYYY-MM-DD' })
  from?: string;

  @ApiProperty({ required: false, example: '2026-09-30' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'to 格式须为 YYYY-MM-DD' })
  to?: string;

  @ApiProperty({ enum: TransactionType, required: false })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  accountId?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiProperty({ required: false, description: '标签 id，逗号分隔' })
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

  @ApiProperty({ required: false, description: '备注模糊关键字，<= 200' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  keyword?: string;

  @ApiProperty({ required: false, example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minAmount?: number;

  @ApiProperty({ required: false, example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxAmount?: number;

  @ApiProperty({ enum: SORTS, required: false, default: 'date_desc' })
  @IsOptional()
  @IsIn(SORTS)
  sort: string = 'date_desc';
}
