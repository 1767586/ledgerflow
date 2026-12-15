import { HttpStatus, Injectable } from '@nestjs/common';
import { CategoryType, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { scope } from '../../common/prisma/soft-delete';
import { money } from '../../common/utils/money';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

/** 预算行（amount 为两位小数字符串） */
export interface BudgetItem {
  id: number;
  categoryId: number;
  categoryName: string;
  amount: string;
  month: string;
}

/** 预算执行状态项（预算页进度条 / 颜色预警数据源） */
export interface BudgetStatusItem {
  categoryId: number;
  categoryName: string;
  amount: string;
  spent: string;
  percentage: number;
}

/**
 * 预算服务（第二阶段 P10，REQUIREMENTS §8.4.7）。
 *
 * 约束：
 *   - 预算只能绑定 type=EXPENSE 分类；INCOME / 不存在 / 已软删分类 → 422 BUDGET_CATEGORY_NOT_EXPENSE；
 *   - POST 为 upsert（user + category + month 唯一，冲突时更新金额）；
 *   - /status 仅聚合 EXPENSE 预算，软删账目不计支出；
 *   - 金额出参为两位小数字符串（money()）。
 */
@Injectable()
export class BudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 日期辅助
  // ============================================================

  /** 服务器本地时区当前月 YYYY-MM */
  private monthNow(): string {
    const now = new Date();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${m}`;
  }

  private assertMonth(month: string): void {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new BusinessException(BusinessCode.BUSINESS_VALIDATION, 'month 格式须为 YYYY-MM');
    }
  }

  /** 'YYYY-MM' → [月初本地零点, 下月本地零点)，支出聚合区间 */
  private monthRange(month: string): { start: Date; end: Date } {
    const [y, m] = month.split('-').map(Number);
    return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
  }

  // ============================================================
  // 归属与类型校验
  // ============================================================

  /**
   * 校验分类存在、属于当前用户、未软删、且为 EXPENSE。
   * 任一不满足统一抛 422 BUDGET_CATEGORY_NOT_EXPENSE（REQUIREMENTS §8.4.7 / §9.2）。
   */
  private async assertExpenseCategory(userId: number, categoryId: number): Promise<void> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, userId, deletedAt: null },
      select: { type: true },
    });
    if (!category || category.type !== CategoryType.EXPENSE) {
      throw new BusinessException(
        BusinessCode.BUDGET_CATEGORY_NOT_EXPENSE,
        '预算只能绑定支出分类（INCOME 或不存在的分类不可设预算）',
        undefined,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  // ============================================================
  // 响应映射
  // ============================================================

  private map(row: {
    id: number;
    amount: Prisma.Decimal;
    month: string;
    category: { id: number; name: string };
  }): BudgetItem {
    return {
      id: row.id,
      categoryId: row.category.id,
      categoryName: row.category.name,
      amount: money(row.amount),
      month: row.month,
    };
  }

  // ============================================================
  // CRUD
  // ============================================================

  /** 按月列出当前用户预算（缺省当月） */
  async list(userId: number, month?: string): Promise<BudgetItem[]> {
    const m = month ?? this.monthNow();
    this.assertMonth(m);
    const rows = await this.prisma.budget.findMany({
      where: { userId, month: m },
      include: { category: { select: { id: true, name: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { id: 'asc' }],
    });
    return rows.map((r) => this.map(r));
  }

  /** 创建 / upsert：user + category + month 唯一，冲突时更新金额 */
  async upsert(userId: number, dto: CreateBudgetDto): Promise<BudgetItem> {
    await this.assertExpenseCategory(userId, dto.categoryId);
    const row = await this.prisma.budget.upsert({
      where: { userId_categoryId_month: { userId, categoryId: dto.categoryId, month: dto.month } },
      create: {
        userId,
        categoryId: dto.categoryId,
        month: dto.month,
        amount: new Prisma.Decimal(dto.amount),
      },
      update: { amount: new Prisma.Decimal(dto.amount) },
      include: { category: { select: { id: true, name: true } } },
    });
    return this.map(row);
  }

  /** 更新（可改分类 / 月份 / 金额）；移动后与其他预算冲突则 409 */
  async update(userId: number, id: number, dto: UpdateBudgetDto): Promise<BudgetItem> {
    const existing = await this.prisma.budget.findFirst({
      where: { id, userId },
      include: { category: { select: { id: true, name: true } } },
    });
    if (!existing) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        '预算不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }

    const categoryId = dto.categoryId ?? existing.categoryId;
    const month = dto.month ?? existing.month;
    if (dto.categoryId) await this.assertExpenseCategory(userId, categoryId);

    if (categoryId !== existing.categoryId || month !== existing.month) {
      const dup = await this.prisma.budget.findFirst({
        where: { userId, categoryId, month, id: { not: id } },
        select: { id: true },
      });
      if (dup) {
        throw new BusinessException(
          BusinessCode.CONFLICT,
          '该分类在该月已有预算',
          undefined,
          HttpStatus.CONFLICT,
        );
      }
    }

    const row = await this.prisma.budget.update({
      where: { id },
      data: {
        ...(dto.categoryId !== undefined ? { categoryId } : {}),
        ...(dto.month !== undefined ? { month } : {}),
        ...(dto.amount !== undefined ? { amount: new Prisma.Decimal(dto.amount) } : {}),
      },
      include: { category: { select: { id: true, name: true } } },
    });
    return this.map(row);
  }

  /** 硬删预算行（Budget 无软删字段） */
  async remove(userId: number, id: number): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.budget.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        '预算不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    await this.prisma.budget.delete({ where: { id } });
    return { deleted: true };
  }

  // ============================================================
  // 预算执行状态
  // ============================================================

  /** 按月预算执行状态：每条预算 + 该月实际支出 + 使用率；跳过非 EXPENSE / 已软删分类 */
  async status(userId: number, month?: string): Promise<BudgetStatusItem[]> {
    const m = month ?? this.monthNow();
    this.assertMonth(m);

    const budgets = await this.prisma.budget.findMany({
      where: { userId, month: m, category: { type: CategoryType.EXPENSE, deletedAt: null } },
      include: { category: { select: { id: true, name: true } } },
    });
    if (budgets.length === 0) return [];

    const { start, end } = this.monthRange(m);
    const spentRows = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        ...scope(userId),
        type: TransactionType.EXPENSE,
        categoryId: { in: budgets.map((b) => b.categoryId) },
        date: { gte: start, lt: end },
      },
      _sum: { amount: true },
    });
    const spentByCategory = new Map(
      spentRows.map((r) => [r.categoryId, r._sum.amount ?? new Prisma.Decimal(0)]),
    );

    const items: BudgetStatusItem[] = budgets.map((b) => {
      const spent = spentByCategory.get(b.categoryId) ?? new Prisma.Decimal(0);
      const percentage = spent.isZero() ? 0 : Number(spent.div(b.amount).mul(100).toFixed(1));
      return {
        categoryId: b.category.id,
        categoryName: b.category.name,
        amount: money(b.amount),
        spent: money(spent),
        percentage,
      };
    });

    // 超支最严重靠前，便于快速看到预警
    items.sort((a, b) => b.percentage - a.percentage);
    return items;
  }
}
