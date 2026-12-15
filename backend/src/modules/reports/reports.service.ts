import { Injectable } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { scope } from '../../common/prisma/soft-delete';
import { money } from '../../common/utils/money';
import { QueryReportsDto } from './dto/query-reports.dto';

interface DateRange {
  /** 含起点（本地零点） */
  start: Date;
  /** 不含终点（下一天/下月 1 日本地零点），便于 Prisma 用 `date: { gte, lt }` */
  end: Date;
}

/**
 * 报表服务（阶段 3 Dashboard 核心 4 项 + 预算占位）。
 *
 * - 默认区间为本月（服务器本地时区自然月）；趋势默认最近 30 天。
 * - 自定义 from/to（YYYY-MM-DD）闭区间；from 缺失取 to 所在月 1 日，to 缺失取 from 所在月最后一日。
 * - 所有统计必须带 `deletedAt: null`，软删账目不计入。
 * - 金额出参为两位小数字符串（统一经 money()），占比 percentage 为 number。
 */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 日期辅助
  // ============================================================

  /** 'YYYY-MM-DD' → 本地零点 Date */
  private parseLocal(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  private addDays(date: Date, n: number): Date {
    const next = new Date(date);
    next.setDate(next.getDate() + n);
    return next;
  }

  /** Date → 本地 YYYY-MM-DD（对本地构造的区间日期用） */
  private ymdLocal(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** DB 读回的 @db.Date（UTC 零点）→ 稳定 YYYY-MM-DD */
  private ymdUtc(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private startOfToday(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  private assertFromLteTo(from: string | undefined, to: string | undefined): void {
    if (from && to && from > to) {
      throw new BusinessException(BusinessCode.BUSINESS_VALIDATION, 'from 不能晚于 to');
    }
  }

  /** 汇总/占比类默认区间：本月或自定义（REQUIREMENTS §8.4.6） */
  private resolveRange(q: QueryReportsDto): DateRange {
    const now = new Date();
    if (q.from || q.to) {
      this.assertFromLteTo(q.from, q.to);
      if (q.from && q.to) {
        return { start: this.parseLocal(q.from), end: this.addDays(this.parseLocal(q.to), 1) };
      }
      if (q.from) {
        const f = this.parseLocal(q.from);
        return { start: f, end: new Date(f.getFullYear(), f.getMonth() + 1, 1) };
      }
      const t = this.parseLocal(q.to as string);
      return { start: new Date(t.getFullYear(), t.getMonth(), 1), end: this.addDays(t, 1) };
    }
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }

  /** 趋势默认区间：最近 30 天 */
  private resolveTrendRange(q: QueryReportsDto): DateRange {
    this.assertFromLteTo(q.from, q.to);
    const todayStart = this.startOfToday();
    let start: Date;
    let end: Date;
    if (q.from && q.to) {
      start = this.parseLocal(q.from);
      end = this.addDays(this.parseLocal(q.to), 1);
    } else if (q.from) {
      start = this.parseLocal(q.from);
      end = this.addDays(todayStart, 1);
    } else if (q.to) {
      end = this.addDays(this.parseLocal(q.to), 1);
      start = this.addDays(end, -30);
    } else {
      end = this.addDays(todayStart, 1);
      start = this.addDays(end, -30);
    }
    return { start, end };
  }

  private monthSums(userId: number, q: QueryReportsDto) {
    const { start, end } = this.resolveRange(q);
    return this.prisma.transaction.groupBy({
      by: ['type'],
      where: { ...scope(userId), date: { gte: start, lt: end } },
      _sum: { amount: true },
    });
  }

  // ============================================================
  // 接口实现
  // ============================================================

  async summary(userId: number, q: QueryReportsDto) {
    const rows = await this.monthSums(userId, q);
    const income = rows.find((r) => r.type === 'INCOME')?._sum.amount ?? new Prisma.Decimal(0);
    const expense = rows.find((r) => r.type === 'EXPENSE')?._sum.amount ?? new Prisma.Decimal(0);
    return {
      income: money(income),
      expense: money(expense),
      balance: money(income.minus(expense)),
    };
  }

  async trend(userId: number, q: QueryReportsDto) {
    const { start, end } = this.resolveTrendRange(q);

    const rows = await this.prisma.transaction.groupBy({
      by: ['date', 'type'],
      where: { ...scope(userId), date: { gte: start, lt: end } },
      _sum: { amount: true },
      orderBy: { date: 'asc' },
    });

    const byDay = new Map<string, { income: Prisma.Decimal; expense: Prisma.Decimal }>();
    for (const r of rows) {
      const key = this.ymdUtc(r.date);
      const entry = byDay.get(key) ?? {
        income: new Prisma.Decimal(0),
        expense: new Prisma.Decimal(0),
      };
      if (r.type === 'INCOME') entry.income = entry.income.plus(r._sum.amount ?? 0);
      else entry.expense = entry.expense.plus(r._sum.amount ?? 0);
      byDay.set(key, entry);
    }

    // 逐日补齐（缺数据的日期填 0），从 start 到 end 前一天
    const result: { date: string; income: string; expense: string }[] = [];
    for (let cur = start; cur < end; cur = this.addDays(cur, 1)) {
      const key = this.ymdLocal(cur);
      const g = byDay.get(key) ?? { income: new Prisma.Decimal(0), expense: new Prisma.Decimal(0) };
      result.push({ date: key, income: money(g.income), expense: money(g.expense) });
    }
    return result;
  }

  async accountBalances(userId: number) {
    const rows = await this.prisma.account.findMany({
      where: { userId },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        type: true,
        currentBalance: true,
        enabled: true,
      },
    });
    return rows.map((a) => ({ ...a, currentBalance: money(a.currentBalance) }));
  }

  async topCategories(userId: number, q: QueryReportsDto) {
    const type = q.type ?? ('EXPENSE' as TransactionType);
    const limit = q.limit ?? 5;
    const { start, end } = this.resolveRange(q);

    const rows = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { ...scope(userId), type, date: { gte: start, lt: end } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: limit,
    });

    const names = await this.categoryNames(
      userId,
      rows.map((r) => r.categoryId),
    );
    return rows.map((r) => ({
      categoryId: r.categoryId,
      name: names.get(r.categoryId) ?? '',
      amount: money(r._sum.amount),
    }));
  }

  async categoryBreakdown(userId: number, q: QueryReportsDto) {
    const type = q.type ?? ('EXPENSE' as TransactionType);
    const { start, end } = this.resolveRange(q);

    const rows = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { ...scope(userId), type, date: { gte: start, lt: end } },
      _sum: { amount: true },
    });

    const names = await this.categoryNames(
      userId,
      rows.map((r) => r.categoryId),
    );
    const items = rows.map((r) => ({
      categoryId: r.categoryId,
      name: names.get(r.categoryId) ?? '',
      amount: r._sum.amount ?? new Prisma.Decimal(0),
    }));
    const total = items.reduce((s, it) => s.plus(it.amount), new Prisma.Decimal(0));

    // 先按金额（Decimal）降序，再输出为两位小数字符串
    items.sort((a, b) => Number(b.amount.minus(a.amount)));
    return items.map((it) => ({
      categoryId: it.categoryId,
      name: it.name,
      amount: money(it.amount),
      percentage: total.isZero() ? 0 : Number(it.amount.div(total).mul(100).toFixed(2)),
    }));
  }

  /** 预算执行进度：第一阶段返回空数组（预算业务在阶段 5） */
  budgetProgress(userId: number) {
    void userId;
    return [];
  }

  // ============================================================
  // 内部工具
  // ============================================================

  private async categoryNames(userId: number, ids: number[]): Promise<Map<number, string>> {
    if (ids.length === 0) return new Map();
    const cats = await this.prisma.category.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true, name: true },
    });
    return new Map(cats.map((c) => [c.id, c.name]));
  }
}
