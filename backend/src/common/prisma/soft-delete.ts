/**
 * 软删除查询辅助（阶段 3）。
 *
 * 账目（Transaction）采用软删除：删除时写 `deletedAt`，查询时 `deletedAt = null`。
 * 为避免某处漏掉过滤导致软删账目污染余额 / 列表 / 报表，统一用本文件的常量展开：
 *
 *   const where: Prisma.TransactionWhereInput = { ...scope(userId) };
 *
 * 或仅需要 deletedAt 条件时用 `ACTIVE`。
 * 注意：Account / Category / Tag 本阶段不做软删，其查询无需展开（管理页阶段再议）。
 */
export const ACTIVE = { deletedAt: null } as const;

/** userId + 未软删 组合条件 */
export const scope = (userId: number) => ({ userId, deletedAt: null });
