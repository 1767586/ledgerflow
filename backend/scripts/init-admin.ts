/**
 * 管理员初始化 CLI（REQUIREMENTS §6.1 / `npm run init:admin`）。
 *
 * 用法：
 *   cd backend && npm run init:admin
 *
 * 行为：
 *   - 交互式询问用户名与密码（密码不回显）；
 *   - 已存在管理员时询问是否重置（需输入现有用户名确认）；
 *   - 创建成功后立即幂等写入 16 个预置分类；
 *   - 任何日志**不打印明文密码**；
 *   - 数据库不可达时给出明确错误并以非零退出码退出。
 */

import * as readline from 'node:readline';
import * as bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { seedCategoriesForUser } from '../src/modules/bootstrap/categories.seed';

const BCRYPT_COST = 10;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{4,32}$/;
const MIN_PASSWORD_LEN = 8;
const MAX_PASSWORD_LEN = 128;

function prompt(rl: readline.Interface, question: string, silent = false): Promise<string> {
  return new Promise((resolve, reject) => {
    if (silent) {
      // 通过 mute 控制台输出实现密码不回显（readline 不直接支持）
      const mutableStdout = process.stdout as unknown as { write: (s: string) => boolean };
      const origWrite = mutableStdout.write.bind(process.stdout);
      mutableStdout.write = (s: string): boolean => {
        if (s.startsWith(question)) {
          return origWrite(s);
        }
        return true;
      };
      rl.question(question, (answer) => {
        mutableStdout.write = origWrite;
        process.stdout.write('\n');
        resolve(answer);
      });
    } else {
      rl.question(question, (answer) => resolve(answer));
    }
  });
}

async function readUsername(rl: readline.Interface, label: string): Promise<string> {
  while (true) {
    const v = (await prompt(rl, `${label} 用户名 (4-32, [a-zA-Z0-9_.-]): `)).trim();
    if (USERNAME_RE.test(v)) return v;
    // eslint-disable-next-line no-console
    console.log('  ✗ 用户名不合法，请重试');
  }
}

async function readPassword(rl: readline.Interface, label: string): Promise<string> {
  while (true) {
    const v = (await prompt(rl, `${label} 密码 (>=${MIN_PASSWORD_LEN}, 输入隐藏): `, true)).trim();
    if (v.length >= MIN_PASSWORD_LEN && v.length <= MAX_PASSWORD_LEN) return v;
    // eslint-disable-next-line no-console
    console.log('  ✗ 密码长度不合法，请重试');
  }
}

async function confirmReset(rl: readline.Interface, existingUsername: string): Promise<boolean> {
  const confirmUser = (await prompt(rl, `已存在管理员 "${existingUsername}"，是否重置？输入该用户名以确认，其他输入取消: `)).trim();
  return confirmUser === existingUsername;
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    // eslint-disable-next-line no-console
    console.error('[init:admin] DATABASE_URL 未设置；请在 backend/.env 中配置');
    process.exit(2);
  }

  const prisma = new PrismaClient();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    const existing = await prisma.user.findMany({ select: { id: true, username: true } });
    if (existing.length > 0) {
      const target = existing[0];
      const ok = await confirmReset(rl, target.username);
      if (!ok) {
        // eslint-disable-next-line no-console
        console.log('[init:admin] 用户取消，未做任何修改');
        return;
      }
      const newUsername = await readUsername(rl, '新');
      const newPassword = await readPassword(rl, '新');
      const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);

      await prisma.$transaction([
        prisma.refreshToken.updateMany({
          where: { userId: target.id, revoked: false },
          data: { revoked: true },
        }),
        prisma.user.update({
          where: { id: target.id },
          data: { username: newUsername, passwordHash },
        }),
      ]);

      const summary = await seedCategoriesForUser(prisma, target.id);
      // eslint-disable-next-line no-console
      console.log(
        `[init:admin] 已重置管理员 id=${target.id} username=${newUsername}; 分类 inserted=${summary.inserted} skipped=${summary.skipped}`,
      );
      return;
    }

    // 无管理员：创建
    const username = await readUsername(rl, '请输入');
    const password = await readPassword(rl, '请输入');
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    const user = await prisma.user.create({ data: { username, passwordHash } });
    const summary = await seedCategoriesForUser(prisma, user.id);
    // eslint-disable-next-line no-console
    console.log(
      `[init:admin] 已创建管理员 id=${user.id} username=${username}; 分类 inserted=${summary.inserted} skipped=${summary.skipped}`,
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[init:admin] 失败:', (err as Error).message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main();