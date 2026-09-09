import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

/**
 * 登录请求 DTO（REQUIREMENTS §3.3 User 字段约束）：
 *   - username 4–32，^[a-zA-Z0-9_.-]+$；
 *   - password >= 8（明文传输，仅在请求体内，**不写日志**）。
 */
export class LoginDto {
  @ApiProperty({ example: 'admin', minLength: 4, maxLength: 32 })
  @IsString()
  @Length(4, 32)
  @Matches(/^[a-zA-Z0-9_.-]+$/, { message: '用户名仅允许字母、数字、下划线、点、连字符' })
  username!: string;

  @ApiProperty({ example: '<SET_ME>', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}
