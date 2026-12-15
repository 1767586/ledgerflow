import { Injectable } from '@nestjs/common';
import { CategoryType, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/exceptions/business.exception';
import { BusinessCode } from '../../common/response/api-response.dto';
import { scope } from '../../common/prisma/soft-delete';
import { CSV_BOM, parseCsv, toCsv } from './csv.util';
import { TransactionsService, ImportableRow } from './transactions.service';

/** 导入失败明细（row 为文件中的原始行号，含表头行） */
export interface ImportFailure {
  row: number;
  reason: string;
}

/** 导入结果（成功数 / 失败数 / 失败原因，失败数据不静默丢弃） */
export interface ImportResult {
  total: number;
  success: number;
  failed: number;
  failures: ImportFailure[];
  /** 空文件等整体提示（可选） */
  message?: string;
}

/** 导入 / 导出 CSV 固定列序（自行定义，需与前端模板说明保持一致） */
export const CSV_HEADER = ['type', 'amount', 'date', 'account', 'category', 'tags', 'note'];

const REQUIRED_FIELDS = ['type', 'amount', 'date', 'account', 'category'] as const;
type FieldKey = 'type' | 'amount' | 'date' | 'account' | 'category' | 'tags' | 'note';

/** 每个字段可识别的表头别名（不区分大小写，兼容中文 Excel 表头） */
const HEADER_SYNONYMS: Record<FieldKey, string[]> = {
  type: ['type', '类型'],
  amount: ['amount', '金额'],
  date: ['date', '日期'],
  account: ['account', '账户', '账户名'],
  category: ['category', '分类', '分类名'],
  tags: ['tags', '标签'],
  note: ['note', '备注'],
};

interface LookupMaps {
  accounts: Map<string, number>;
  categories: Map<string, { id: number; type: CategoryType }>;
  tags: Map<string, number>;
}

/**
 * 账目导入 / 导出 / 模板（第二阶段 P11，REQUIREMENTS §8.4.8）。
 *
 * 规则：
 *   - 模板列序见 CSV_HEADER：type,amount,date,account,category,tags,note；
 *   - type 取值 INCOME/EXPENSE（兼容 收入/支出）；date YYYY-MM-DD 且 ≤ 今天；
 *   - 账户 / 分类按**名称**匹配当前用户启用项；分类须与行 type 匹配；
 *     （分类在 parent 层可能重名 → 取 id 最小的启用项，见 csv 文档说明）
 *   - 导入采用**全有或全无**：任一行校验失败则不写任何账目，并逐行给出失败原因；
 *   - 导入写入与账户余额重算在 TransactionsService.createImportBatch 的单个事务内完成。
 */
@Injectable()
export class TransactionsIoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TransactionsService,
  ) {}

  // ============================================================
  // 模板 / 导出
  // ============================================================

  /** CSV 模板（含表头，无示例数据） */
  buildTemplate(): string {
    return CSV_BOM + toCsv([CSV_HEADER]) + '\n';
  }

  /** 导出当前用户全部有效账目为 CSV（与模板同列，可回导） */
  async exportCsv(
    userId: number,
    q: { format?: string; from?: string; to?: string },
  ): Promise<string> {
    if (q.format && q.format !== 'csv') {
      throw new BusinessException(
        BusinessCode.BUSINESS_VALIDATION,
        '导出格式仅支持 CSV（Excel(xlsx) 导出将在后续阶段提供）',
      );
    }
    if (q.from && q.to && q.from > q.to) {
      throw new BusinessException(BusinessCode.BUSINESS_VALIDATION, 'from 不能晚于 to');
    }

    const where: Prisma.TransactionWhereInput = { ...scope(userId) };
    if (q.from || q.to) {
      where.date = {
        ...(q.from ? { gte: new Date(`${q.from}T00:00:00.000Z`) } : {}),
        ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999Z`) } : {}),
      };
    }

    const rows = await this.prisma.transaction.findMany({
      where,
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      select: {
        type: true,
        amount: true,
        date: true,
        note: true,
        account: { select: { name: true } },
        category: { select: { name: true } },
        tags: { include: { tag: { select: { name: true } } } },
      },
    });

    const body = rows.map((r) => [
      r.type,
      r.amount.toFixed(2),
      r.date.toISOString().slice(0, 10),
      r.account.name,
      r.category.name,
      r.tags.map((t) => t.tag.name).join('|'),
      r.note ?? '',
    ]);
    return CSV_BOM + toCsv([CSV_HEADER, ...body]) + '\n';
  }

  // ============================================================
  // 导入
  // ============================================================

  async importFromCsv(userId: number, buffer: Buffer): Promise<ImportResult> {
    const raw = parseCsv(buffer.toString('utf8'));

    // 过滤空行 / 注释行（保留原始行号供错误定位）
    const lines = raw
      .map((cells, i) => ({ cells, lineNo: i + 1 }))
      .filter(({ cells }) => {
        const joined = cells.join('').trim();
        if (!joined) return false;
        if ((cells[0] ?? '').trim().startsWith('#')) return false;
        return true;
      });

    if (lines.length === 0) {
      return {
        total: 0,
        success: 0,
        failed: 0,
        failures: [],
        message: '空文件：未发现可导入的数据行',
      };
    }

    const header = lines[0];
    const colMap = this.mapHeader(header.cells);
    const dataLines = lines.slice(1);

    if (dataLines.length === 0) {
      return {
        total: 0,
        success: 0,
        failed: 0,
        failures: [],
        message: '文件中没有待导入的账目数据（仅表头）',
      };
    }

    if (!colMap.ok) {
      return {
        total: dataLines.length,
        success: 0,
        failed: dataLines.length,
        failures: dataLines.map((d) => ({ row: d.lineNo, reason: colMap.error })),
      };
    }

    const lookups = await this.loadLookups(userId);
    const valid: ImportableRow[] = [];
    const errors = new Map<number, string>();

    for (const line of dataLines) {
      const parsed = this.parseOne(line, colMap.map, lookups);
      if (parsed.ok) {
        valid.push(parsed.row);
      } else {
        errors.set(line.lineNo, parsed.reason);
      }
    }

    if (errors.size > 0) {
      // 全有或全无：任一行失败则不写库，逐行给原因
      const generic = `文件共 ${errors.size} 处错误，整文件未导入`;
      return {
        total: dataLines.length,
        success: 0,
        failed: dataLines.length,
        failures: dataLines.map((d) => ({
          row: d.lineNo,
          reason: errors.get(d.lineNo) ?? generic,
        })),
      };
    }

    const { created } = await this.transactions.createImportBatch(userId, valid);
    return { total: dataLines.length, success: created, failed: 0, failures: [] };
  }

  // ============================================================
  // 内部：表头与单行解析
  // ============================================================

  private mapHeader(
    cells: string[],
  ): { ok: true; map: Partial<Record<FieldKey, number>> } | { ok: false; error: string } {
    const map: Partial<Record<FieldKey, number>> = {};
    cells.forEach((cell, idx) => {
      const key = this.detectField(cell);
      if (key && map[key] === undefined) map[key] = idx;
    });
    const missing = REQUIRED_FIELDS.filter((f) => map[f] === undefined);
    if (missing.length > 0) {
      return {
        ok: false,
        error: `表头缺少必要列（${missing.join(', ')}）；模板列：${CSV_HEADER.join(',')}`,
      };
    }
    return { ok: true, map };
  }

  private detectField(cell: string): FieldKey | undefined {
    const t = cell.trim().toLowerCase();
    return (Object.keys(HEADER_SYNONYMS) as FieldKey[]).find((key) =>
      HEADER_SYNONYMS[key].some((syn) => syn.toLowerCase() === t),
    );
  }

  private parseOne(
    line: { cells: string[]; lineNo: number },
    col: Partial<Record<FieldKey, number>>,
    lookups: LookupMaps,
  ): { ok: true; row: ImportableRow } | { ok: false; reason: string } {
    const get = (key: FieldKey): string => {
      const idx = col[key];
      return idx === undefined ? '' : (line.cells[idx] ?? '').trim();
    };
    const fail = (reason: string) => ({ ok: false as const, reason });

    // type
    const typeRaw = get('type');
    const type = this.resolveType(typeRaw);
    if (!type)
      return fail(
        `行 ${line.lineNo}：类型(type)仅支持 INCOME/EXPENSE 或 收入/支出，实际“${typeRaw}”`,
      );

    // amount
    const amountStr = get('amount');
    if (!amountStr) return fail(`行 ${line.lineNo}：金额(amount)为空`);
    if (!/^\d+(\.\d{1,2})?$/.test(amountStr)) {
      return fail(
        `行 ${line.lineNo}：金额(amount)格式非法（须为正数，至多两位小数）：${amountStr}`,
      );
    }
    const amount = Number(amountStr);
    if (!(amount >= 0.01 && amount <= 9999999999.99)) {
      return fail(`行 ${line.lineNo}：金额(amount)超出范围（0.01 ~ 9999999999.99）：${amountStr}`);
    }

    // date
    const date = get('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return fail(`行 ${line.lineNo}：日期(date)格式须为 YYYY-MM-DD，实际“${date}”`);
    }
    if (date > this.todayStr()) {
      return fail(`行 ${line.lineNo}：日期(date)不能晚于今天（${this.todayStr()}）：${date}`);
    }

    // account by name
    const accountName = get('account');
    if (!accountName) return fail(`行 ${line.lineNo}：账户(account)为空`);
    const accountId = lookups.accounts.get(accountName);
    if (!accountId) return fail(`行 ${line.lineNo}：账户不存在或未启用：${accountName}`);

    // category by name + type match
    const categoryName = get('category');
    if (!categoryName) return fail(`行 ${line.lineNo}：分类(category)为空`);
    const category = lookups.categories.get(categoryName);
    if (!category || category.type !== type) {
      return fail(`行 ${line.lineNo}：分类不存在、已停用或与行类型不匹配：${categoryName}`);
    }

    // tags（可选）
    let tagIds: number[] = [];
    const tagsText = get('tags');
    if (tagsText) {
      const names = [
        ...new Set(
          tagsText
            .split(/[|;；]/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ];
      if (names.length > 10) {
        return fail(`行 ${line.lineNo}：标签最多 10 个，实际 ${names.length} 个`);
      }
      const unknown = names.filter((n) => !lookups.tags.has(n));
      if (unknown.length > 0) {
        return fail(`行 ${line.lineNo}：标签不存在或已停用：${unknown.join('、')}`);
      }
      tagIds = names.map((n) => lookups.tags.get(n) as number);
    }

    // note
    const note = get('note');
    if (note.length > 200) {
      return fail(`行 ${line.lineNo}：备注(note)不能超过 200 字符`);
    }

    return {
      ok: true,
      row: {
        type,
        amount,
        accountId,
        categoryId: category.id,
        date,
        note: note || null,
        tagIds,
      },
    };
  }

  private resolveType(raw: string): TransactionType | null {
    const t = raw.trim().toUpperCase();
    if (t === 'INCOME' || t === '收入') return 'INCOME';
    if (t === 'EXPENSE' || t === '支出') return 'EXPENSE';
    return null;
  }

  private async loadLookups(userId: number): Promise<LookupMaps> {
    const [accounts, categories, tags] = await this.prisma.$transaction([
      this.prisma.account.findMany({
        where: { userId, enabled: true },
        select: { id: true, name: true },
        orderBy: { id: 'asc' },
      }),
      this.prisma.category.findMany({
        where: { userId, enabled: true, deletedAt: null },
        select: { id: true, name: true, type: true },
        orderBy: { id: 'asc' },
      }),
      this.prisma.tag.findMany({
        where: { userId, enabled: true, deletedAt: null },
        select: { id: true, name: true },
        orderBy: { id: 'asc' },
      }),
    ]);
    return {
      accounts: new Map(accounts.map((a) => [a.name, a.id])),
      categories: new Map(categories.map((c) => [c.name, { id: c.id, type: c.type }])),
      tags: new Map(tags.map((t) => [t.name, t.id])),
    };
  }

  private todayStr(): string {
    const now = new Date();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${m}-${d}`;
  }
}
