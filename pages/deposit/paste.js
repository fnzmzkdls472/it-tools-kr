// 붙여 넣은 글을 시트 모양으로 바꾼다. 엑셀이나 은행 화면에서 긁은 표는 탭으로 나뉘어 있다
import { scan } from '../rescue/csv.js';
import { readLines } from './lines.js';

// 탭이 있어도 표가 아닌 글. 절반이 안 되는 줄에만 있거나 줄 끝에만 있다. 따옴표로 묶은 칸이 있으면 엑셀에서 긁은 표다
function isProse(text) {
  const lines = text.split(/\r?\n/).filter(x => x.trim());
  return !/\t"/.test(text) && (!lines.some(x => x.trim().includes('\t')) || lines.filter(x => x.includes('\t')).length * 2 < lines.length);
}
export function rowsOf(given, kind) {
  const said = kind === 'list' ? given.replace(/^( *(?:\(?\d{1,3}\s*[.)]|[•·○●■□▪*-]))\t+/gm, '$1 ') : given; // 워드의 번호 목록은 '1.' 뒤가 탭이다
  const text = kind === 'list' && isProse(said) ? said.replace(/\t+/g, ' ') : said;
  const rows = [];
  let [fee, rest] = [0, []]; // 글 위에 한 번만 적은 낼 돈, 이름으로 읽지 않은 줄
  if (text.includes('\t')) {
    scan(text, '\t', cells => rows.push(cells));
  }
  else if (kind === 'list') {
    const made = readLines(text);
    rows.push(...made.rows);
    [fee, rest] = [made.fee, made.rest ?? []];
  }
  else {
    scan(text, ',', cells => rows.push(cells));
  }
  const wide = Math.max(0, ...rows.map(x => x.length));
  return { name: '', state: 'visible', fee, rest, rows: rows.map(cells => Array.from({ length: wide }, (_, i) => cells[i] ?? '')) };
}
