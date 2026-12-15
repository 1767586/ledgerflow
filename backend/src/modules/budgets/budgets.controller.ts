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
import { CreateBudgetDto } from './dto/create-budget.dto';
import { QueryBudgetsDto } from './dto/query-budgets.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';
import { BudgetsService } from './budgets.service';

/**
 * 预算接口（第二阶段 P10，REQUIREMENTS §8.4.7）。
 * 全局 JwtAuthGuard 已兜底鉴权。
 */
@ApiTags('budgets')
@ApiBearerAuth('access-token')
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgets: BudgetsService) {}

  @Get()
  @ApiOperation({
    summary: '按月查询预算',
    description: '缺省当月；返回该月全部预算（含分类名，金额为两位小数字符串）',
  })
  list(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryBudgetsDto) {
    return this.budgets.list(user.id, query.month);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '创建 / upsert 预算',
    description: '按 user + category + month 唯一；同一分类同一月重复提交则更新金额',
  })
  create(@CurrentUser() user: { id: number; username: string }, @Body() dto: CreateBudgetDto) {
    return this.budgets.upsert(user.id, dto);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '更新预算',
    description: '可改分类 / 月份 / 金额；变更后与其他预算冲突返回 409',
  })
  update(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBudgetDto,
  ) {
    return this.budgets.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '删除预算', description: '硬删该月该分类的预算行' })
  remove(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.budgets.remove(user.id, id);
  }

  @Get('status')
  @ApiOperation({
    summary: '月度预算执行状态',
    description:
      '缺省当月；每条预算返回该月实际支出与使用率 percentage；跳过非 EXPENSE / 已软删分类',
  })
  status(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryBudgetsDto) {
    return this.budgets.status(user.id, query.month);
  }
}
