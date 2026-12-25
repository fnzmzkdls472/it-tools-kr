// 붙여 넣은 글을 시트 모양으로 바꾼다. 엑셀이나 은행 화면에서 긁은 표는 탭으로 나뉘어 있다
import { scan } from '../rescue/csv.js';
import { readLines } from './lines.js';

export function rowsOf(text, kind) {
  const rows = [];
  let fee = 0; // 글 위에 한 번만 적은 낼 돈
  if (text.includes('\t')) {
    scan(text, '\t', cells => rows.push(cells));
  }
  else if (kind === 'list') {
    const made = readLines(text);
    rows.push(...made.rows);
    fee = made.fee;
  }
  else {
    scan(text, ',', cells => rows.push(cells));
  }
  const wide = Math.max(0, ...rows.map(x => x.length));
  return { name: '', state: 'visible', fee, rows: rows.map(cells => Array.from({ length: wide }, (_, i) => cells[i] ?? '')) };
}
