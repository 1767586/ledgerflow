/**
 * 金额展示工具。后端金额统一为两位小数字符串（"123.45"），
 * 展示时格式化；图表如需 number 仅在图表数据适配层局部 Number(value)。
 */

/** "12345.67" → "12,345.67"（带千分位、两位小数） */
export function formatMoney(value: string): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString('zh-CN', { minimumFractionDigits: 2 }) : value;
}

/** 带货币符号的金额展示：¥ 12,345.67 */
export function yuan(value: string): string {
  return `¥ ${formatMoney(value)}`;
}
