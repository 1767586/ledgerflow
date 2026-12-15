import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
import { QueryAccountsDto } from './dto/query-accounts.dto';
import { AccountsService } from './accounts.service';

/**
 * 账户接口（完整 CRUD，REQUIREMENTS §8.4.2）。
 * 全局 JwtAuthGuard 已兜底鉴权。
 *
 * 路由顺序说明：静态路径 `recalculate-all` 须声明在动态 `:id/...` 之前；
 * 控制器内无静态 GET，`GET :id` 置于最后按惯例处理。
 */
@ApiTags('accounts')
@ApiBearerAuth('access-token')
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '创建账户',
    description: '创建账户并设 currentBalance = initialBalance',
  })
  create(@CurrentUser() user: { id: number; username: string }, @Body() dto: CreateAccountDto) {
    return this.accounts.create(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: '账户列表',
    description:
      '默认返回启用账户（账目表单下拉，选项接口不分页）；includeDisabled=true 返回含停用项的全量（管理页用）',
  })
  list(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryAccountsDto) {
    return this.accounts.list(user.id, query);
  }

  @Post('recalculate-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '重算全部账户余额',
    description: '对当前用户全部账户按公式整体重算余额（体检 / 修复入口）',
  })
  recalculateAll(@CurrentUser() user: { id: number; username: string }) {
    return this.accounts.recalculateAll(user.id);
  }

  @Post(':id/recalculate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '重算单个账户余额',
    description: '按公式整体重算该账户余额并返回新 currentBalance',
  })
  recalculate(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.accounts.recalculate(user.id, id);
  }

  @Get(':id')
  @ApiOperation({
    summary: '账户详情',
    description: '返回单个账户（含余额），用于编辑回填',
  })
  findOne(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.accounts.findOne(user.id, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '编辑账户',
    description: '编辑账户字段；修改 initialBalance 会同一事务内触发余额重算',
  })
  update(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.accounts.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '删除账户',
    description: '被账目引用时停用（mode=disabled），无引用时硬删除（mode=hard）',
  })
  remove(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.accounts.remove(user.id, id);
  }
}
