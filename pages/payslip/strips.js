// 한 분을 여러 줄로 나누어 적은 급여대장: '전월 | 당월 | 증감', '11월 | 12월', '급여 | 상여 | 계', '1차 | 2차 | 계'. 이름은 첫 줄에만 적기도 한다
// 첫 줄만 읽으면 지난달의 금액이나 상여가 빠진 금액이 명세서에 찍힌다
import { dayIn, hours, won } from './amount.js';
import { bare, flat, isTotal, labelOf, spaced } from './labels.js';
import { NOW, PAST, datesOf, stampOf, writtenMonth } from './months.js';

const has = x => x !== '' && x !== undefined && x !== null;
const MONEY = ['earn', 'cut', 'sum', 'either', 'firm'];
const isNumber = x => typeof x === 'number' || (/\d/.test(x) && Number.isFinite(won(x)) && Math.abs(won(x)) > 999);
const uniq = list => Array.from(new Set(list));
const isNear = (a, b) => Math.abs(a - b) <= 3;
const FIRST = '첫 줄'; // 줄 이름을 적지 않은 첫 줄

// ---- 줄 이름의 뜻
// past: 이번 달 것이 아님, now: 이번 달, '12' 나 '2026-12': 그달, sum: 나머지를 더한 줄, part: 나누어 준 돈, '': 모르는 말
const ROUND = /^(?:제?\d{1,2}(?:차|회|회차|주|주차|번째)|[상하]반월?|[전후]반기?|선지급|선급|잔액|잔금|중간정산)(?:분|지급|지급분|급여)?$|^(?:정기|기본|고정|월|본)(?:급여|월급|임금|급)분?$/;
function sortOf(x) {
  const text = bare(x);
  return PAST.test(text) ? 'past' : stampOf(x) || (NOW.test(text) ? 'now' : isTotal(x) ? 'sum' : ROUND.test(text) || labelOf(x)?.kind === 'earn' ? 'part' : '');
}
const isSum = x => sortOf(x) === 'sum';
// '기본급', '식대', '국민연금' 이 줄 이름이면 한 줄에 항목 하나씩 적은 자료다
const isItem = x => labelOf(x)?.kind === 'cut' || ['food', 'car'].includes(labelOf(x)?.key);

