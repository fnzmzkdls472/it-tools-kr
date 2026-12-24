// 엑셀 2003 의 XML 문서를 읽는다. 그룹웨어나 관리 프로그램이 .xls 라는 이름으로 내려 주는 일이 많다. 끊긴 것도 읽을 수 있는 데까지 읽는다
import { plain } from '../check/book.js';
import { dayOf } from './columns.js';

const CELL = /<(?:ss:)?(Row|Cell)\b([^>]*?)(\/?)>/g;
const DATA = /<(?:ss:)?Data\b([^>]*)>([\s\S]*?)<\/(?:ss:)?Data>/;
const mark = (text, name) => new RegExp(`\\s(?:ss:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(text)?.slice(1).find(x => x !== undefined);

function valueOf(body) {
  const [, marks, inside] = DATA.exec(body) ?? [];
  if (inside === undefined) {
    return '';
  }
  const text = plain(inside.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^<>]*>/g, ''));
  const type = mark(marks, 'Type');
  if (type === 'Number' && text.trim() && Number.isFinite(Number(text))) {
    return Number(text);
  }
  if (type === 'DateTime') {
    return dayOf(text) ? text.replace('T00:00:00.000', '').replace('.000', '') : text;
  }
  return type === 'Boolean' ? (text === '1' ? 'TRUE' : 'FALSE') : text;
}

// [{ name, rows, merges }]
export function sheetsOfXml(text) {
  const starts = Array.from(text.matchAll(/<(?:ss:)?Worksheet\b([^>]*)>/g));
  return starts.map((found, i) => {
    const xml = text.slice(found.index + found[0].length, starts[i + 1]?.index ?? text.length);
    const [rows, merges] = [[], []];
    let [row, col] = [-1, 0];
    for (const cell of xml.matchAll(CELL)) {
      const [all, name, marks, empty] = cell;
      const at = Number(mark(marks, 'Index') ?? 0);
      if (name === 'Row') {
        row = at > row + 1 && at < 1048577 ? at - 1 : row + 1;
        col = 0;
        while (rows.length <= row) {
          rows.push([]);
        }
        continue;
      }
      col = at > 0 && at < 16385 ? at - 1 : col;
      row = Math.max(row, 0);
      rows[row] ??= [];
      const start = cell.index + all.length;
      const end = empty ? start : xml.slice(start, start + 200000).search(/<\/(?:ss:)?Cell>/);
      const value = empty || end < 0 ? '' : valueOf(xml.slice(start, start + end));
      while (rows[row].length <= col) {
        rows[row].push('');
      }
      rows[row][col] = value;
      const [across, down] = ['MergeAcross', 'MergeDown'].map(x => Math.min(Number(mark(marks, x) ?? 0) || 0, 16000));
      (across || down) && merges.push([row, col, row + down, col + across]);
      col += across + 1;
    }
    return { name: plain(mark(found[1], 'Name') ?? `시트 ${i + 1}`), rows, merges };
  });
}
