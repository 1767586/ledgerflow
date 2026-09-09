/**
 * 独立分类种子 CLI（`npm run seed:categories`）。
 *
 * 默认对当前数据库的**所有** User 幂等写入（每个用户一份）。
 * 也可通过环境变量 SEED_USER_ID 限定到单个用户。
 *
 * 该脚本仅作为运维 / 调试入口；管理员初始化已包含自动种子。
 */

import { PrismaClient } from '@prisma/client';
import { seedCategoriesForUser } from '../src/modules/bootstrap/categories.seed';

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    // eslint-disable-next-line no-console
    console.error('[seed:categories] DATABASE_URL 未设置；请在 backend/.env 中配置');
    process.exit(2);
  }
  const prisma = new PrismaClient();
  try {
    const singleUserId = process.env.SEED_USER_ID ? Number(process.env.SEED_USER_ID) : null;
    if (singleUserId) {
      const summary = await seedCategoriesForUser(prisma, singleUserId);
      // eslint-disable-next-line no-console
      console.log(
        `[seed:categories] user=${summary.userId} total=${summary.total} inserted=${summary.inserted} skipped=${summary.skipped}`,
      );
    } else {
      const users = await prisma.user.findMany({ select: { id: true, username: true } });
      if (users.length === 0) {
        // eslint-disable-next-line no-console
        console.log('[seed:categories] no users in database; nothing to do');
        return;
      }
      for (const u of users) {
        const summary = await seedCategoriesForUser(prisma, u.id);
        // eslint-disable-next-line no-console
        console.log(
          `[seed:categories] user=${u.id} (${u.username}) total=${summary.total} inserted=${summary.inserted} skipped=${summary.skipped}`,
        );
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error('[seed:categories] failed:', err);
  process.exit(1);
});