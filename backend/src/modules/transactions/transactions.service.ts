import { HttpStatus, Injectable } from '@nestjs/common';
import { CategoryType, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { scope } from '../../common/prisma/soft-delete';
import { money } from '../../common/utils/money';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

/** 账目标签引用（返回给前端的扁平结构） */
export interface TransactionTagRef {
  id: number;
  name: string;
}

/** 导入批量建账用的单行（字段均已通过 CSV 解析与校验） */
export interface ImportableRow {
  type: TransactionType;
  amount: number;
  accountId: number;
  categoryId: number;
  /** YYYY-MM-DD */
  date: string;
  note: string | null;
  tagIds: number[];
}

/** 账目项（amount 为两位小数字符串，如 "123.45"；date 为 YYYY-MM-DD） */
export interface TransactionItem {
  id: number;
  type: TransactionType;
  amount: string;
  date: string;
  note: string | null;
  accountId: number;
  accountName: string;
  categoryId: number;
  categoryName: string;
  categoryType: CategoryType;
  tags: TransactionTagRef[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 账目服务（阶段 3 完整 CRUD + 软删除 + 账户余额事务重算）。
 *
 * ## 事务边界（REQUIREMENTS §5.1）
 * 创建 / 编辑 / 软删账目 + 账户余额重算，都在**同一个** `$transaction(async (tx) => {...})`
 * 回调内完成，任一步失败整体回滚。事务内所有读写一律使用 `tx`，绝不使用外部 `this.prisma`。
 *
 * ## 余额公式（全量重算）
 *   currentBalance = initialBalance + SUM(有效收入) - SUM(有效支出)
 * 有效 = `deletedAt IS NULL`。每次账目变更后按上述公式**整体重算**该账户余额，
 * 不做容易出错的增量加减。编辑账目更换账户时，旧、新账户都要重算。
 *
 * 本机单用户课程作业，未引入并发控制复杂度。
 */
@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 详情/列表统一携带的关系 */
  private readonly DETAIL_INCLUDE = {
    account: { select: { id: true, name: true } },
    category: { select: { id: true, name: true, type: true } },
    tags: { include: { tag: { select: { id: true, name: true } } } },
  } satisfies Prisma.TransactionInclude;

  // ============================================================
  // 日期辅助
  // ============================================================

  /**
   * YYYY-MM-DD → 当日 00:00:00.000Z（UTC 零点）。
   * @db.Date 以 UTC 日期存储/读回，若用本地零点（UTC+8 会落到前一天 16:00Z）会导致日期漂移一天，
   * 故写入与区间比对一律用 UTC 零点。
   */
  private toStartOfDay(dateStr: string): Date {
    return new Date(`${dateStr}T00:00:00.000Z`);
  }

  /** YYYY-MM-DD → 当日 23:59:59.999Z（`to` 上界查询用，保证含当日整条） */
  private toEndOfDay(dateStr: string): Date {
    return new Date(`${dateStr}T23:59:59.999Z`);
  }

  /** 今日（服务器本地时区）YYYY-MM-DD */
  private todayStr(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** DB 读回的 @db.Date（UTC 零点）→ 稳定的 YYYY-MM-DD */
  private toDateStr(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  /** 日期不得超过今天（REQUIREMENTS §5.4 禁止未来日期） */
  private assertNotFuture(dateStr: string): void {
    if (dateStr > this.todayStr()) {
      throw new BusinessException(BusinessCode.BUSINESS_VALIDATION, '日期不能晚于今天');
    }
  }

  // ============================================================
  // 归属与类型校验（在事务内执行，先于写入）
  // ============================================================

  /**
   * 校验账户属于当前用户。
   * @param requireEnabled true=创建账目用（须启用）；false=编辑账目用（允许已停用的历史账户）
   */
  private async assertAccount(
    tx: Prisma.TransactionClient,
    userId: number,
    accountId: number,
    requireEnabled: boolean,
  ): Promise<void> {
    const account = await tx.account.findFirst({
      where: { id: accountId, userId, ...(requireEnabled ? { enabled: true } : {}) },
      select: { id: true },
    });
    if (!account) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        requireEnabled ? '账户不存在或已停用' : '账户不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
  }

  /**
   * 校验分类属于当前用户，且分类 type 与账目 type 一致（42201 CATEGORY_TYPE_MISMATCH）。
   * @param requireEnabled true=创建账目用（须启用）；false=编辑账目用（允许已停用分类）
   */
  private async assertCategoryTypeMatch(
    tx: Prisma.TransactionClient,
    userId: number,
    categoryId: number,
    type: TransactionType,
    requireEnabled: boolean,
  ): Promise<void> {
    const category = await tx.category.findFirst({
      where: { id: categoryId, userId, ...(requireEnabled ? { enabled: true } : {}) },
      select: { id: true, type: true },
    });
    if (!category) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        requireEnabled ? '分类不存在或已停用' : '分类不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    if (category.type !== type) {
      throw new BusinessException(
        BusinessCode.CATEGORY_TYPE_MISMATCH,
        '收支类型与所选分类不一致',
        undefined,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  /** 校验标签全部属于当前用户、未软删（不校验 enabled：停用仅影响下拉，历史账目仍携带） */
  private async assertTags(
    tx: Prisma.TransactionClient,
    userId: number,
    tagIds: number[] | undefined,
  ): Promise<void> {
    if (!tagIds || tagIds.length === 0) return;
    const count = await tx.tag.count({
      where: { id: { in: tagIds }, userId, deletedAt: null },
    });
    if (count !== tagIds.length) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        '部分标签不存在或不可用',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
  }

  // ============================================================
  // 余额全量重算
  // ============================================================

  /**
   * 账户余额全量重算（事务内调用）。
   * currentBalance = initialBalance + SUM(有效收入) - SUM(有效支出)，有效 = deletedAt IS NULL。
   */
  private async recalcBalance(
    tx: Prisma.TransactionClient,
    userId: number,
    accountId: number,
  ): Promise<void> {
    const account = await tx.account.findFirst({
      where: { id: accountId, userId },
      select: { id: true, initialBalance: true },
    });
    if (!account) return; // 账户已不存在则忽略（被删账户不产生账目）

    const byType = await tx.transaction.groupBy({
      by: ['type'],
      where: { accountId, ...scope(userId) },
      _sum: { amount: true },
    });
    const income = byType.find((r) => r.type === 'INCOME')?._sum.amount ?? new Prisma.Decimal(0);
    const expense = byType.find((r) => r.type === 'EXPENSE')?._sum.amount ?? new Prisma.Decimal(0);
    const balance = account.initialBalance.plus(income).minus(expense);

    await tx.account.update({
      where: { id: accountId },
      data: { currentBalance: balance },
    });
  }

  // ============================================================
  // 响应映射
  // ============================================================

  private map(item: {
    id: number;
    type: TransactionType;
    amount: Prisma.Decimal;
    date: Date;
    note: string | null;
    accountId: number;
    categoryId: number;
    createdAt: Date;
    updatedAt: Date;
    account: { id: number; name: string };
    category: { id: number; name: string; type: CategoryType };
    tags: { tag: { id: number; name: string } }[];
  }): TransactionItem {
    return {
      id: item.id,
      type: item.type,
      amount: money(item.amount),
      date: this.toDateStr(item.date),
      note: item.note,
      accountId: item.accountId,
      accountName: item.account.name,
      categoryId: item.categoryId,
      categoryName: item.category.name,
      categoryType: item.category.type,
      tags: item.tags.map((t) => t.tag),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  // ============================================================
  // CRUD
  // ============================================================

  async create(userId: number, dto: CreateTransactionDto) {
    this.assertNotFuture(dto.date);

    return this.prisma.$transaction(async (tx) => {
      // 校验先于写入
      await this.assertAccount(tx, userId, dto.accountId, true);
      await this.assertCategoryTypeMatch(tx, userId, dto.categoryId, dto.type, true);
      await this.assertTags(tx, userId, dto.tagIds);

      const row = await tx.transaction.create({
        data: {
          userId,
          type: dto.type,
          amount: new Prisma.Decimal(dto.amount),
          accountId: dto.accountId,
          categoryId: dto.categoryId,
          date: this.toStartOfDay(dto.date),
          note: dto.note ?? null,
          ...(dto.tagIds && dto.tagIds.length > 0
            ? { tags: { create: dto.tagIds.map((tagId) => ({ tagId })) } }
            : {}),
        },
        include: this.DETAIL_INCLUDE,
      });
      await this.recalcBalance(tx, userId, dto.accountId);
      return this.map(row);
    });
  }

  async findOne(userId: number, id: number) {
    const row = await this.prisma.transaction.findFirst({
      where: { id, userId, deletedAt: null },
      include: this.DETAIL_INCLUDE,
    });
    if (!row) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        '账目不存在或已删除',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.map(row);
  }

  async update(userId: number, id: number, dto: UpdateTransactionDto) {
    if (dto.date) this.assertNotFuture(dto.date);

    return this.prisma.$transaction(async (tx) => {
      const old = await tx.transaction.findFirst({
        where: { id, userId, deletedAt: null },
        include: this.DETAIL_INCLUDE,
      });
      if (!old) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '账目不存在或已删除',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }

      // 以"旧值 + 本次变更"合成最终值，保证分类类型匹配校验作用于最终组合
      const newType = dto.type ?? old.type;
      const newAccountId = dto.accountId ?? old.accountId;
      const newCategoryId = dto.categoryId ?? old.categoryId;

      // 编辑允许关联已停用项（§5.3：历史账目仍展示原名）
      await this.assertAccount(tx, userId, newAccountId, false);
      await this.assertCategoryTypeMatch(tx, userId, newCategoryId, newType, false);
      await this.assertTags(tx, userId, dto.tagIds);

      // 用 Unchecked 输入，可直接写 accountId/categoryId 外键标量，同时支持 tags 嵌套更新
      const data: Prisma.TransactionUncheckedUpdateInput = {};
      if (dto.type !== undefined) data.type = dto.type;
      if (dto.accountId !== undefined) data.accountId = dto.accountId;
      if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;
      if (dto.amount !== undefined) data.amount = new Prisma.Decimal(dto.amount);
      if (dto.date !== undefined) data.date = this.toStartOfDay(dto.date);
      if (dto.note !== undefined) data.note = dto.note; // 传 null 清空备注
      if (dto.tagIds !== undefined) {
        data.tags = {
          deleteMany: {},
          create: dto.tagIds.map((tagId) => ({ tagId })),
        };
      }

      const updated = await tx.transaction.update({
        where: { id },
        data,
        include: this.DETAIL_INCLUDE,
      });

      // 余额：先重算旧账户；若换了账户，新账户也重算
      await this.recalcBalance(tx, userId, old.accountId);
      if (newAccountId !== old.accountId) {
        await this.recalcBalance(tx, userId, newAccountId);
      }
      return this.map(updated);
    });
  }

  /** 软删除：写 deletedAt，从余额/列表/报表中排除（本阶段不提供恢复接口） */
  async remove(userId: number, id: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, userId, deletedAt: null },
        select: { accountId: true },
      });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '账目不存在或已删除',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }
      await tx.transaction.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await this.recalcBalance(tx, userId, existing.accountId);
      return { deleted: true };
    });
  }

  /**
   * 导入批量建账（单个事务，REQUIREMENTS §8.4.8）。
   * 校验在调用方（IO service）已完成；此处只负责写入 + 账户余额全量重算，任一步失败整体回滚。
   */
  async createImportBatch(userId: number, rows: ImportableRow[]) {
    return this.prisma.$transaction(async (tx) => {
      for (const r of rows) {
        await tx.transaction.create({
          data: {
            userId,
            type: r.type,
            amount: new Prisma.Decimal(r.amount),
            accountId: r.accountId,
            categoryId: r.categoryId,
            date: this.toStartOfDay(r.date),
            note: r.note,
            ...(r.tagIds.length > 0
              ? { tags: { create: r.tagIds.map((tagId) => ({ tagId })) } }
              : {}),
          },
        });
      }
      // 涉及到的账户各重算一次（全量重算，不做增量加减）
      const accountIds = [...new Set(rows.map((r) => r.accountId))];
      for (const accountId of accountIds) {
        await this.recalcBalance(tx, userId, accountId);
      }
      return { created: rows.length };
    });
  }

  // ============================================================
  // 列表：分页 + 筛选 + 排序
  // ============================================================

  async findAll(userId: number, q: QueryTransactionsDto) {
    // 跨字段校验（DTO 表达不了的），业务码 422
    if (q.from && q.to && q.from > q.to) {
      throw new BusinessException(BusinessCode.BUSINESS_VALIDATION, 'from 不能晚于 to');
    }
    if (q.minAmount != null && q.maxAmount != null && q.minAmount > q.maxAmount) {
      throw new BusinessException(BusinessCode.BUSINESS_VALIDATION, 'minAmount 不能大于 maxAmount');
    }

    const where: Prisma.TransactionWhereInput = { ...scope(userId) };

    if (q.type) where.type = q.type;
    if (q.accountId) where.accountId = q.accountId;
    if (q.categoryId) where.categoryId = q.categoryId;

    if (q.from || q.to) {
      where.date = {
        ...(q.from ? { gte: this.toStartOfDay(q.from) } : {}),
        ...(q.to ? { lte: this.toEndOfDay(q.to) } : {}),
      };
    }
    if (q.minAmount != null || q.maxAmount != null) {
      where.amount = {
        ...(q.minAmount != null ? { gte: new Prisma.Decimal(q.minAmount) } : {}),
        ...(q.maxAmount != null ? { lte: new Prisma.Decimal(q.maxAmount) } : {}),
      };
    }
    if (q.keyword) where.note = { contains: q.keyword };
    if (q.tagIds && q.tagIds.length > 0) {
      // 多对多关系过滤：存在任一命中标签即可（交集语义见需求）
      where.tags = { some: { tagId: { in: q.tagIds } } };
    }

    const orderBy: Prisma.TransactionOrderByWithRelationInput[] = [];
    switch (q.sort) {
      case 'date_asc':
        orderBy.push({ date: 'asc' });
        break;
      case 'amount_desc':
        orderBy.push({ amount: 'desc' });
        break;
      case 'amount_asc':
        orderBy.push({ amount: 'asc' });
        break;
      default:
        orderBy.push({ date: 'desc' });
    }
    // 恒定的次级排序，保证分页稳定
    orderBy.push({ createdAt: 'desc' });

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        include: this.DETAIL_INCLUDE,
        orderBy,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      items: rows.map((r) => this.map(r)),
      pagination: {
        page: q.page,
        pageSize: q.pageSize,
        total,
        totalPages: Math.ceil(total / q.pageSize),
      },
    };
  }
}
