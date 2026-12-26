// 줄과 칸을 새 파일로 적는다. .xlsx, .xls, CSV
import { COLS, ROWS, xls } from '../office/xls-write.js';
import { wide } from '../rescue/table.js';
import { inBatches, write } from '../rescue/grid.js';
import { toKorean } from '../rescue/letters.js';

const sizeOf = value => Array.from(String(value)).reduce((n, c) => n + (c > '\u1100' ? 2 : 1), 0);
export const widths = rows => Array.from({ length: rows.reduce((n, x) => Math.max(n, x.length), 1) }, (_, i) => Math.min(44, Math.max(6, ...rows.slice(0, 200).map(x => sizeOf(x[i] ?? '')))));
function line(cells, sign) {
  return `${cells.map((x) => {
  const text = String(x ?? '');
  return text.includes(sign) || /["\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}).join(sign)}\r\n`;
}

// csv: { code: 'euc-kr' 이면 옛 방식, bom: 앞에 표시를 붙일지, sign: 나누는 기호 }
export function csv(rows, { code = 'utf-8', bom = true, sign = ',' } = {}) {
  const text = rows.map(cells => line(cells, sign)).join('');
  if (/euc-kr|cp949/i.test(code)) {
    return { parts: [toKorean(text).bytes], lost: toKorean(text).lost };
  }
  return { parts: [new TextEncoder().encode((bom ? '\uFEFF' : '') + text)], lost: 0 };
}

// 줄과 칸을 새 엑셀의 시트 하나로. head: 제목 줄이 몇 번째인지
export function sheetOf({ sheet, rows, head = 0 }) {
  const columns = widths(rows).map((wide, i) => ({ type: rows.slice(head + 1).some(x => typeof x[i] === 'string' && x[i]) ? 'text' : 'number', form: '', wide }));
  return { name: sheet, columns, head, count: rows.length, calm: true, batches: inBatches(rows.map(x => x.slice(0, Math.max(1, wide(x))))) };
}

// type: 'xlsx', 'xls', 'csv'. head: 제목 줄이 몇 번째인지. 옛 엑셀에 다 들어가지 않으면 undefined
export async function sheetFile({ sheet, rows, head = 0, type = 'xlsx', csv: how }) {
  if (type === 'csv') {
    return csv(rows, how);
  }
  const wides = widths(rows);
  if (type === 'xls') {
    return rows.length <= ROWS && wides.length <= COLS ? { parts: [xls([{ name: sheet, rows, head, wide: wides }])], lost: 0 } : undefined;
  }
  return { parts: await write([sheetOf({ sheet, rows, head })]), lost: 0 };
}
