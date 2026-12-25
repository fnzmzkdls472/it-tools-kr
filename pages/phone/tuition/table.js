// 표에서 제목 줄을 찾고, 칸마다 무엇이 들었는지 안다. 달이 가로로 늘어선 장부와, 돈을 받을 때마다 한 줄씩 적은 장부를 모두 읽는다
import { dayIn, flat, isTotal, labelOf, moneyIn } from './labels.js';

const LOOK = 20; // 제목 줄은 이 안에 있다
const SOME = 60; // 제목 줄이 없을 때 이만큼의 줄을 보고 칸을 안다

const isBlank = cells => cells.every(x => flat(x) === '');
const isName = x => /^[가-힣]{2,5}(?:[a-z\d]|\(.*\))?$/i.test(flat(x)) && !labelOf(x) && !isTotal(x);

// 1, 2, 3 … 처럼 수만 적은 제목도 달로 본다. 셋 넘게 이어져야 한다
function counted(cells) {
  const list = cells.map(x => (/^(?:0?[1-9]|1[0-2])$/.test(flat(x)) ? Number(flat(x)) : 0));
  const inRun = c => list[c] > 0 && [-2, -1, 0].some(from => [0, 1, 2].every(i => list[c + from + i] === list[c] + from + i));
  return list.map((month, c) => (inRun(c) ? { what: 'month', month } : undefined));
}
function marksOf(cells) {
  const marks = cells.map(labelOf);
  const months = marks.some(x => x?.what === 'month') ? [] : counted(cells);
  return marks.map((x, c) => x ?? months[c]);
}
const has = (marks, what) => marks.some(x => x?.what === what);
const many = marks => marks.filter(x => x?.what === 'month').length;
const score = marks => (has(marks, 'name') ? 20 : 0) + Math.min(many(marks), 12) + new Set(marks.map(x => x?.what).filter(x => x && x !== 'month')).size;

