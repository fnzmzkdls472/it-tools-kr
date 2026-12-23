// 종이의 자리를 정한다. 표와 줄 표를 칸으로 펴고, 줄을 장에 나눈다. 그리지는 않는다.
import { matches } from './calc.js';

export const SHEETS = { A4: [210, 297], A5: [148, 210], B5: [182, 257] }; // B5 는 우리나라에서 쓰는 크기다
const INK = '#1F2933';
const BASE = { size: 10, color: INK, align: 'left', valign: 'middle', lead: 1.3, min: 6.5, thick: 0.2, drop: 0 };
const TABLE = { line: INK }; // 표의 칸에는 테두리가 있다
const HEAD = { bold: true, align: 'center' };
const END = { align: 'center', color: '#9AA5B1' };

const sum = list => list.reduce((a, b) => a + b, 0);
// 모양을 차례로 겹친다. 글자로 적은 것은 styles 에 있는 이름이다
const mix = (styles, ...looks) => Object.assign({}, ...looks.flat().map(look => (typeof look === 'string' ? styles[look] : look)));

// HTML 표처럼 편다. span 은 옆으로, down 은 아래로 합칠 칸 수. 위에서 내려온 칸의 자리는 건너뛴다
function tableCells({ table: [left, top], cols, rows, look = [] }, styles) {
  const columns = cols.map(col => [col].flat()); // [너비, …모양]
  const widths = columns.map(([w]) => w);
  const heights = rows.map(([h]) => h);
  const taken = new Set();
  return rows.flatMap(([, ...cells], r) => {
    let c = 0;
    return cells.map((cell) => {
      while (taken.has(`${r},${c}`)) {
        c++;
      }
      const [text, ...looks] = [cell].flat();
      const s = mix(styles, BASE, TABLE, 'text', 'cell', look, columns[c]?.slice(1) ?? [], looks);
      const { span = 1, down = 1 } = s;
      for (let i = 0; i < span * down; i++) {
        taken.add(`${r + Math.floor(i / span)},${c + i % span}`);
      }
      const at = [left + sum(widths.slice(0, c)), top + sum(heights.slice(0, r)), sum(widths.slice(c, c + span)), sum(heights.slice(r, r + down))];
      c += span;
      return { at, text, s, r };
    });
  });
}

// 줄 표. cols 는 [너비, 머리글, 글, …모양]. 줄이 모자라면 빈 줄을 그린다. start: 이 장의 첫 줄이 몇째 줄인지(0부터)
function lineCells({ lines, at: [left, top], cols, head = 0, row, count, from = 1, end, look = [] }, styles, all, start) {
  const base = [BASE, TABLE, 'text', 'cell', look];
  const across = (y, h, cell) => cols.map((col, i) => ({ at: [left + sum(cols.slice(0, i).map(([w]) => w)), y, col[0], h], ...cell(col) }));
  const cells = head ? across(top, head, ([, title]) => ({ text: title, s: mix(styles, ...base, HEAD, 'head') })) : [];
  for (let i = 0; i < count; i++) {
    const n = start + from - 1 + i;
    const y = top + head + i * row;
    const line = across(y, row, ([,, text, ...looks]) => ({ text, line: all[lines]?.[n] ?? {}, n: n + 1, s: mix(styles, ...base, looks) }));
    cells.push(...line);
    if (end && n && n === all[lines]?.length) { // 적은 줄 바로 아래의 가장 넓은 칸에 '이하 여백' 을 적는다
      const { at } = line.reduce((a, b) => (b.at[2] > a.at[2] ? b : a));
      cells.push({ at, text: end, s: mix(styles, BASE, 'text', END, 'end') });
    }
  }
  return cells;
}

// 그릴 것 하나를 칸들로 편다: { at: [x, y, w, h], text, s: 모양, line: 줄 표의 줄, n: 몇째 줄 }
export function cellsOf(el, styles = {}, all = {}, start = 0) {
  if (el.table) {
    return tableCells(el, styles);
  }
  return el.lines ? lineCells(el, styles, all, start) : [{ at: el.at, text: el.text ?? '', s: mix(styles, BASE, 'text', el.look ?? [], el) }];
}

// 여러 장에 나눠 그리는 것의 이름. 줄 표이거나, 한 장에 몇 장씩(each) 놓는 사진이다
const partOf = el => el.lines ?? (el.each && el.image);
const drawsPart = name => el => partOf(el) === name;

// 줄 표들이 첫 줄부터 빠짐없이 몇째 줄까지 그리는지. 나란히 놓은 표는 from 으로 둘째 표가 시작할 줄을 적는다
const spans = parts => parts.map(({ from = 1, count, each }) => [from - 1, from - 1 + (count ?? each)]).sort(([a], [b]) => a - b);
const reach = parts => spans(parts).reduce((end, [from, to]) => (from > end ? end : Math.max(end, to)), 0);

// 한 벌이 몇 장인지. 돌려주는 값은 장마다 { page, start: { 표나 사진: 첫째 }, more: 뒤에 줄이 더 있는지 }
// again 에 적은 표의 줄이나 사진이 남는 동안 그 장을 되풀이한다. 첫 장은 남은 것이 없어도 나오고, 다른 장은 남았을 때만 나온다
export function sheets(form, all) {
  const drawn = form.pages.flatMap(page => page.draw);
  const names = [...new Set(drawn.map(partOf).filter(Boolean))];
  const tables = names.filter(name => drawn.some(el => el.lines === name));
  const used = Object.fromEntries(names.map(name => [name, 0]));
  const left = name => (name ? all[name].length - used[name] : 0);
  const out = [];
  form.pages.forEach((page, i) => {
    if (!matches(page.when, all) || (i && page.again && left(page.again) <= 0)) {
      return;
    }
    let before;
    do {
      const start = { ...used };
      before = left(page.again);
      names.forEach((name) => {
        used[name] += reach(page.draw.filter(el => drawsPart(name)(el) && matches(el.when, all)));
      });
      out.push({ page, start, more: tables.some(name => left(name) > 0) });
    } while (left(page.again) > 0 && left(page.again) < before);
  });
  const lost = names.find(name => left(name) > 0);
  if (lost) {
    throw new Error(tables.includes(lost) ? `'${lost}' 에 적은 줄이 종이보다 ${left(lost)}줄 많습니다.` : `'${lost}' 의 사진이 종이보다 ${left(lost)}장 많습니다.`);
  }
  return out;
}

// 종이에 몇 줄까지(사진이면 몇 장까지) 들어가는지. 되풀이하는 장이 있으면 끝이 없다. when 이 다른 표들은 번갈아 나오는 것이라 작은 쪽을 센다
// when 이 있는 장과 다른 표가 넘칠 때만 나오는 장은 안 나올 수도 있어서 세지 않는다
export function roomFor(pages, name) {
  const counts = pages.filter((page, i) => !page.when && (!i || !page.again)).map((page) => {
    const tables = page.draw.filter(drawsPart(name));
    const kinds = [...new Set(tables.map(el => JSON.stringify(el.when)))];
    return kinds.length ? Math.min(...kinds.map(kind => reach(tables.filter(el => JSON.stringify(el.when) === kind)))) : 0;
  });
  return pages.some(page => page.again === name) ? Number.POSITIVE_INFINITY : sum(counts);
}
