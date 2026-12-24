// 시트 하나의 글을 본다. 글이 끊겼거나 엑셀이 받지 않을 칸이 있으면, 읽을 수 있는 칸만으로 다시 적는다
import { plain } from '../check/book.js';
import { COLS, ROWS, column, letters } from '../check/formula.js';
import { after, before, pick } from './frame.js';
import { paired } from './lost.js';
import { MAIN } from './package.js';
import { SPACES, each, first, flaw, inner } from './xml.js';

const ROOT = `<worksheet xmlns="${MAIN}" xmlns:r="${SPACES.r}">`;
const NUMBER = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?$/i;
const LONG = 32767; // 칸 하나에 담을 수 있는 글자
const OPEN = /<(row|c)(?=[\s/>])([^<>]*)>/g;

const mark = (text, name) => new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(text)?.slice(1).find(x => x !== undefined);
const whole = text => /^\d+$/.test(text ?? '');

// 'B3' → [3, 2]. 시트 밖이면 undefined
function spot(text) {
  const found = /^([A-Z]{1,3})(\d{1,7})$/.exec(text ?? '');
  const [row, col] = found ? [Number(found[2]), column(found[1])] : [0, 0];
  return row > 0 && row <= ROWS && col <= COLS ? [row, col] : undefined;
}

// 줄과 칸을 차례로 부른다. row(속성, 자리), cell(속성, 속). 속이 닫히지 않은 칸은 bad() 로 센다. 하나라도 false 를 돌려주면 멈춘다
function walk(xml, from, to, { row, cell, bad = () => {} }) {
  OPEN.lastIndex = from;
  let end = 0; // 다음 </c> 의 자리. 더 없으면 -1
  for (let found = OPEN.exec(xml); found && found.index < to; found = OPEN.exec(xml)) {
    const [, name, marks] = found;
    let go;
    if (name === 'row') {
      go = row(marks, found.index);
    }
    else if (marks.endsWith('/')) {
      go = cell(marks, '');
    }
    else {
      const start = OPEN.lastIndex;
      end = end >= 0 && end < start ? xml.indexOf('</c>', start) : end;
      const body = end < 0 || end > to ? undefined : xml.slice(start, end);
      if (body === undefined || /<(?:c|row)[\s>]/.test(body)) {
        go = bad();
      }
      else {
        go = cell(marks, body);
        OPEN.lastIndex = end;
      }
    }
    if (go === false) {
      return;
    }
  }
}

// 압축한 가운데가 깨지면 그 뒤는 그럴듯해 보여도 틀린 글이다. 어디까지 믿을 수 있는지 준다. 이상한 데가 없으면 undefined
// to: 글이 처음 깨진 자리. 깨진 자리 바로 앞에도 틀린 칸이 있을 수 있어서 spare 줄만큼 더 버린다
export function trusted(xml, to, spare = 2) {
  const starts = [];
  let [row, col, stop] = [0, 0, to !== undefined];
  const odd = () => {
    stop = true;
    return false;
  };
  walk(xml, Math.max(xml.indexOf('<sheetData'), 0), to ?? xml.length, {
    row(marks, at) {
      const r = Number(mark(marks, 'r') ?? row + 1);
      starts.push(at);
      if (!(r > row && r <= ROWS)) {
        return odd();
      }
      [row, col] = [r, 0];
      return true;
    },
    cell(marks) {
      const place = mark(marks, 'r') === undefined ? [row, col + 1] : spot(mark(marks, 'r'));
      if (!place || place[0] !== row || place[1] <= col) {
        return odd();
      }
      [, col] = place;
      return true;
    },
    bad: odd,
  });
  return stop ? starts[Math.max(0, starts.length - spare)] ?? Math.min(to ?? xml.length, xml.length) : undefined;
}

// 2027-01-04T09:30:00 처럼 적힌 날짜를 엑셀이 쓰는 숫자로. late: 1904년부터 세는 파일인지
function days(text, late) {
  const [, y, m, d, h = 0, min = 0, s = 0] = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?)?/.exec(text);
  const n = (Date.UTC(y, m - 1, d, h, min) / 1000 + Number(s)) / 86400 + 25569;
  return late ? n - 1462 : n < 61 ? n - 1 : n;
}

const cut = text => text.length > LONG ? text.slice(0, LONG).replace(/&[^;]*$/, '') : text;

