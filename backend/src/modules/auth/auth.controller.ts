import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { SetupDto } from './dto/setup.dto';
import { AuthService, REFRESH_COOKIE_NAME } from './auth.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('setup-status')
  @ApiOperation({
    summary: '查询首次设置状态',
    description: '尚无用户时需要先创建管理员账号；已有用户时返回 initialized=true',
  })
  getSetupStatus() {
    return this.auth.getSetupStatus();
  }

  @Public()
  @Post('setup')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '首次设置管理员账号',
    description:
      '仅在没有用户时可用；创建管理员并写入默认分类，成功后直接返回登录态并写入 Refresh Cookie',
  })
  setup(@Body() body: SetupDto, @Res({ passthrough: true }) res: Response) {
    return this.auth.setup(body.username, body.password, res);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '登录',
    description: '返回 Access Token 与当前用户；Refresh Token 写入 httpOnly Cookie',
  })
  login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(body.username, body.password, res);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({
    summary: '刷新 Access Token',
    description: '读取 Refresh Cookie → 轮换 → 返回新 Access Token + 新 Cookie',
  })
  refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.refresh(req, res);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: '退出登录', description: '撤销当前 Refresh Token 并清除 Cookie' })
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.logout(req, res);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: '获取当前用户信息' })
  me(@CurrentUser() user: { id: number; username: string }) {
    return this.auth.me(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: '修改当前用户密码（会自动撤销该用户所有 Refresh Token）' })
  async changePassword(
    @CurrentUser() user: { id: number; username: string },
    @Body() body: ChangePasswordDto,
  ) {
    await this.auth.changePassword(user.id, body.oldPassword, body.newPassword);
    return { changed: true };
  }
}
