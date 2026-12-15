import { HttpStatus, Injectable } from '@nestjs/common';
import { AccountType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { scope } from '../../common/prisma/soft-delete';
import { money } from '../../common/utils/money';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
import { QueryAccountsDto } from './dto/query-accounts.dto';

/** 账户响应（余额固定为两位小数字符串） */
export interface AccountItem {
  id: number;
  name: string;
  type: AccountType;
  initialBalance: string;
  currentBalance: string;
  note: string | null;
  enabled: boolean;
}

/** 删除 / 停用结果（mode 供前端提示） */
export interface DeleteResult {
  deleted: true;
  mode: 'hard' | 'disabled';
}

/**
 * 账户服务（完整 CRUD + 停用 / 删除策略 + 余额重算，REQUIREMENTS §8.4.2 / §5.1 / §5.2）。
 *
 * ## 余额约定
 *   currentBalance = initialBalance + SUM(有效收入) - SUM(有效支出)
 * 有效 = `deletedAt IS NULL`。编辑 initialBalance 后必须同事务内整体重算该账户余额
 * （与 transactions.service 的 recalcBalance 等价的独立实现，避免跨模块耦合）。
 *
 * ## 删除策略（§5.2）
 *   被任一账目引用 → 只能停用（enabled=false，行保留，历史账目仍展示原名）；
 *   无引用 → 硬删除（彻底移除）。引用判断包含软删账目（含 deletedAt 的记录仍持 FK），
 *   避免 Prisma 外键 Restrict 报 P2003。
 */
@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 余额全量重算
  // ============================================================

  /** 事务内按公式整体重算账户余额（有效 = deletedAt IS NULL） */
  private async recalcBalance(
    tx: Prisma.TransactionClient,
    userId: number,
    accountId: number,
  ): Promise<Prisma.Decimal> {
    const account = await tx.account.findFirst({
      where: { id: accountId, userId },
      select: { id: true, initialBalance: true },
    });
    if (!account) return new Prisma.Decimal(0); // 账户已不存在则忽略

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
    return balance;
  }

  // ============================================================
  // 响应映射
  // ============================================================

  private map(a: {
    id: number;
    name: string;
    type: AccountType;
    initialBalance: Prisma.Decimal;
    currentBalance: Prisma.Decimal;
    note: string | null;
    enabled: boolean;
  }): AccountItem {
    return {
      id: a.id,
      name: a.name,
      type: a.type,
      initialBalance: money(a.initialBalance),
      currentBalance: money(a.currentBalance),
      note: a.note,
      enabled: a.enabled,
    };
  }

  // ============================================================
  // CRUD
  // ============================================================

  async create(userId: number, dto: CreateAccountDto) {
    const initialBalance = new Prisma.Decimal(dto.initialBalance);
    const account = await this.prisma.account.create({
      data: {
        userId,
        name: dto.name,
        type: dto.type,
        initialBalance,
        currentBalance: initialBalance,
        note: dto.note ?? null,
        enabled: true,
      },
    });
    return this.map(account);
  }

  /**
   * 账户列表。默认只返回启用项（账目表单下拉的既有契约）；
   * includeDisabled=true 时返回含停用项的全量（管理页用）。裸数组、不分页。
   */
  async list(userId: number, query: QueryAccountsDto = {}) {
    const rows = await this.prisma.account.findMany({
      where: { userId, ...(query.includeDisabled ? {} : { enabled: true }) },
      orderBy: [{ id: 'asc' }],
    });
    return rows.map((a) => this.map(a));
  }

  async findOne(userId: number, id: number) {
    const account = await this.prisma.account.findFirst({
      where: { id, userId },
    });
    if (!account) {
      throw new BusinessException(
        BusinessCode.NOT_FOUND,
        '账户不存在',
        undefined,
        HttpStatus.NOT_FOUND,
      );
    }
    return this.map(account);
  }

  /** 编辑账户；initialBalance 变更时同事务内重算余额 */
  async update(userId: number, id: number, dto: UpdateAccountDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.account.findFirst({ where: { id, userId } });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '账户不存在',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }

      const data: Prisma.AccountUncheckedUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name;
      if (dto.type !== undefined) data.type = dto.type;
      if (dto.note !== undefined) data.note = dto.note;
      if (dto.enabled !== undefined) data.enabled = dto.enabled;
      if (dto.initialBalance !== undefined) {
        data.initialBalance = new Prisma.Decimal(dto.initialBalance);
      }

      await tx.account.update({ where: { id }, data });

      // initialBalance 变更 → 同事务整体重算 currentBalance（recalcBalance 内部已写回）
      if (dto.initialBalance !== undefined) {
        await this.recalcBalance(tx, userId, id);
      }

      const final = await tx.account.findFirstOrThrow({ where: { id } });
      return this.map(final);
    });
  }

  /**
   * 删除账户（§5.2）：被任一账目引用（含软删）→ 停用；否则硬删除。
   * 返回 mode 供前端提示。
   */
  async remove(userId: number, id: number): Promise<DeleteResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.account.findFirst({ where: { id, userId } });
      if (!existing) {
        throw new BusinessException(
          BusinessCode.NOT_FOUND,
          '账户不存在',
          undefined,
          HttpStatus.NOT_FOUND,
        );
      }
      const referenced = await tx.transaction.count({ where: { accountId: id } });
      if (referenced > 0) {
        await tx.account.update({ where: { id }, data: { enabled: false } });
        return { deleted: true, mode: 'disabled' as const };
      }
      await tx.account.delete({ where: { id } });
      return { deleted: true, mode: 'hard' as const };
    });
  }

  // ============================================================
  // 余额重算接口（§5.1 / §8.4.2）
  // ============================================================

  /** 重算单个账户余额 */
  async recalculate(userId: number, id: number) {
    await this.findOne(userId, id); // 校验存在（复用：抛 404）
    const balance = await this.prisma.$transaction(async (tx) =>
      this.recalcBalance(tx, userId, id),
    );
    return { id, currentBalance: money(balance) };
  }

  /** 重算全部账户余额（体检 / 修复入口） */
  async recalculateAll(userId: number) {
    const accountIds = await this.prisma.account.findMany({
      where: { userId },
      select: { id: true },
    });
    await this.prisma.$transaction(async (tx) => {
      for (const { id } of accountIds) {
        await this.recalcBalance(tx, userId, id);
      }
    });
    return { updated: accountIds.length };
  }
}