// ---- 한 분의 줄들 찾기
// 나누어 적은 줄(list)을 더한 것이 '계' 줄(sum)과 같은지. 서로 다른 첫 칸을 준다
function wrongIn(list, sum, at) {
  const both = at.filter(i => isNumber(sum(i)) && list.some(x => isNumber(x(i))));
  const add = i => list.reduce((n, x) => n + (won(x(i)) || 0), 0);
  return { count: both.filter(i => won(sum(i))).length, at: both.find(i => !isNear(add(i), won(sum(i)))), add };
}
// rows: 이름과 부서를 줄마다 채운 것, of: 줄 번호 → { label 줄 이름, top 그분의 첫 줄 }. 한 분이 한 줄인 대장이면 undefined
export function linesOf(rows, { columns, name, from, to }, { nameAt, isPerson }) {
  const money = uniq(columns.filter(x => MONEY.includes(x.kind)).map(x => x.c));
  const cell = (r, c) => rows[r]?.[c] ?? '';
  const body = Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i).map(r => ({ r, own: flat(nameAt(r)), isPaid: money.some(c => isNumber(cell(r, c))) })).filter(x => x.own || x.isPaid);
  if (money.length < 2 || !body.some((x, i) => i && x.isPaid && (!x.own || x.own === body[i - 1].own))) {
    return undefined;
  }
  const first = money.reduce((a, b) => Math.min(a, b));
  const isKey = (c, ...keys) => columns.some(x => x.c === c && keys.includes(x.key));
  const isDated = c => isKey(c, 'month', 'payday');
  const labelAt = (r, c) => {
    const x = cell(r, c);
    const date = isKey(c, 'month') || (typeof x === 'string' && !isDated(c) && /^(?:$|.*-01$)/.test(dayIn(x))) ? writtenMonth(x) : undefined;
    return date && (date.y || isKey(c, 'month')) ? `${date.y ? `${date.y}년 ` : ''}${date.m}월` : typeof x === 'string' && x.length < 20 ? spaced(x) : '';
  };
  const ids = columns.filter(x => ['id', 'birth', 'rrn'].includes(x.key)).map(x => x.c);
  const isOther = (r, top) => ids.some(c => has(cell(r, c)) && has(cell(top, c)) && flat(cell(r, c)) !== flat(cell(top, c)));
  const blocksBy = (c) => {
    const blocks = [];
    body.forEach(({ r, own }) => {
      const label = labelAt(r, c);
      const last = blocks[blocks.length - 1];
      const isSame = last && label && (!own || own === last.own) && !last.lines.has(label) && !isOther(r, last.top)
        && !rows[r].slice(0, first).some((x, k) => k !== c && typeof x === 'string' && isTotal(x)) // '합계' 는 다른 분들의 줄이다
        && !(isSum(label) && (Array.from(last.lines.keys()).some(isSum) || (last.lines.size < 2 && !money.every(k => isNear(won(cell(r, k)) || 0, won(cell(last.top, k)) || 0)))));
      isSame || blocks.push({ own, top: r, lines: new Map() });
      blocks[blocks.length - 1].lines.set(label, r);
    });
    return blocks;
  };
  const keysOf = x => Array.from(x.lines.keys());
  const sumOf = x => keysOf(x).find(isSum);
  const isFit = (x) => { // '계' 줄이 나머지를 더한 것이다
    const reads = Array.from(x.lines).filter(([label]) => !['sum', 'past'].includes(sortOf(label))).map(([, r]) => k => cell(r, k));
    const { count, at } = wrongIn(reads, k => cell(x.lines.get(sumOf(x)), k), money);
    return count > 1 && at === undefined;
  };
  const judge = (c) => {
    const blocks = blocksBy(c);
    const someone = blocks.filter(x => x.own && isPerson(nameAt(x.top)));
    const plain = x => keysOf(x).filter(y => !isSum(y));
    const many = someone.filter(x => plain(x).length > 1 || (x.lines.size > 1 && plain(x).every(Boolean))); // 한 줄뿐인 분에게도 '계' 를 적는다
    const labels = uniq(many.flatMap(plain));
    if (!many.length || (many.length < 2 && someone.length > 1 && plain(many[0]).length < 2) || labels.some(isItem) || (isDated(c) && many.every(x => Array.from(x.lines.values()).every(r => has(nameAt(r)))))) { // 줄마다 이름과 귀속월이 있으면 그것만으로 안다
      return undefined;
    }
    const isMost = many.length * 2 > someone.length;
    const isNamed = x => sortOf(keysOf(x)[0]);
    const isKnown = labels.every(x => !x || sortOf(x)) && (isMost || someone.filter(isNamed).length * 4 >= someone.length * 3);
    const sets = new Map();
    many.forEach(x => sets.set(plain(x).join('|'), (sets.get(plain(x).join('|')) ?? 0) + 1));
    const top = Array.from(sets.values()).reduce((a, b) => Math.max(a, b), 0);
    return isKnown || (labels.every(Boolean) && top * 2 > someone.length && (top > 1 || many.some(x => x.lines.size > 2 && sumOf(x) && isFit(x)))) ? { c, blocks, many, isKnown } : undefined;
  };
  const found = Array.from({ length: first }, (_, c) => c).filter(c => c !== name.c && c !== name.sur && !isKey(c, 'id', 'name', 'birth', 'rrn', 'join', 'leave')).map(judge).filter(Boolean);
  const { c, blocks, many } = found.find(x => x.isKnown) ?? found[0] ?? {};
  if (!blocks) {
    return undefined;
  }
  // 맨 아래의 '합계' 를 마지막 분의 '계' 로 보지 않는다. 나누어 적은 줄을 더한 것과 같거나, 거의 모두에게 있는 것만 그분의 것이다
  const summed = many.filter(sumOf);
  const words = new Set(uniq(summed.map(sumOf)).filter(y => summed.some(x => sumOf(x) === y && isFit(x)) || summed.filter(x => sumOf(x) === y).length * 2 > many.length));
  const who = new Set(columns.filter(x => x.kind === 'who').map(x => x.c));
  const [out, of] = [[...rows], new Map()];
  blocks.forEach(({ own, top, lines }) => Array.from(lines).filter(([label]) => (label || lines.size > 1) && !(own && isSum(label) && !words.has(label))).forEach(([label, r]) => {
    of.set(r, { label: label || FIRST, top });
    out[r] = Array.from({ length: Math.max(rows[r].length, rows[top].length) }, (_, k) => (k === c && !isDated(c) ? '' : has(cell(r, k)) || !(k < first || who.has(k)) ? cell(r, k) : cell(top, k)));
  }));
  return { rows: out, of };
}