// 칸 하나를 고쳐 적는다. { xml, formula: 식이 남았는지, full: 든 것이 있는지, raw: 계산된 값이 없어서 식을 글자로 적었는지 }. 쓸 것이 없으면 undefined
function mend(at, marks, body, ctx, shared) {
  const style = whole(mark(marks, 's')) && Number(mark(marks, 's')) < ctx.styles ? Number(mark(marks, 's')) : 0;
  const type = mark(marks, 't') ?? 'n';
  const found = /<f(?=[\s/>])([^<>]*?)(?:\/>|>([^<]*)<\/f>)/.exec(body);
  const f = ctx.bare ? undefined : found;
  const v = /<v(?:\s[^<>]*)?>([^<]*)<\/v>/.exec(body)?.[1];
  let [how, value] = ['', ''];
  if (type === 'inlineStr') {
    const text = first(body, 'is');
    const long = text.length > LONG ? each(text, 't').map(inner).join('') : '';
    [how, value] = text ? [' t="inlineStr"', long.length > LONG ? `<is><t>${cut(long)}</t></is>` : text] : ['', ''];
  }
  else if (type === 's') {
    [how, value] = whole(v) && v.length < 8 ? [' t="s"', `<v>${v}</v>`] : ['', ''];
  }
  else if (type === 'b') {
    [how, value] = /^(?:[01]|true|false)$/.test(v ?? '') ? [' t="b"', `<v>${v}</v>`] : ['', ''];
  }
  else if (type === 'e') {
    [how, value] = (v ?? '').startsWith('#') ? [' t="e"', `<v>${v}</v>`] : ['', ''];
  }
  else if (type === 'd') {
    [how, value] = !/^\d{4}-\d\d-\d\d/.test(v ?? '') ? ['', ''] : ctx.dates ? [' t="d"', `<v>${v}</v>`] : ['', `<v>${days(v, ctx.late)}</v>`];
  }
  else if (type === 'n' && NUMBER.test((v ?? '').trim())) {
    value = `<v>${v.trim()}</v>`;
  }
  else if (v || (type === 'str' && v !== undefined)) { // 글자로 나온 식과, 숫자 칸에 적힌 글
    [how, value] = [' t="str"', `<v>${cut(v)}</v>`];
  }
  let formula = '';
  if (f) {
    const [kind, si, ref] = ['t', 'si', 'ref'].map(name => mark(f[1], name));
    const text = f[2] ?? '';
    const good = !ctx.frozen(text) && paired(plain(text));
    if (kind === 'shared') { // 여러 칸이 함께 쓰는 식은 첫 칸에만 적혀 있다
      good && text && shared.add(si);
      formula = (text ? good : shared.has(si)) ? f[0] : '';
    }
    else {
      formula = good && (text || kind === 'dataTable') && (ref || kind !== 'array') ? f[0] : '';
    }
  }
  const raw = Boolean(found?.[2] && !formula && !value);
  if (raw) { // 굳힐 값이 없으면 식을 글자로 남긴다
    [how, value] = [' t="str"', `<v>=${cut(found[2])}</v>`];
  }
  if (!formula && !value && !style) {
    return undefined;
  }
  const extra = ctx.meta && !ctx.bare ? ['cm', 'vm'].map(name => whole(mark(marks, name)) ? ` ${name}="${mark(marks, name)}"` : '').join('') : '';
  return { xml: `<c r="${letters(at[1])}${at[0]}"${style ? ` s="${style}"` : ''}${how}${extra}${formula || value ? `>${formula}${value}</c>` : '/>'}`, formula: Boolean(formula), full: Boolean(formula || value), raw };
}

// 줄의 속성 가운데 엑셀이 받는 것만 남긴다
function line(marks, styles) {
  const [s, ht, level] = ['s', 'ht', 'outlineLevel'].map(name => mark(marks, name));
  const yes = name => /^(?:1|true)$/.test(mark(marks, name) ?? '') ? ` ${name}="1"` : '';
  return [
    whole(s) && Number(s) < styles && yes('customFormat') ? ` s="${s}" customFormat="1"` : '',
    ht && NUMBER.test(ht) && Number(ht) >= 0 && Number(ht) <= 409.5 ? ` ht="${ht}"${yes('customHeight')}` : '',
    yes('hidden'),
    whole(level) && Number(level) < 8 ? ` outlineLevel="${level}"` : '',
    yes('collapsed'),
  ].join('');
}

// 시트의 글을 나눈다. data: 칸들이 시작하는 자리(-1 이면 없음), close: 칸들이 끝나는 자리(-1 이면 끊김)
function split(xml) {
  const root = /<worksheet(?=[\s/>])[^<>]*>/.exec(xml.slice(0, 20000));
  const from = root ? root.index + root[0].length : 0;
  const start = /<sheetData(?:\s[^<>]*)?(\/?)>/g;
  start.lastIndex = from;
  const found = start.exec(xml);
  const [data, empty] = [found ? found.index : -1, Boolean(found?.[1])];
  const close = !found ? -1 : empty ? start.lastIndex : xml.indexOf('</sheetData>', start.lastIndex);
  const tail = !found ? xml.length : empty ? close : close < 0 ? xml.length : close + 12;
  const last = xml.lastIndexOf('</worksheet>');
  const end = last < tail ? xml.length : last;
  return { root: root?.[0] ?? '', top: xml.slice(0, from), head: xml.slice(from, data < 0 ? end : data), data, close, foot: xml.slice(tail, end), end: xml.slice(end) };
}
// 칸들이 끝까지 적혀 있는지
export const ended = xml => split(xml).close >= 0;

