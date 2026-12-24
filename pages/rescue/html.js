// 웹 화면의 표를 읽는다. 엑셀 단추를 누르면 웹 화면을 그대로 .xls 로 내려 주는 곳이 많다. 작업자(worker)에는 DOMParser 가 없어서 직접 읽는다
import { plain } from '../check/book.js';
import { dayOf } from './columns.js';

const TAG = /<!--(?!\[if)[\s\S]*?-->|<[!?][^>]*>|<(\/?)([a-z][\w:-]*)((?:"[^"]{0,9999}"|'[^']{0,9999}'|[^'">])*)>/gi;
const NAMED = { nbsp: ' ', middot: '·', hellip: '…', copy: '©', reg: '®', trade: '™', laquo: '«', raquo: '»', times: '×', deg: '°', bull: '•', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', yen: '¥', won: '₩', sup2: '²', sup3: '³', frac12: '½', rarr: '→', larr: '←' };
const said = text => plain(text.replace(/&(\w+);/g, (all, name) => NAMED[name] ?? all)).replace(/\u00A0/g, ' ');
const mark = (text, name) => new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(text)?.slice(1).find(x => x !== undefined);
const BLOCK = /^(?:p|div|li|h[1-6]|tr)$/i;

function close(cell) {
  const text = cell.text.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/^\n+|\n+$/g, '').trim();
  const whole = said(text) || said(cell.typed);
  return cell.number !== undefined && !dayOf(whole) ? cell.number : (cell.plain && whole && !whole.includes('"') ? `="${whole}"` : whole);
}

// { tables: [{ rows, merges }], title, words: 표 밖의 글, cut: 표가 닫히지 않은 채 끝났는지 }
export function tablesOf(html) {
  const [tables, open] = [[], []];
  let [words, title, at, quiet] = ['', '', 0, '']; // quiet: 읽지 않고 지나갈 꼬리표
  const now = () => open[open.length - 1];
  const say = (text) => {
    const cell = now()?.cell;
    if (cell) {
      cell.text += text;
    }
    else if (words.length < 2000) {
      words += text;
    }
  };
  const endCell = (table) => {
    if (table?.cell) {
      const { row, col, down, right } = table.cell;
      table.rows[row][col] = close(table.cell);
      (down > 1 || right > 1) && table.merges.push([row, col, row + down - 1, col + right - 1]);
      table.cell = undefined;
    }
  };
  for (const found of html.matchAll(TAG)) {
    const [all, end, tag, marks = ''] = found;
    if (!quiet && found.index > at) {
      say(html.slice(at, found.index).replace(/\s+/g, ' '));
    }
    if (quiet === 'title' && end) {
      title = said(html.slice(at, found.index)).trim();
    }
    at = found.index + all.length;
    const name = tag?.toLowerCase();
    if (!name || (quiet && !(end && name === quiet))) {
      continue;
    }
    if (quiet) {
      quiet = '';
      continue;
    }
    const table = now();
    if (!end && ['script', 'style', 'title', 'xml'].includes(name)) {
      quiet = name;
    }
    else if (name === 'table') {
      if (end) {
        endCell(table);
        open.pop();
      }
      else {
        const one = { rows: [], merges: [], held: [] }; // held: 위에서 내려온 칸이 차지한 자리
        tables.push(one);
        open.push(one);
      }
    }
    else if (table && name === 'tr' && !end) {
      endCell(table);
      table.rows.push([]);
    }
    else if (table && (name === 'td' || name === 'th')) {
      endCell(table);
      if (!end) {
        table.rows.length || table.rows.push([]);
        const row = table.rows.length - 1;
        const held = table.held[row] ??= new Set();
        let col = table.rows[row].length;
        while (held.has(col)) {
          col += 1;
        }
        const [down, right] = ['rowspan', 'colspan'].map(x => Math.max(1, Math.min(Number.parseInt(mark(marks, x) ?? '1', 10) || 1, 1000)));
        for (let r = 0; r < down; r++) {
          const some = table.held[row + r] ??= new Set();
          for (let c = 0; c < right; c++) {
            some.add(col + c);
          }
        }
        while (table.rows[row].length < col + right) {
          table.rows[row].push('');
        }
        const number = mark(marks, 'x:num');
        table.cell = { row, col, down, right, text: '', typed: '', number: number && Number.isFinite(Number(number)) ? Number(number) : undefined, plain: /mso-number-format:\s*["']?\\?@|x:str/i.test(marks) };
      }
    }
    else if (name === 'br' || (BLOCK.test(name) && now()?.cell?.text.trim())) {
      say('\n');
    }
    else if (name === 'input' && now()?.cell && !/type\s*=\s*["']?(?:hidden|button|submit|image|checkbox|radio|password)/i.test(marks)) {
      now().cell.typed += mark(marks, 'value') ?? '';
    }
  }
  const cut = open.length > 0;
  open.forEach(endCell);
  const good = tables.map(({ rows, merges }) => ({ rows, merges: merges.filter(([, , bottom]) => bottom < rows.length) })).filter(({ rows }) => rows.some(row => row.some(x => x !== '' && x !== undefined)));
  return { tables: good, title, words: said(words).replace(/\s+/g, ' ').trim(), cut };
}

// 여러 표를 한 시트에 위에서 아래로 놓는다. 엑셀도 이렇게 연다
export function stack(tables) {
  const [rows, merges] = [[], []];
  tables.forEach((one, i) => {
    i && rows.push([]);
    const from = rows.length;
    rows.push(...one.rows);
    merges.push(...one.merges.map(([a, b, c, d]) => [a + from, b, c + from, d]));
  });
  return { rows, merges };
}
