import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

/**
 * 分类读取模块（阶段 3 最小接口）。
 * 仅提供账目页所需的分类下拉数据；分类管理（增删改）留待管理页阶段。
 */
@Module({
  controllers: [CategoriesController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