// 엑셀이 '일부 내용에 문제가 있습니다'라고 할 만한 칸이 몇인지
function doubts(xml, from, to, { styles, frozen }) {
  let [row, col, wrong] = [0, 0, 0];
  walk(xml, from, to, {
    row(marks) {
      const r = mark(marks, 'r');
      const next = r === undefined ? row + 1 : Number(r);
      wrong += next > row && next <= ROWS ? 0 : 1;
      [row, col] = [next, 0];
    },
    cell(marks, body) {
      const [r, s, t = 'n'] = ['r', 's', 't'].map(name => mark(marks, name));
      const place = r === undefined ? [row, col + 1] : spot(r);
      const good = place && place[0] === row && place[1] > col && (s === undefined || (whole(s) && Number(s) < styles));
      col = place?.[1] ?? col;
      const v = body.includes('<v') ? /<v(?:\s[^<>]*)?>([^<]*)<\/v>/.exec(body)?.[1] ?? '' : '';
      const f = body.includes('<f') ? /<f(?:\s[^<>]*)?>([^<]*)<\/f>/.exec(body)?.[1] ?? '' : '';
      const fine = t === 'n' ? !v || NUMBER.test(v.trim()) : body.length <= LONG || t === 's';
      wrong += good && fine && !(f && (frozen(f) || !paired(plain(f)))) ? 0 : 1;
    },
    bad() {
      wrong += 1;
    },
  });
  return wrong;
}

// 칸들을 다시 적는다
function rewrite(xml, from, to, ctx) {
  const [rows, shared] = [new Map(), new Set()];
  const told = { cells: 0, formulas: 0, frozen: 0, raw: 0, dropped: 0, last: 0 };
  let [row, col] = [0, 0];
  const open = (r) => {
    rows.has(r) || rows.set(r, { marks: '', cells: new Map() });
    return rows.get(r);
  };
  walk(xml, from, to, {
    row(marks) {
      const r = mark(marks, 'r');
      row = whole(r) && Number(r) > 0 && Number(r) <= ROWS ? Number(r) : row + 1;
      col = 0;
      open(row).marks = line(marks, ctx.styles);
    },
    cell(marks, body) {
      const place = spot(mark(marks, 'r')) ?? [Math.max(row, 1), col + 1];
      [row, col] = place;
      const broken = flaw(`<c>${body}</c>`, true);
      const made = broken ? undefined : mend(place, marks, body, ctx, shared);
      if (made) {
        open(place[0]).cells.set(place[1], made.xml);
        told.cells += made.full ? 1 : 0;
        told.formulas += made.formula ? 1 : 0;
        told.frozen += !made.formula && !made.raw && body.includes('<f') ? 1 : 0;
        told.raw += made.raw ? 1 : 0;
      }
      else if (broken || /<v(?:\s[^<>]*)?>[^<]/.test(body)) { // 빈 <v></v> 뿐이면 잃은 것이 없다
        told.dropped += 1;
      }
    },
    bad() {
      told.dropped += 1;
    },
  });
  const up = (a, b) => a[0] - b[0];
  const data = Array.from(rows).filter(([r]) => r <= ROWS).sort(up).map(([r, { marks, cells }]) => {
    told.last = cells.size ? r : told.last;
    return `<row r="${r}"${marks}>${Array.from(cells).sort(up).map(([, one]) => one).join('')}</row>`;
  }).join('');
  return { data: `<sheetData>${data}</sheetData>`, ...told };
}

// 시트를 고친다. 고칠 것이 없으면 받은 글 그대로 준다
// good: 글이 끊기지 않았는지. ctx: { styles: 모양의 수, frozen(식): 값으로 굳힐 식인지, meta: 새 식의 딸린 정보가 있는지, late: 1904년부터 세는지, bare: 값만 담을지 }
// { xml, wrong: 어긋난 칸, told: { merges, widths, lists, looks, order … }, cells, formulas, frozen, raw, dropped, last }
export function fix(xml, good, ctx) {
  const { root, top, head, data, close, foot, end } = split(xml);
  const [from, to] = [Math.max(data, 0), close < 0 ? xml.length : close];
  const own = { ...ctx, told: {}, dates: !ctx.bare && root.includes('purl.oclc.org') };
  const wrong = good && !ctx.bare ? doubts(xml, from, to, ctx) : 0;
  const made = !good || ctx.bare || wrong ? rewrite(xml, from, to, own) : undefined;
  if (good && !ctx.bare) {
    const [a, b] = [before(head, own), after(foot, own)];
    const cells = made?.data ?? (data < 0 ? '<sheetData/>' : xml.slice(data, xml.length - end.length - foot.length));
    const now = `${top}${a}${cells}${b}${end}`;
    return { ...made, xml: now === xml ? xml : now, wrong, told: own.told };
  }
  const all = `${root && !ctx.bare && !flaw(`${root}</worksheet>`) ? root : ROOT}${before(pick(head, 'head', ctx.bare), own)}${made.data}${after(pick(foot, 'foot', ctx.bare), own)}</worksheet>`;
  return { ...made, xml: flaw(all) ? `${ROOT}${made.data}</worksheet>` : all, wrong, told: own.told };
}
