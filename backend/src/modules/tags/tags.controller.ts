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
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';
import { QueryTagsDto } from './dto/query-tags.dto';
import { TagsService } from './tags.service';

/**
 * 标签接口（完整 CRUD，REQUIREMENTS §8.4.4）。
 * 全局 JwtAuthGuard 已兜底鉴权；返回平铺数组（选项型接口，不分页）。
 */
@ApiTags('tags')
@ApiBearerAuth('access-token')
@Controller('tags')
export class TagsController {
  constructor(private readonly tags: TagsService) {}

  @Get()
  @ApiOperation({
    summary: '标签列表',
    description:
      '默认返回启用标签（账目编辑器多选契约）；includeDisabled=true 返回含停用全量（管理页用）',
  })
  list(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryTagsDto) {
    return this.tags.list(user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '创建标签',
    description: '创建标签；同名标签（含停用）会自动恢复为启用态而非报冲突',
  })
  create(@CurrentUser() user: { id: number; username: string }, @Body() dto: CreateTagDto) {
    return this.tags.create(user.id, dto);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '重命名 / 启停标签',
    description: '改名后历史账目标签展示同步更新；与其它标签重名返回 409',
  })
  update(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTagDto,
  ) {
    return this.tags.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '删除标签',
    description: '被账目引用时停用（mode=disabled），无引用时硬删除（mode=hard）',
  })
  remove(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.tags.remove(user.id, id);
  }
}
