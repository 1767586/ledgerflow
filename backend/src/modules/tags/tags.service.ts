import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';
import { QueryTagsDto } from './dto/query-tags.dto';

/** 标签项（裸结构，与账目编辑器下拉一致） */
export interface TagItem {
  id: number;
  name: string;
  enabled: boolean;
}

/** 删除 / 停用结果（mode 供前端提示） */
export interface DeleteResult {
  deleted: true;
  mode: 'hard' | 'disabled';
}

/** 响应字段选择（列表 / 增改共用） */
const TAG_SELECT = { id: true, name: true, enabled: true } satisfies Prisma.TagSelect;

/**
 * 标签服务（完整 CRUD + 停用 / 删除策略，REQUIREMENTS §8.4.4 / §5.2 / §11.3）。
 *
 * ## 同名恢复（@@unique([userId,name])）
 *   因 name 在 userId 范围内唯一且含停用项仍占位，创建同名标签时服务层改为**恢复/激活**已有行
 *   （enabled=true，deletedAt 置空），避免抛 409；已启用同名的直接返回现有行（幂等）。
 *
 * ## 删除策略（§5.2）
 *   被任一账目（TransactionTag）引用 → 只能停用（历史账目仍显示原名）；无引用 → 硬删除。
 */
@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 列表：默认启用项（下拉契约）；includeDisabled=true 返回含停用全量 */
  async list(userId: number, query: QueryTagsDto = {}) {
    return this.prisma.tag.findMany({
      where: { userId, ...(query.includeDisabled ? {} : { enabled: true }) },
      orderBy: [{ id: 'asc' }],
      select: TAG_SELECT,
    });
  }

  async create(userId: number, dto: CreateTagDto): Promise<TagItem> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.tag.findFirst({
        where: { userId, name: dto.name },
        select: TAG_SELECT,
      });
      if (existing) {
        // 同名已存在（含停用）：恢复/激活并返回，避免 @@unique 冲突
        if (existing.enabled) return existing;
        return tx.tag.update({
          where: { id: existing.id },
          data: { enabled: true, deletedAt: null },
          select: TAG_SELECT,
        });
      }
      return tx.tag.create({
        data: { userId, name: dto.name, enabled: true },
        select: TAG_SELECT,
      });
    });
  }

  /** 更新：改名（userId 范围内唯一，冲突 409）+ 启停切换 */
  async update(userId: number, id: number, dto: UpdateTagDto): Promise<TagItem> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.tag.findFirst({ where: { id, userId }, select: { id: true } });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '标签不存在',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }
      if (dto.name !== undefined) {
        const dup = await tx.tag.findFirst({
          where: { userId, name: dto.name, id: { not: id } },
          select: { id: true },
        });
        if (dup) {
          throw new BusinessException(
            BusinessCode.CONFLICT,
            '标签名已存在',
            undefined,
            HttpStatus.CONFLICT,
          );
        }
      }
      return tx.tag.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        },
        select: TAG_SELECT,
      });
    });
  }

  /** 删除（§5.2）：被账目引用 → 停用；否则硬删除 */
  async remove(userId: number, id: number): Promise<DeleteResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.tag.findFirst({ where: { id, userId }, select: { id: true } });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '标签不存在',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }
      const referenced = await tx.transactionTag.count({ where: { tagId: id } });
      if (referenced > 0) {
        await tx.tag.update({ where: { id }, data: { enabled: false } });
        return { deleted: true, mode: 'disabled' as const };
      }
      await tx.tag.delete({ where: { id } });
      return { deleted: true, mode: 'hard' as const };
    });
  }
}
