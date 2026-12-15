/**
 * 系统预置分类种子（REQUIREMENTS §4.1.4 / §12.2）。
 *
 * 共 16 个，全部为根级分类（parentId = NULL），type 固定（10 支出 + 6 收入）。
 *
 * 幂等保证：按 (userId, type, name) 查找现有分类，已存在则跳过，不存在则创建。
 * 同一用户重复执行不会产生重复行；不同用户互不影响（每个管理员都有自己的种子）。
 *
 * 入口：
 *   - auth.service.ts（首次设置管理员时在事务内调用）
 *   - scripts/seed-categories.ts（独立重放：`npm run seed:categories`）
 *   - scripts/init-admin.ts（CLI 创建管理员后调用）
 */

import { CategoryType, PrismaClient } from '@prisma/client';

export const SYSTEM_CATEGORIES: ReadonlyArray<{
  name: string;
  type: CategoryType;
  sortOrder: number;
}> = [
  // 支出 10
  { name: '餐饮', type: 'EXPENSE', sortOrder: 10 },
  { name: '交通', type: 'EXPENSE', sortOrder: 20 },
  { name: '购物', type: 'EXPENSE', sortOrder: 30 },
  { name: '学习', type: 'EXPENSE', sortOrder: 40 },
  { name: '娱乐', type: 'EXPENSE', sortOrder: 50 },
  { name: '住房', type: 'EXPENSE', sortOrder: 60 },
  { name: '医疗', type: 'EXPENSE', sortOrder: 70 },
  { name: '通讯', type: 'EXPENSE', sortOrder: 80 },
  { name: '日用', type: 'EXPENSE', sortOrder: 90 },
  { name: '其他支出', type: 'EXPENSE', sortOrder: 100 },
  // 收入 6
  { name: '生活费', type: 'INCOME', sortOrder: 10 },
  { name: '工资', type: 'INCOME', sortOrder: 20 },
  { name: '奖学金', type: 'INCOME', sortOrder: 30 },
  { name: '兼职', type: 'INCOME', sortOrder: 40 },
  { name: '红包', type: 'INCOME', sortOrder: 50 },
  { name: '其他收入', type: 'INCOME', sortOrder: 60 },
];

export interface SeedSummary {
  userId: number;
  inserted: number;
  skipped: number;
  total: number;
}

/**
 * 为指定用户幂等写入 16 个系统预置分类。
 * 仅创建根级（parentId = NULL）。
 */
export async function seedCategoriesForUser(
  prisma: Pick<PrismaClient, 'category'>,
  userId: number,
): Promise<SeedSummary> {
  let inserted = 0;
  let skipped = 0;

  for (const c of SYSTEM_CATEGORIES) {
    const existing = await prisma.category.findFirst({
      where: { userId, type: c.type, name: c.name, parentId: null },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    await prisma.category.create({
      data: {
        userId,
        name: c.name,
        type: c.type,
        parentId: null,
        system: true,
        enabled: true,
        sortOrder: c.sortOrder,
      },
    });
    inserted += 1;
  }

  return {
    userId,
    inserted,
    skipped,
    total: SYSTEM_CATEGORIES.length,
  };
}
