import { Prisma } from '@prisma/client';

/**
 * Decimal → 金额字符串（固定两位小数，如 100 → "100.00"）。
 *
 * JSON 序列化边界统一使用本函数：
 *   - 金额以 Prisma Decimal 全程计算/存储（DECIMAL(12,2)），响应序列化为字符串（不覆盖 Decimal.prototype.toJSON）；
 *   - 仅用本工具在出参处补齐 DECIMAL(12,2) 的两位刻度，避免 Decimal.toString() 把 "100.00" 收成 "100"。
 */
export function money(value: Prisma.Decimal | null | undefined): string {
  return (value ?? new Prisma.Decimal(0)).toFixed(2);
}