// ---- 줄마다 나누거나 더하기
// 줄이 때를 가리키면 때마다 한 벌이다. 이번 달 것이 아닌 줄은 버린다. 급여와 상여처럼 나누어 준 것이면 더해서 한 장으로 하고, 한 줄만 고를 수도 있게 한다
export function byStrip(given) {
  const { columns, people, totals, loose } = given;
  if (!people.some(x => x.line)) {
    return [given];
  }
  const labels = uniq(people.filter(x => x.line).map(x => x.line.label));
  const [sorts, at] = [new Map(labels.map(x => [x, sortOf(x)])), columns.map((_, i) => i)];
  const sums = labels.filter(x => sorts.get(x) === 'sum');
  const isNow = labels.some(x => sorts.get(x) === 'now');
  const parts = labels.filter(x => !['past', 'sum'].includes(sorts.get(x)) && !(isNow && /\d/.test(sorts.get(x)))); // '당월' 옆의 '11월' 은 지난달 것이다
  const months = uniq(parts.map(x => sorts.get(x)));
  const only = (some, more) => {
    const own = list => list.filter(x => !x.line || some.includes(x.line.label));
    return { ...given, people: own(people), totals: own(totals), loose: own(loose), ...more };
  };
  if (months.length > 1 && months.every(x => /\d/.test(x))) {
    const dates = datesOf(months);
    const isDated = totals.some(x => x.line);
    return months.map((x, i) => only(parts.filter(y => sorts.get(y) === x), dates[i])).map(x => (isDated ? { ...x, totals: x.totals.filter(y => y.line) } : x));
  }
  if (parts.length < 2) {
    const own = only(parts.length ? parts : sums, labels.length > parts.length + sums.length ? { oneLine: parts[0] ?? sums[0] } : {});
    const rowsOf = top => people.filter(x => x.line?.top === top && [...parts, ...sums].includes(x.line.label)).map(x => x.at);
    return [{ ...own, people: own.people.map(x => (x.line ? { ...x, rows: rowsOf(x.line.top) } : x)) }];
  }
  // '상여' 줄의 '기본급' 칸에 적은 돈은 기본급이 아니라 상여다
  const isBase = i => columns[i].kind === 'earn' && columns[i].key === 'base';
  const nameFor = label => (labelOf(label)?.kind === 'earn' && labelOf(label).key !== 'base' ? { text: bare(label), groups: [], ...labelOf(label) } : undefined);
  const extra = parts.filter(nameFor).flatMap(label => at.filter(i => isBase(i) && people.some(x => x.line?.label === label && won(x.cells[i]))).map(i => ({ i, label })));
  const spots = at.flatMap(i => [{ i }, ...extra.filter(x => x.i === i)]);
  const isOwn = ({ i, label }, x) => (label ? x.line.label === label : !extra.some(y => y.i === i && y.label === x.line.label));
  const add = (cells, { kind, key }) => {
    const some = cells.filter(has);
    if (key === 'payday' && uniq(some.map(flat)).length > 1) { // 나누어 준 날이 서로 다르다
      return '';
    }
    const numbers = some.map(kind === 'work' ? hours : won);
    return some.length < 2 || ['who', 'rate', 'skip'].includes(kind) || !numbers.every(Number.isFinite) ? some.find(x => kind !== 'who' && !Number.isFinite(won(x))) ?? some[0] ?? '' : numbers.reduce((sum, n) => sum + n, 0);
  };
  const merge = (lines) => {
    const list = parts.flatMap(y => lines.filter(x => x.line.label === y));
    const whole = lines.find(x => sums.includes(x.line.label));
    const cells = spots.map((spot) => {
      const own = (list.length ? list.filter(x => isOwn(spot, x)) : spot.label ? [] : [whole]).map(x => x.cells[spot.i]);
      return own.some(has) || spot.label || !whole || list.some(x => has(x.cells[spot.i])) ? add(own, columns[spot.i]) : whole.cells[spot.i]; // 공제를 '계' 줄에만 적기도 한다
    });
    const { at: i, add: made } = whole && list.length ? wrongIn(list.map(x => k => x.cells[k]), k => whole.cells[k], at.filter(k => MONEY.includes(columns[k].kind))) : {};
    return { ...(list[0] ?? whole), cells, rows: lines.map(x => x.at), ...(i === undefined ? {} : { split: { label: whole.line.label, text: columns[i].text, there: won(whole.cells[i]), here: made(i) } }) };
  };
  const all = (list) => {
    const tops = uniq(list.map(x => x.line?.top ?? x.at));
    const own = new Map(tops.map(top => [top, []]));
    list.forEach(x => own.get(x.line?.top ?? x.at).push(x));
    return Array.from(own.values(), lines => (lines[0].line ? merge(lines) : { ...lines[0], cells: spots.map(({ i, label }) => (label ? '' : lines[0].cells[i])) }));
  };
  const strip = { labels: parts, isSure: people.some(x => sums.includes(x.line?.label)) };
  const whole = { ...given, columns: spots.map(({ i, label }) => (label ? { ...columns[i], ...nameFor(label) } : columns[i])), people: all(people), totals: all(totals), loose: all(loose), strip: { ...strip, label: '' } };
  // 한 줄만 읽은 것. 줄 이름이 없는 분은 첫 줄('급여')의 분이고, 줄 이름이 없는 합계는 모두 더한 것이다. 줄 번호는 그분의 첫 줄로 두어 어느 줄을 고르든 같은 분인 줄 알게 한다
  const each = (label, i) => {
    const own = list => list.filter(x => (x.line ? x.line.label === label : !i)).map(x => (x.line ? { ...x, at: x.line.top, rows: [x.at] } : x));
    return { ...given, columns: columns.map((x, k) => (isBase(k) && nameFor(label) ? { ...x, ...nameFor(label) } : x)), people: own(people), totals: totals.filter(x => x.line?.label === label), loose: own(loose), strip: { ...strip, label } };
  };
  return [whole, ...parts.map(each)];
}
