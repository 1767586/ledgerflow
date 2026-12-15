import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RawResponse } from '../../common/decorators/raw-response.decorator';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { QueryExportDto } from './dto/query-export.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { TransactionsService } from './transactions.service';
import { TransactionsIoService } from './transactions-io.service';

/**
 * 账目接口（阶段 3 完整 CRUD + 阶段 5 导入 / 导出 / 模板）。
 * 全局 JwtAuthGuard 已兜底鉴权。
 *
 * 路由顺序说明：template / export 等静态 GET 必须声明在 `GET :id`（ParseIntPipe）
 * 之前，否则会被当成 `:id` 而 400（Nest/Express 按方法声明先后注册路由）。
 */
@ApiTags('transactions')
@ApiBearerAuth('access-token')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly transactions: TransactionsService,
    private readonly transactionsIo: TransactionsIoService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '新增账目', description: '事务内写入账目并重算账户余额' })
  create(@CurrentUser() user: { id: number; username: string }, @Body() dto: CreateTransactionDto) {
    return this.transactions.create(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: '账目列表',
    description:
      '分页 + 多条件筛选（日期/类型/账户/分类/标签/关键字/金额区间）+ 排序；返回分页结构',
  })
  list(
    @CurrentUser() user: { id: number; username: string },
    @Query() query: QueryTransactionsDto,
  ) {
    return this.transactions.findAll(user.id, query);
  }

  @Get('template')
  @RawResponse()
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="transactions-template.csv"')
  @ApiOperation({ summary: '下载导入模板', description: '返回 CSV 模板（含表头，UTF-8 BOM）' })
  template() {
    return this.transactionsIo.buildTemplate();
  }

  @Post('import')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({
    summary: '导入 CSV',
    description: '上传 CSV 返回导入结果（成功/失败数及失败原因）；任一行失败则整文件不写库',
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  importCsv(
    @CurrentUser() user: { id: number; username: string },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BusinessException(
        BusinessCode.BAD_REQUEST,
        '请选择要上传的 CSV 文件',
        undefined,
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.transactionsIo.importFromCsv(user.id, file.buffer);
  }

  @Get('export')
  @RawResponse()
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="transactions-export.csv"')
  @ApiOperation({
    summary: '导出账目',
    description: '导出当前用户全部有效账目为 CSV（与模板同列，可回导）；可选 from/to 日期区间',
  })
  exportCsv(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryExportDto) {
    return this.transactionsIo.exportCsv(user.id, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: '账目详情',
    description: '返回单笔账目（含账户/分类/标签），用于编辑回填',
  })
  findOne(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.transactions.findOne(user.id, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '编辑账目',
    description: '事务内更新账目并重算余额；更换账户时旧、新账户都会重算',
  })
  update(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactions.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '软删除账目', description: '写 deletedAt 标记并从余额/列表/报表中排除' })
  remove(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.transactions.remove(user.id, id);
  }
}
