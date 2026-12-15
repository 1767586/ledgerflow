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
import { QueryCategoriesDto } from './dto/query-categories.dto';
import { QueryCategoryTreeDto } from './dto/query-category-tree.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoriesService } from './categories.service';

/**
 * 分类接口（完整 CRUD + 树形查询，REQUIREMENTS §8.4.3）。
 * 全局 JwtAuthGuard 已兜底鉴权。
 *
 * 路由顺序说明：静态路径 `tree` 须声明在动态 `:id`（如 PATCH/DELETE）之前，避免被当作 id 解析。
 */
@ApiTags('categories')
@ApiBearerAuth('access-token')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get('tree')
  @ApiOperation({
    summary: '分类树',
    description:
      '返回当前用户含停用项的分类树（最多两级，按 sortOrder 排序），可按 type 限定；管理页展示用',
  })
  tree(
    @CurrentUser() user: { id: number; username: string },
    @Query() query: QueryCategoryTreeDto,
  ) {
    return this.categories.tree(user.id, query);
  }

  @Get()
  @ApiOperation({
    summary: '分类列表',
    description:
      '默认返回启用分类（账目表单下拉契约，可 type/keyword 过滤）；includeDisabled=true 返回含停用全量',
  })
  list(@CurrentUser() user: { id: number; username: string }, @Query() query: QueryCategoriesDto) {
    return this.categories.list(user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '创建分类',
    description: '支持父分类（parentId）；父子分类 type 必须一致；同级重名返回 422',
  })
  create(@CurrentUser() user: { id: number; username: string }, @Body() dto: CreateCategoryDto) {
    return this.categories.create(user.id, dto);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '编辑分类',
    description: '可改名称/类型/父级/排序/停用状态；类型与父级变更含兼容性校验（§9.2）',
  })
  update(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categories.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '删除分类',
    description: 'system 预置 / 被引用 / 有子级时停用（mode=disabled），否则硬删除（mode=hard）',
  })
  remove(
    @CurrentUser() user: { id: number; username: string },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.categories.remove(user.id, id);
  }
}
