// 원래 엑셀 파일에 송장번호 칸만 적어 넣는다. 다른 것은 한 글자도 바꾸지 않는다. 받은 모양 그대로 올려야 하는 쇼핑몰이 있다
import { openZip } from '../check/zip.js';
import { pack } from '../mask/pack.js';
import { inText, open } from '../mask/xml.js';
import { letter } from '../phone/core/xlsx.js';

const ROW = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
const CELL = /<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g;
const column = s => Array.from(s).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);

// 한 줄에 칸들을 끼워 넣는다. todo: Map(칸 → 글), 칸은 1부터
function line(marks, body, row, todo, cell) {
  const [out, left] = [[], Array.from(todo).sort((a, b) => a[0] - b[0])];
  let col = 0;
  for (const [whole, head] of body.matchAll(CELL)) {
    const where = /\br="([A-Z]+)\d+"/.exec(head);
    col = where ? column(where[1]) : col + 1;
    while (left.length && left[0][0] < col) {
      const [to, text] = left.shift();
      out.push(cell(to, row, text));
    }
    if (left[0]?.[0] === col) {
      out.push(cell(col, row, left.shift()[1], /\ss="\d+"/.exec(head)?.[0]));
    }
    else {
      out.push(where ? whole : whole.replace('<c', `<c r="${letter(col - 1)}${row}"`));
    }
  }
  left.forEach(([to, text]) => out.push(cell(to, row, text)));
  return `<row${marks.replace(/\sspans="[^"]*"/, '')}>${out.join('')}</row>`;
}

// cells: [[줄, 칸, 글], …] 줄과 칸은 1부터. path: 시트 조각의 이름. 고친 파일의 조각들을 준다
export async function stamp(bytes, path, cells, grow = false) { // grow: 파일에 없는 줄은 새로 넣는다
  const files = openZip(bytes);
  const [key, pool, chain] = [path.toLowerCase(), ...[/sharedstrings[^/]*\.xml$/, /calcchain[^/]*\.xml$/].map(test => Array.from(files.keys()).find(x => test.test(x)))];
  const xml = open(files.get(key));
  const changed = new Map();

  const old = pool ? open(files.get(pool)) : '';
  const start = (old.match(/<si\b/g) ?? []).length;
  const added = new Map();
  const cell = (col, row, text, style = '') => {
    const where = `<c r="${letter(col - 1)}${row}"${style}`;
    if (!pool) {
      return `${where} t="inlineStr"><is><t xml:space="preserve">${inText(text)}</t></is></c>`;
    }
    added.has(text) || added.set(text, start + added.size);
    return `${where} t="s"><v>${added.get(text)}</v></c>`;
  };

  const rows = new Map();
  cells.forEach(([row, col, text]) => {
    rows.has(row) || rows.set(row, new Map());
    rows.get(row).set(col, text);
  });
  let [at, formula] = [0, false];
  const order = grow ? Array.from(rows.keys()).sort((a, b) => a - b) : [];
  const until = (end) => { // 줄이 통째로 비어 파일에 없는 것은 새로 넣는다
    let some = '';
    while (order.length && order[0] < end) {
      const row = order.shift();
      some += rows.has(row) ? line(` r="${row}"`, '', row, rows.get(row), cell) : '';
      rows.delete(row);
    }
    return some;
  };
  const made = xml.replace(/(<sheetData\b[^>]*>)([\s\S]*?)(<\/sheetData>)/, (_, a, inner, b) => a + inner.replace(ROW, (whole, marks, body = '') => {
    const r = /\br="(\d+)"/.exec(marks);
    at = r ? Number(r[1]) : at + 1;
    const before = until(at);
    const todo = rows.get(at);
    if (!todo) {
      return before + whole;
    }
    rows.delete(at);
    formula ||= body.includes('<f');
    return before + line(marks, body, at, todo, cell);
  }) + until(Number.POSITIVE_INFINITY) + b);
  if (rows.size) { // 적을 줄이 파일에 없다
    throw new Error('row');
  }
  const [deep, wide] = [0, 1].map(k => cells.reduce((n, x) => Math.max(n, x[k]), 0));
  changed.set(key, made.replace(/(<dimension ref="[A-Z]+\d+:)([A-Z]+)(\d+)/, (_, a, end, last) => `${a}${letter(Math.max(column(end), wide) - 1)}${Math.max(Number(last), deep)}`));
  if (added.size) {
    const list = Array.from(added.keys(), text => `<si><t xml:space="preserve">${inText(text)}</t></si>`).join('');
    const head = old.replace(/(<sst\b[^>]*?)\s(?:count|uniqueCount)="\d*"/g, '$1').replace(/(<sst\b[^>]*?)\s(?:count|uniqueCount)="\d*"/g, '$1');
    changed.set(pool, /<\/sst>/.test(head) ? head.replace('</sst>', () => `${list}</sst>`) : head.replace(/<sst\b([^>]*?)\/>/, (_, marks) => `<sst${marks}>${list}</sst>`));
  }
  // 계산식이 있던 칸에 적었을 수 있으면 계산 차례표를 뺀다. 엑셀이 열 때 다시 만든다
  const dropped = new Set();
  if (formula && chain) {
    dropped.add(chain);
    for (const [name, file] of files) {
      if (name === '[content_types].xml') {
        changed.set(name, open(file).replace(/<Override\b[^>]*calcChain[^>]*?(?:\/>|>\s*<\/Override>)/gi, ''));
      }
      else if (/workbook[^/]*\.xml\.rels$/.test(name)) {
        changed.set(name, open(file).replace(/<Relationship\b[^>]*calcChain[^>]*?(?:\/>|>\s*<\/Relationship>)/gi, ''));
      }
    }
  }
  return pack(files, changed, dropped);
}