// 윗줄에 '1월' 이 있고 아랫줄에 '납부일, 금액' 이 있으면 둘을 잇는다. 합친 칸은 첫 칸에만 글이 있어서 오른쪽으로 이어 본다
const UNDER = ['day', 'paid', 'fee', 'sum', 'what', 'state'];
const isCount = x => /^(?:번호|순번|연번|no\.?|#)$/i.test(flat(x));
function joined(above, below, cells) {
  let month;
  return Array.from({ length: Math.max(above.length, below.length) }, (_, c) => {
    const [top, low] = [above[c], below[c]];
    month = top ? (top.what === 'month' ? top : undefined) : month;
    if (low?.what === 'month') {
      return low;
    }
    return isCount(cells[c]) ? undefined : month && UNDER.includes(low?.what) ? { ...month, sub: low.what } : low ?? (month && flat(cells[c]) ? { ...month, sub: 'some' } : top); // '카드', '현금' 처럼 모르는 말이 적힌 칸도 그달에 낸 돈이다
  });
}

// 돈이나 날짜가 든 줄은 제목 줄이 아니다. 달을 적은 칸은 제목으로 친다
const isYear = x => /^20\d\d(?:년도?|학년도?)?$/.test(flat(x));
const isData = (cells, marks) => cells.some((x, c) => !marks[c] && !isYear(x) && (dayIn(x, 2000) || Math.abs(moneyIn(x).won ?? 0) >= 1000));
// 두 줄 가운데 한 줄에만 '이름' 이 있고, 다른 줄의 그 칸은 비어 있어야 한 제목이다
function isPair(above, below, [top, low]) {
  const c = [top, low].map(marks => marks.findIndex(x => x?.what === 'name'));
  return c.filter(x => x >= 0).length === 1 && flat(c[0] < 0 ? above[c[1]] : below[c[0]]) === '';
}
function headOf(rows) {
  let best = { score: 0 };
  let last;
  rows.slice(0, LOOK).forEach((cells, r) => {
    const marks = marksOf(cells);
    if (isBlank(cells) || isData(cells, marks)) {
      last = undefined;
      return;
    }
    const one = score(marks);
    one > best.score && (best = { score: one, marks, top: r, first: r + 1 });
    if (last && isPair(rows[r - 1], cells, [last, marks])) {
      const both = joined(last, marks, cells);
      const more = score(both) + (both.some(x => x?.sub) ? 0.5 : 0); // 달 아래에 칸 이름이 또 있으면 두 줄을 함께 읽어야 한다
      more > best.score && (best = { score: more, marks: both, top: r - 1, first: r + 1 });
    }
    last = marks;
  });
  const { marks = [] } = best;
  return has(marks, 'name') || many(marks) > 2 ? best : undefined;
}

// 제목 줄이 없는 명단. 칸에 든 것의 생김새로 안다
function guess(rows) {
  const some = rows.filter(cells => !isBlank(cells)).slice(0, SOME);
  const size = Math.max(0, ...some.map(x => x.length));
  const share = (c, test) => {
    const list = some.map(x => x[c]).filter(x => flat(x) !== '');
    return list.length ? list.filter(test).length / list.length : 0;
  };
  const names = Array.from({ length: size }, (_, c) => [share(c, isName), c]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
  if (!(names?.[0] > 0.6)) {
    return undefined;
  }
  const marks = Array.from({ length: size }, (_, c) => (c === names[1] ? { what: 'name' } : undefined));
  const money = marks.map((_, c) => c).filter(c => c > names[1] && share(c, (x) => {
    const got = moneyIn(x);
    return got.won !== undefined || got.none || got.paid;
  }) > 0.8);
  if (money.length === 12 || money.length === 13) { // 1월부터 12월까지, 그리고 합계
    money.forEach((c, i) => (marks[c] = i < 12 ? { what: 'month', month: i + 1 } : { what: 'sum' }));
  }
  else if (money.length) {
    marks[money[0]] = { what: 'fee' };
  }
  return { marks, top: 0, first: 0 };
}

// 표 위의 제목과 시트 이름에 적힌 해와 달: '2026년 1월 원비'. 둘 넘게 적혀 있으면 모르는 것으로 한다. '1~6월', '3월 2일 기준' 은 어느 달에 낸 돈인지를 말하지 않는다
function toldBy(name, rows) {
  const text = [name, ...rows.flat()].map(x => String(x ?? '')).join(' ').normalize('NFKC');
  const only = list => (new Set(list).size === 1 ? list[0] : undefined);
  const months = /\d\s*월?\s*[~\-–]\s*\d{1,2}\s*월/.test(text) ? [] : [...text.matchAll(/(?:^|\D)(\d{1,2})\s*월(?!\s*\d{1,2}\s*일)/g)].map(x => Number(x[1])).filter(m => m >= 1 && m <= 12);
  const years = [...text.matchAll(/(?:^|\D)(?:20)?(\d\d)\s*(?:년|[.\-]\s*\d{1,2}\s*월)|(?:^|\D)20(\d\d)(?:\D|$)/g)].map(x => 2000 + Number(x[1] ?? x[2]));
  return { month: only(months), year: only(years), unit: /천\s*원/.test(text) ? 1000 : /만\s*원/.test(text) ? 10000 : 0 };
}

// 달 위에 '2025년', '2026년' 을 적은 장부. 합친 칸이라 첫 칸에만 글이 있다
function yearsOver(cells = []) {
  let year;
  return cells.map((x) => {
    const [, found] = flat(x).match(/^(20\d\d|\d\d(?=년))(?:년도?|학년도)?$/) ?? [];
    year = found ? Number(found.length === 2 ? `20${found}` : found) : flat(x) ? undefined : year;
    return year;
  });
}
// 12월 다음에 1월이 오면 거기부터 이듬해다. 3월부터 이듬해 2월까지를 한 장에 적은 장부가 그렇다
function turnAt(months) {
  const at = months.findIndex(({ month }, i) => i > 0 && month < months[i - 1].month && !months.slice(0, i).some(x => x.month === month));
  return at > 0 && months.every(x => x.year === undefined) ? at : -1;
}

const LABEL = x => flat(x).replace(/\d/g, '');
// 한 시트에 같은 표를 옆으로 늘어놓았으면 표마다 나눈다. 제목 줄에 같은 말로 된 이름 칸이 또 있다
export function blocks({ name = '', rows }) {
  const { marks = [], top, first } = headOf(rows) ?? {};
  const names = marks.flatMap((x, c) => (x?.what === 'name' ? [c] : []));
  const text = c => [rows[top]?.[c], rows[first - 1]?.[c]].map(LABEL).join();
  const same = names.filter(c => text(c) === text(names[0]));
  if (same.length < 2 || same[1] - same[0] < 2) {
    return [{ name, rows }];
  }
  const [lead] = same; // 이름 앞에 '번호' 같은 칸이 있으면 다음 표에도 있다
  const from = same.map((c, i) => (!i || Array.from({ length: lead }, (_, k) => k + 1).every(k => text(c - k) === text(lead - k)) ? c - lead : c));
  return from.map((c, i) => ({ name, rows: rows.map(cells => cells.slice(c, from[i + 1])) }));
}
// 달이 세로로 늘어서고 아이가 가로로 늘어선 표는 뒤집어 읽는다
export function turned({ name = '', rows }) {
  const tall = [0, 1, 2].some(c => new Set(rows.slice(0, 40).map(cells => labelOf(cells[c])?.month).filter(Boolean)).size > 2);
  const size = Math.max(0, ...rows.map(x => x.length));
  return tall && size > 1 ? { name, rows: Array.from({ length: size }, (_, c) => rows.map(cells => cells[c] ?? '')) } : undefined;
}

// { rows 제목 아래의 줄들, at: { 이름: 칸 번호 }, parents 보호자 칸들, months: [{ c, month, year, sub }], told }. 이름 칸이 없으면 undefined
export function tableOf({ name = '', rows }) {
  const head = headOf(rows) ?? guess(rows);
  if (!head) {
    return undefined;
  }
  const { marks, top, first } = head;
  const at = {};
  marks.forEach((x, c) => x && !x.sub && x.what !== 'month' && x.what !== 'parent' && (at[x.what] ??= c));
  if (at.name === undefined) { // 이름 칸에 제목을 적지 않은 장부
    const { marks: seen = [] } = guess(rows.slice(first)) ?? {};
    const c = seen.findIndex(x => x?.what === 'name');
    if (c < 0) {
      return undefined;
    }
    at.name = c;
  }
  // '결제일' 에 '매달 5일' 처럼 적은 것은 낸 날이 아니다
  const body = rows.slice(first);
  const filled = c => body.map(cells => cells[c]).filter(x => flat(x) !== '');
  if (at.day !== undefined && filled(at.day).filter(x => dayIn(x, 2000)).length * 2 < filled(at.day).length) {
    delete at.day;
  }
  const years = [yearsOver(rows[top]), yearsOver(rows[top - 1])].find(x => x.some(Boolean)) ?? [];
  const columns = marks.flatMap((x, c) => (x?.what === 'month' ? [{ c, month: x.month, year: x.year ?? years[c], sub: x.sub }] : []));
  // 달 하나에 납부일과 금액 칸이 함께 있으면 금액 칸을 읽는다
  const months = columns.filter(x => !['day', 'what', 'state'].includes(x.sub) || !columns.some(y => y.month === x.month && y.year === x.year && !['day', 'what', 'state'].includes(y.sub)));
  return {
    rows: body,
    blank: Object.keys(at).filter(what => !filled(at[what]).length), // 제목만 있고 아래가 다 빈 칸
    at,
    parents: marks.flatMap((x, c) => (x?.what === 'parent' ? [c] : [])),
    months,
    turn: turnAt(months),
    told: toldBy(name, rows.slice(0, top)),
  };
}
