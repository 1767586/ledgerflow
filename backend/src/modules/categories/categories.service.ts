import { HttpStatus, Injectable } from '@nestjs/common';
import { CategoryType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { QueryCategoriesDto } from './dto/query-categories.dto';
import { QueryCategoryTreeDto } from './dto/query-category-tree.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

/** 分类节点（管理页 / 树形展示用，含子节点） */
export interface CategoryNode {
  id: number;
  name: string;
  type: CategoryType;
  parentId: number | null;
  system: boolean;
  enabled: boolean;
  sortOrder: number;
  children: CategoryNode[];
}

/** 删除 / 停用结果（mode 供前端提示） */
export interface DeleteResult {
  deleted: true;
  mode: 'hard' | 'disabled';
}

/**
 * 分类服务（完整 CRUD + 树形查询 + 停用 / 删除策略，REQUIREMENTS §8.4.3 / §5.2 / §9.2）。
 *
 * ## 层级约束（最多两级）
 *   - 创建 / 移动时 parentId 只能指向"根级分类"（父分类自身的 parentId 必须为 null）；
 *   - 父分类 type 必须与子分类 type 一致（42201 CATEGORY_TYPE_MISMATCH）；
 *   - 自身有子分类的分类不可再挂到其它父级下（否则会升成第三级）。
 *
 * ## 同级重名（§9.2）
 *   根级（parentId IS NULL）由本服务层在事务内兜底；二级由 Prisma @@unique 兜底。
 *   重名一律抛 CATEGORY_NAME_CONFLICT(42203)。停用项同样占用名称。
 *
 * ## 类型变更（§8.4.3 / §9.2）
 *   修改 type 时须保证父分类、子分类、已引用账目都兼容；本实现下被引用 / 有子级即拒绝。
 *
 * ## 删除策略（§5.2）
 *   system=true、有子分类、被任一账目（含软删）或预算引用 → 只能停用；否则硬删除。
 */
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** 节点查询字段（列表 / 树共用） */
  private readonly NODE_SELECT = {
    id: true,
    name: true,
    type: true,
    parentId: true,
    system: true,
    enabled: true,
    sortOrder: true,
  } satisfies Prisma.CategorySelect;

  // ============================================================
  // 查询
  // ============================================================

  /**
   * 平铺列表。默认只返回启用项（账目表单下拉契约）；includeDisabled=true 返回含停用全量。
   */
  async list(userId: number, query: QueryCategoriesDto) {
    const where: Prisma.CategoryWhereInput = {
      userId,
      ...(query.includeDisabled ? {} : { enabled: true }),
    };
    if (query.type) where.type = query.type;
    if (query.keyword) where.name = { contains: query.keyword };

    return this.prisma.category.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: this.NODE_SELECT,
    });
  }

  /** 树形结构（含停用项；管理页展示用），可限定 type */
  async tree(userId: number, query: QueryCategoryTreeDto): Promise<CategoryNode[]> {
    const rows = await this.prisma.category.findMany({
      where: { userId, ...(query.type ? { type: query.type } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: this.NODE_SELECT,
    });
    const byId = new Map<number, CategoryNode>(rows.map((r) => [r.id, { ...r, children: [] }]));
    const roots: CategoryNode[] = [];
    for (const node of byId.values()) {
      if (node.parentId !== null && byId.has(node.parentId)) {
        byId.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  // ============================================================
  // 业务校验（事务内）
  // ============================================================

  /**
   * 同级重名校验（§9.2）：同一 userId + type + parentId（含同为 NULL 的根级）下 name 不可重复。
   * 停用项同样占用名称。命中抛 CATEGORY_NAME_CONFLICT(422)。
   */
  private async assertUniqueSibling(
    tx: Prisma.TransactionClient,
    userId: number,
    type: CategoryType,
    name: string,
    parentId: number | null,
    excludeId?: number,
  ): Promise<void> {
    const dup = await tx.category.findFirst({
      where: {
        userId,
        type,
        name,
        parentId,
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (dup) {
      throw new BusinessException(
        BusinessCode.CATEGORY_NAME_CONFLICT,
        '同级已存在同名分类',
        undefined,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  /**
   * 校验父分类可作为子分类的父级：存在、属于该用户、type 与子一致、自身是根级（≤2 级）。
   */
  private async assertParentCompatible(
    tx: Prisma.TransactionClient,
    userId: number,
    parentId: number,
    childType: CategoryType,
  ): Promise<void> {
    const parent = await tx.category.findFirst({
      where: { id: parentId, userId },
      select: { id: true, type: true, parentId: true },
    });
    if (!parent) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        '父分类不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    if (parent.type !== childType) {
      throw new BusinessException(
        BusinessCode.CATEGORY_TYPE_MISMATCH,
        '父子分类类型必须一致',
        undefined,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (parent.parentId !== null) {
      throw new BusinessException(
        BusinessCode.CATEGORY_TYPE_MISMATCH,
        '分类最多两级，父分类必须是根级分类',
        undefined,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  // ============================================================
  // CRUD
  // ============================================================

  async create(userId: number, dto: CreateCategoryDto) {
    return this.prisma.$transaction(async (tx) => {
      const parentId = dto.parentId ?? null;
      // 校验先于写入
      await this.assertUniqueSibling(tx, userId, dto.type, dto.name, parentId);
      if (parentId !== null) {
        await this.assertParentCompatible(tx, userId, parentId, dto.type);
      }
      return tx.category.create({
        data: {
          userId,
          name: dto.name,
          type: dto.type,
          parentId,
          sortOrder: dto.sortOrder ?? 0,
          enabled: dto.enabled ?? true,
          system: false,
        },
        select: this.NODE_SELECT,
      });
    });
  }

  /** 编辑分类（含类型 / 父级变更的兼容性校验，见类注释） */
  async update(userId: number, id: number, dto: UpdateCategoryDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.category.findFirst({
        where: { id, userId },
        select: { ...this.NODE_SELECT, children: { select: { id: true } } },
      });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '分类不存在',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }

      const hasChildren = existing.children.length > 0;
      const nextType = dto.type ?? existing.type;
      const nextParentId = dto.parentId !== undefined ? dto.parentId : existing.parentId;

      // 类型变更兼容性（§8.4.3 / §9.2）：
      //   - 自身为二级（有父）→ 父 type 必须与新 type 一致；
      //   - 自身有子分类 → 子 type 必须与新 type 一致（不变式下子 type == 旧 type，故有子即拒绝）；
      //   - 被未软删账目 / 预算引用 → 拒绝（本数据模型下账目类型与分类类型绑定）。
      if (dto.type !== undefined && dto.type !== existing.type) {
        if (hasChildren) {
          throw new BusinessException(
            BusinessCode.CATEGORY_TYPE_MISMATCH,
            '该分类存在子分类，不能修改类型',
            undefined,
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
        if (existing.parentId !== null) {
          const parent = await tx.category.findUniqueOrThrow({
            where: { id: existing.parentId },
            select: { type: true },
          });
          if (parent.type !== nextType) {
            throw new BusinessException(
              BusinessCode.CATEGORY_TYPE_MISMATCH,
              '父分类类型不同，不能修改类型',
              undefined,
              HttpStatus.UNPROCESSABLE_ENTITY,
            );
          }
        }
        const activeRefs = await tx.transaction.count({
          where: { categoryId: id, deletedAt: null },
        });
        const budgetRefs = await tx.budget.count({ where: { categoryId: id } });
        if (activeRefs > 0 || budgetRefs > 0) {
          throw new BusinessException(
            BusinessCode.CATEGORY_TYPE_MISMATCH,
            '该分类已被账目或预算引用，不能修改类型',
            undefined,
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
      }

      // 父级变更（仅当实际改变时校验）：只能指向根级、type 一致、自身无子分类（防升第三级）、不得自引用
      const parentChanged = nextParentId !== existing.parentId;
      if (dto.parentId !== undefined && parentChanged) {
        if (nextParentId !== null) {
          if (nextParentId === id) {
            throw new BusinessException(
              BusinessCode.CATEGORY_TYPE_MISMATCH,
              '父分类不能是自身',
              undefined,
              HttpStatus.UNPROCESSABLE_ENTITY,
            );
          }
          if (hasChildren) {
            throw new BusinessException(
              BusinessCode.CATEGORY_TYPE_MISMATCH,
              '该分类存在子分类，不能移动到其它父级下',
              undefined,
              HttpStatus.UNPROCESSABLE_ENTITY,
            );
          }
          await this.assertParentCompatible(tx, userId, nextParentId, nextType);
        } else if (hasChildren) {
          // 提升为根级：自身从二级变根级；有子分类的分类必为根级（不变式），此处仅兜底
          throw new BusinessException(
            BusinessCode.CATEGORY_TYPE_MISMATCH,
            '该分类存在子分类，不能移动层级',
            undefined,
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
      }

      // 同级重名校验：改名，或 type / 父级变更改变了同级命名空间时，针对最终 type + parentId 组合校验
      if (dto.name !== undefined || dto.type !== undefined || parentChanged) {
        await this.assertUniqueSibling(
          tx,
          userId,
          nextType,
          dto.name ?? existing.name,
          nextParentId,
          id,
        );
      }

      return tx.category.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.parentId !== undefined ? { parentId: nextParentId } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        },
        select: this.NODE_SELECT,
      });
    });
  }

  /** 删除分类（§5.2）：有引用 / system / 有子级 → 停用；否则硬删除 */
  async remove(userId: number, id: number): Promise<DeleteResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.category.findFirst({
        where: { id, userId },
        select: { id: true, system: true, children: { select: { id: true } } },
      });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '分类不存在',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }
      // 引用判断含软删账目（仍持 FK，硬删会触发 P2003）；预算同检
      const [txRefs, budgetRefs] = await Promise.all([
        tx.transaction.count({ where: { categoryId: id } }),
        tx.budget.count({ where: { categoryId: id } }),
      ]);
      if (existing.system || existing.children.length > 0 || txRefs > 0 || budgetRefs > 0) {
        await tx.category.update({ where: { id }, data: { enabled: false } });
        return { deleted: true, mode: 'disabled' as const };
      }
      await tx.category.delete({ where: { id } });
      return { deleted: true, mode: 'hard' as const };
    });
  }
}
