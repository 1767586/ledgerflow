/**
 * 极简 CSV 工具（导入 / 导出共用，不引入第三方依赖）。
 *
 * 支持：
 *   - 引号包裹（内含逗号 / 引号 / 换行 / 回车）的单元格；
 *   - 单元格内引号用 `""` 转义；
 *   - CRLF / LF 换行。
 *
 * 约定：parseCsv 不做任何 trim；调用方自行 trim。
 */

/** UTF-8 BOM：加在导出 / 模板文件头部，便于 Excel 正确识别中文 */
export const CSV_BOM = String.fromCharCode(0xfeff);

/** 单元格是否需要加引号 */
function needsQuote(cell: string): boolean {
  return /[",\r\n]/.test(cell);
}

/** 单个单元格 → CSV 字段（需要时加引号并转义内嵌引号） */
export function escapeCsvCell(value: unknown): string {
  const cell = value == null ? '' : String(value);
  return needsQuote(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

/** 若干行 → CSV 文本（行尾统一 LF；文件头 BOM 由调用方按需追加） */
export function toCsv(rows: unknown[][]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

/** 移除首字符 BOM（解析前调用） */
export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * CSV 文本 → 二维数组。保留空行与行序（供行号定位错误），不做 trim。
 * 支持单元格内换行；字段首尾空格保留原样。
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = '';
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  // 逐字符状态机：正常/引号两种状态
  const src = stripBom(text);
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        // 连续两个引号 → 转义的单引号；否则结束引号状态
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      pushField();
    } else if (ch === '\n') {
      // 去掉 \r\n 里的 \r（单独 \r 视作数据保留）
      if (field.endsWith('\r')) field = field.slice(0, -1);
      pushRow();
    } else {
      field += ch;
    }
  }
  // 收尾：文件可能不以换行结尾
  if (field.length > 0 || row.length > 0) {
    pushRow();
  }
  return rows;
}
