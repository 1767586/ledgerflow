import { Module } from '@nestjs/common';
import { TagsController } from './tags.controller';
import { TagsService } from './tags.service';

/**
 * 标签读取模块（阶段 3 最小接口）。
 * 仅提供账目编辑器所需的标签下拉数据；标签管理（增删改）留待管理页阶段。
 */
@Module({
  controllers: [TagsController],
  providers: [TagsService],
})
export class TagsModule {}
