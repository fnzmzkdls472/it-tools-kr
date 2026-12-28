// 시트에서 급여대장을 찾아 사람마다 나눈다. 한 줄이 한 사람인 표, 한 사람이 두세 줄인 표, 사람이 옆으로 늘어선 표를 모두 같은 꼴로 만든다
import { PLAIN, SURNAMES, personLike } from '../mask/words.js';
import { dayIn, hours, rateIn, unnumbered, won, writtenUnit } from './amount.js';
import { MOST as HOURS, countAt, payOf, settleWork } from './count.js';
import { bare, flat, groupOf, isTail, isTotal, labelOf, spaced, uncounted } from './labels.js';
import { byMonth, isMonthLine, isMonths, isPeriod, isYearly, plainMonths, swung } from './months.js';
import { byStrip, linesOf } from './strips.js';

const WIDE = 200; // 칸은 이만큼까지 본다
const DEEP = 6; // 제목이 이보다 여러 줄이면 제목이 아니다
export const MOST = 1000; // 한 표에서 읽는 사람
export const MONEY = ['earn', 'cut', 'sum'];
export const has = x => x !== '' && x !== undefined && x !== null;
export const isNumber = x => typeof x === 'number' || (/\d/.test(x) && Number.isFinite(won(x)) && Math.abs(won(x)) > 999);
const cellOf = (rows, r, c) => rows[r]?.[c] ?? '';
// 칸의 서식 때문에 '3.3%' 로 보이는 제목은 0.033 으로 담겨 있다
const titleOf = x => typeof x === 'number' && x > 0 && x < 1 ? `${Number((x * 100).toFixed(2))}%` : x;

// 가로와 세로를 바꾼다. 항목이 아래로, 사람이 옆으로 늘어선 표를 읽을 때 쓴다
export function turned({ rows, merges = [] }) {
  const width = Math.min(1000, Math.max(0, ...rows.map(x => x.length)));
  return {
    rows: Array.from({ length: width }, (_, c) => rows.map(cells => cells[c] ?? '')),
    merges: merges.map(([a, b, c, d]) => [b, a, d, c]),
  };
}

// 한 칸에 '사번⏎성명⏎직급' 처럼 여러 줄이 든 표를 줄마다 나눈다. PDF 를 엑셀로 바꾸면 이렇게 된다. lines 는 나누기 앞의 줄 번호
const split = x => typeof x === 'string' ? x.split(/\r?\n/).map(y => y.trim()) : [x];
function unfold({ rows, merges = [] }) {
  const deep = cells => Math.max(0, ...cells.map(split).filter(x => x.length > 1 && x.filter(labelOf).length === x.length).map(x => x.length));
  const from = rows.findIndex((cells, r) => {
    const tall = deep(cells);
    return tall > 1 && cells.filter(x => split(x).length > 1 && split(x).every(labelOf)).length > 1
      && rows.slice(r + 1, r + 6).some(x => x.filter(y => split(y).length > 1 && split(y).filter(isNumber).length > 1).length > 1);
  });
  if (from < 0) {
    return { rows, merges };
  }
  const tall = Math.max(deep(rows[from]), 2);
  const at = r => r <= from ? r : from + (r - from) * tall;
  return {
    rows: rows.flatMap((cells, r) => r < from ? [cells] : Array.from({ length: tall }, (_, k) => cells.map(x => split(x)[k] ?? ''))),
    merges: merges.map(([a, b, c, d]) => [at(a), b, c >= from ? at(c + 1) - 1 : c, d]),
    lines: rows.flatMap((_, r) => r < from ? [r] : Array.from({ length: tall }, () => r)),
  };
}

// ---- 제목 줄 찾기
const TITLE = /대장|명세서|현황표|\d월|귀속|단위|^\(/; // 표의 제목에 쓰는 말. 칸들을 묶는 이름이 아니다
// 날마다 적은 근태표의 1, 2, 3 … 31 과 요일 줄
function daysIn(cells) {
  const list = cells.map((x, c) => [Number(typeof x === 'number' ? x : /^\d{1,2}일?$/.test(flat(x)) ? flat(x).replace('일', '') : Number.NaN), c]).filter(([n]) => n > 0 && n < 32);
  const run = list.filter(([n, c], i) => (list[i + 1] && list[i + 1][0] === n + 1 && list[i + 1][1] === c + 1) || (list[i - 1] && list[i - 1][0] === n - 1 && list[i - 1][1] === c - 1));
  return run.length > 9 ? new Set(run.map(x => x[1])) : new Set();
}
const isDays = cells => cells.filter(x => /^[월화수목금토일]$/.test(flat(x))).length > 6 && new Set(cells.map(flat).filter(x => /^[월화수목금토일]$/.test(x))).size > 4;
const isTaxed = cells => cells.filter(x => /^비?과세$/.test(flat(x))).length > 1 && cells.filter(has).every(x => /^(?:비?과세|구분)$/.test(flat(x)));
const isWeek = cells => isDays(cells) || isTaxed(cells); // 제목에 끼어 있지만 항목 이름은 아닌 줄
// 여러 칸 위에 적은 달과 때: '11월', '전월(11월)', '연간누계'. 글이 더 붙은 '11월 지급내역' 은 그 아래의 제목까지 보아야 안다
const isPlain = x => isPeriod(x) && /(?:월|년|달|분|급여|지급|누계|누적|증감|차이)$/.test(bare(x)) && !/^\d.*지급$/.test(bare(x));
// 제목 바로 아래에 '(시간)', '(원)', '(단위:분)' 만 적은 줄. 한 칸에만 적었으면 시간과 날의 단위일 때만 그렇게 본다
const UNIT = /^[([]?(?:단위:?)?(?:시간|분|일|회|원|천원|hr?s?)[)\]]?$/i;
const COUNTED = /^[([](?:단위:?)?(?:시간|분|일|회|hr?s?)[)\]]$/i;
function isUnits(cells) {
  const some = cells.filter(has);
  return some.length > 0 && some.every(x => typeof x === 'string' && UNIT.test(flat(x))) && some.some(x => (some.length > 1 ? /^[([]/ : COUNTED).test(flat(x)));
}
const unitOf = x => /원/.test(flat(x)) ? '금액' : /일/.test(flat(x)) ? '일수' : /회/.test(flat(x)) ? '횟수' : /분/.test(flat(x)) ? '분' : '시간';

function lookAt(given) {
  const days = daysIn(given);
  const cells = days.size ? given.map((x, c) => days.has(c) ? '' : x) : given;
  const texts = cells.slice(0, WIDE).map((x, c) => [c, titleOf(x)]).filter(([, x]) => has(x));
  const words = texts.filter(([, x]) => typeof x === 'string' && !isNumber(x));
  const known = words.map(([c, x]) => ({ c, ...labelOf(x) })).filter(x => x.kind);
  const groups = words.filter(([, x]) => groupOf(x) && !['payday', 'month'].includes(labelOf(x)?.key) && !TITLE.test(flat(x)) && !/[\d:：]/.test(flat(x)));
  const periods = words.filter(([, x]) => isPlain(x)).length;
  return { known, words: words.length, groups: groups.length > 1 || (groups.length && groups[0][0] > 1) ? groups.length : periods > 1 ? periods : 0, numbers: texts.filter(([, x]) => isNumber(x)).length };
}
const isHead = ({ known, numbers }) => known.length > 1 && numbers * 2 <= known.length;
const PLAINLY = /^(?:금액|총금액|계산금액|합계금액)$/; // 항목 이름 없이 돈이라고만 적은 칸

// '성명 | 지급합계 | 지급' 과 '기본급 | 식대' 사이에 '고정급 | 변동급' 처럼 모르는 말만 적은 줄이 끼어 있어도 한 제목이다. 바로 위의 제목에만 이름 칸이 있으면 잇는다
function linked(heads) {
  const out = [];
  heads.forEach((x) => {
    const last = out[out.length - 1];
    if (last?.name && !x.name && last.to === x.from - 1 && x.to - last.from < DEEP) {
      out[out.length - 1] = { from: last.from, to: x.to, money: last.money + x.money, name: true };
      return;
    }
    out.push(x);
  });
  return out;
}

// 이어진 제목 줄들. 사람이나 돈을 가리키는 이름이 함께 있어야 급여대장이다
// work: 돈 없이 일한 날과 시간만 적은 근태표를 찾을 때
export function headsOf(rows, work = false) {
  const looks = rows.map(lookAt);
  const heads = [];
  for (let r = 0; r < rows.length; r++) {
    const { known: first, words } = looks[r];
    // '회사명 | 별빛전자 | 지급일자 | 2026-12-31' 처럼 이름표와 값이 번갈아 있는 줄은 제목이 아니다
    const pairs = first.length * 2 <= words && !first.some(x => MONEY.includes(x.kind) || x.kind === 'work' || x.key === 'name');
    if (!isHead(looks[r]) || pairs || isWeek(rows[r])) {
      continue;
    }
    let [from, to] = [r, r];
    const over = looks[r - 1];
    if (over && !over.numbers && (isMonths(rows, r - 1, r) || (over.groups && !isHead(over) && !rows[r - 1].some(x => typeof x === 'string' && dayIn(x))))) { // '지급내역 | 공제내역' 만 적힌 윗줄
      from -= isMonths(rows, r - 2, r) ? 2 : 1; // 그 위에 달을 한 번 더 적기도 한다
    }
    while (to + 1 < rows.length && to - from + 1 < DEEP) {
      const next = looks[to + 1];
      if (isWeek(rows[to + 1]) || isUnits(rows[to + 1]) || isMonthLine(rows, to + 1)) {
        to += 1;
        continue;
      }
      if (!isHead(next) && !(next.known.length && !next.numbers && next.known.length * 2 >= next.words)) {
        break;
      }
      to += 1;
    }
    const kinds = looks.slice(from, to + 1).flatMap(x => x.known);
    const money = new Set(kinds.filter(x => MONEY.includes(x.kind)).map(x => `${x.kind}.${x.key}`));
    const named = kinds.some(x => x.key === 'name');
    // '이름 | 시급 | 시간 | 금액' 뿐인 작은 표
    const counted = ['rate', 'work'].every(kind => kinds.some(x => x.kind === kind)); // '이름 | 시급 | 시간 | 페이' 처럼 돈 칸의 이름을 몰라도
    const has_ = shape => rows.slice(from, to + 1).some(cells => cells.some(x => shape.test(bare(x))));
    const isPaid = has_(PLAINLY);
    const small = named && !money.size && (counted || (isPaid && kinds.some(x => ['rate', 'work'].includes(x.kind)))) && !has_(/^(?:항목|항목명|내역|내역명|과목|수당명|명칭)$/);
    if (work ? !money.size && !isPaid && (named || kinds.some(x => x.key === 'id')) && kinds.some(x => ['work', 'either'].includes(x.kind)) : money.size > 1 || (money.size && named) || small) {
      heads.push({ from, to, money: money.size, name: kinds.some(x => x.key === 'name') });
    }
    r = to;
  }
  return linked(heads);
}

// ---- 칸마다 이름과 묶음을 안다
// 합쳐진 칸: 그 칸을 품은 [위, 왼쪽, 아래, 오른쪽]
function coverOf(merges, { from, to }) {
  const list = merges.filter(([a, , c]) => a <= to && c >= from);
  return { list, of: (r, c) => list.find(([a, b, d, e]) => r >= a && r <= d && c >= b && c <= e) };
}

// '기본급' 아래에 '소득세' 가 있으면 묶음과 항목이 아니라 위아래 두 줄의 항목이다
function crossed(upper, lower) {
  const [a, b] = [labelOf(upper), labelOf(lower)];
  const side = x => x?.kind === 'sum' ? { earn: 'earn', cut: 'cut', net: 'cut' }[x.key] : x?.kind;
  return ['earn', 'cut'].includes(a?.kind) && ['earn', 'cut'].includes(side(b)) && side(b) !== a.kind && !/^(?:급여|임금|보수|공제|세금|보험|보험료)$/.test(bare(upper));
}

// 아는 이름이 적힌 제목 칸은, 한 사람이 여러 줄인 표에서는 옆이 비어 있어도 묶음이 아니라 그 줄의 항목이다
// '지급 | 지급 | 지급 | 공제 | 공제' 처럼 같은 글을 칸마다 적은 윗줄은 합친 칸 하나로 보고, 바로 아래에 같은 글이 또 있으면 위의 것을 비운다
function merged(given, joined, { from, to }) {
  const more = [];
  const rows = given.map((cells, r) => {
    if (r < from || r > to) {
      return cells;
    }
    if (r === to) {
      return cells.map(titleOf);
    }
    const out = cells.map((x, c) => has(x) && flat(given[r + 1]?.[c] ?? '') === flat(x) ? '' : titleOf(x));
    let start = 0;
    out.forEach((x, c) => {
      if (c && has(x) && flat(x) === flat(out[start])) {
        out[c] = '';
        return;
      }
      c - start > 1 && more.push([r, start, r, c - 1]);
      start = c;
    });
    out.length - start > 1 && has(out[start]) && more.push([r, start, r, out.length - 1]);
    return out;
  });
  return { rows, merges: more.length ? [...joined, ...more] : joined };
}
// own: 한 사람이 여러 줄인 것을 이미 아는 표. one: 여러 줄로 보였지만 한 줄인 표. twins: 돈 아래에 그 시간을 적은 칸들
export function columnsOf(given, joined, head, own = false, one = false, twins = []) {
  const { rows, merges } = merged(given, joined, head);
  const { from, to } = head;
  const cover = coverOf(merges, head);
  const width = Math.min(WIDE, Math.max(...rows.slice(from, to + 1).map(x => x.length)));
  const names = Array.from({ length: width }, () => []); // 칸마다 [줄, 이름] 들
  const groups = Array.from({ length: width }, () => []); // 칸마다 [줄, 묶음 이름] 들
  const under = (r, c) => { // 이 칸 아래의 제목 줄에 이름이 있는지
    for (let k = r + 1; k <= to; k++) {
      if (has(cellOf(rows, k, c))) {
        return true;
      }
    }
    return false;
  };
  const filled = rows.slice(from, to + 1).map(cells => cells.filter(has).length);
  const sparse = r => filled[r - from] * 2 <= Math.max(...filled); // 칸 몇 개만 적힌 윗줄은 묶음 이름이다
  const tails = (r, c, end) => rows.slice(r + 1, to + 1).some(cells => cells.slice(c, end + 1).some(x => has(x) && isTail(x)));
  // 합친 칸 바로 아래에 이름이 하나뿐이고 둘 다 아는 이름이면, 묶음과 항목이 아니라 위아래 두 줄의 항목이다
  const alone = (r, c, end) => end > c && r < to && rows.slice(r + 1, to + 1).every(cells => cells.slice(c, end + 1).filter(has).length < 2) && !tails(r, c, end);
  // 윗줄 끝에 적힌 '계' 아래, 한 사람의 첫 줄에 금액이 있고 그 오른쪽은 비어 있으면 묶음이 아니라 그 줄의 항목이다
  const counts = (r, c, text) => {
    const next = Array.from({ length: width }, (_, k) => k).find(k => k > c && has(cellOf(rows, r, k))) ?? width;
    return labelOf(text)?.kind === 'sum' && [0, 1, 2].map(k => to + 1 + k * (to - from + 1) + r - from).some(at => isNumber(cellOf(rows, at, c)) && Array.from({ length: next - c - 1 }, (_, k) => c + 1 + k).every(k => !has(cellOf(rows, at, k))));
  };
  const against = (r, c, text) => rows.slice(r + 1, to + 1).some(cells => has(cells[c]) && crossed(text, cells[c]));
  const timed = (r, c, text) => rows.slice(r + 1, to + 1).some(cells => flat(cells[c] ?? '') === `${flat(text)}시간`); // '근무시간 급여' 아래에 '근무시간 급여 시간'
  let pairs = 0;
  for (let r = from; r <= to; r++) {
    const [week, units, days] = [isWeek(rows[r]), isUnits(rows[r]), daysIn(rows[r])];
    const dated = [r, r + 1].some(k => k <= to && rows[k].filter(isPeriod).length > 1); // 달을 나란히 적은 줄과 그 윗줄. '성명' 만 합치고 달은 첫 칸에만 적기도 한다
    for (let c = 0; c < width; c++) {
      const cell = cellOf(rows, r, c);
      const isUnit = has(cell) && (units || (COUNTED.test(flat(cell)) && names[c].length + groups[c].length > 0)); // '근무시간 | (시간)' 처럼 섞어 적은 줄도 있다
      const text = isUnit ? unitOf(cell) : spaced(cell);
      if (!text || week || days.has(c)) {
        continue;
      }
      const [, , , right] = cover.of(r, c) ?? [r, c, r, c];
      if (alone(r, c, right) && labelOf(text) && rows.slice(r + 1, to + 1).some(cells => cells.slice(c, right + 1).some(labelOf))) {
        pairs += 1;
      }
      if (own && (twins.includes(c) || alone(r, c, right) || against(r, c, text) || (r < to && counts(r, c, text)) || ((labelOf(text) || !groupOf(text) || timed(r, c, text)) && !sparse(r) && !tails(r, c, Math.max(right, c + 1))))) {
        names[c].push([r, text]);
        twins.includes(c) && groups[c].push([r, text]); // 아래의 '(시간)' 이 무엇의 시간인지
        c = right;
        continue;
      }
      let end = Math.min(right, width - 1);
      if (!cover.list.length || (right === c && (dated || (groupOf(text) && !labelOf(text))))) { // 합친 칸을 알 수 없으면, 오른쪽이 비고 아래에 이름이 이어지는 데까지
        while (end + 1 < width && !has(cellOf(rows, r, end + 1)) && under(r, end + 1) && under(r, c) && !names[end + 1].length) {
          end += 1;
        }
      }
      if (end > c && r < to) {
        for (let k = c; k <= end; k++) {
          groups[k].push([r, text]);
        }
      }
      else if (r < to && under(r, c) && groupOf(text) && !labelOf(text)) { // 한 칸짜리 묶음
        groups[c].push([r, text]);
      }
      else {
        names[c].push([r, text]);
      }
      c = Math.max(c, end > c && r === to ? c : end);
    }
  }
  const lines = Array.from(new Set(names.flatMap(x => x.map(([r]) => r)))).sort((a, b) => a - b);
  // '월급여' 나 '상여' 라는 넓은 칸 아래에 '지급액 | 공제액' 이 있고 한 줄에 그 금액이 나란히 적혀 있으면, 위의 것은 항목이 아니라 묶음이다
  const inside = (at, text) => names.map((_, c) => c).filter(c => names[c].length && groups[c].some(x => x[0] === at && x[1] === text));
  const isPay = x => (x?.kind === 'sum' ? ['earn', 'paid'].includes(x.key) : x?.kind === 'earn');
  const isFull = (at, text) => [0, 1, 2].some(k => inside(at, text).filter(c => isNumber(cellOf(rows, to + 1 + k * (to - from + 1) + at - from, c))).length > 1);
  const isBlock = ([at, text], c) => inside(at, text).includes(c) && inside(at, text).some(k => isPay(labelOf(names[k][names[k].length - 1][1]))) && groups.some(list => list.some(x => x[0] === at && isFull(at, x[1])));
  const cross = names.some((list, c) => list.length && [...groups[c], ...list.slice(0, -1)].some(x => crossed(x[1], list[list.length - 1][1]) && !isBlock(x, c)));
  const stacked = own || pairs > 2 || cross || (lines.length > 1 && names.filter(x => x.filter(([, text]) => labelOf(text) && !isTail(text)).length > 1).length > 1);
  const above = (c, r) => groups[c].filter(([at]) => at < r).map(([, text]) => text);
  if (stacked && !own && !one) {
    return columnsOf(given, joined, head, true);
  }
  if (stacked && !one) {
    return { tall: lines.length, columns: names.flatMap((list, c) => list.map(([r, text]) => ({ o: lines.indexOf(r), c, text, groups: above(c, r) }))) };
  }
  return {
    tall: 1,
    columns: names.flatMap((list, c) => {
      if (!list.length) {
        return groups[c].length ? [{ o: 0, c, text: '', groups: groups[c].map(x => x[1]) }] : [];
      }
      const [r, text] = list[list.length - 1];
      return [{ o: 0, c, text, groups: [...above(c, r), ...list.slice(0, -1).map(x => x[1])] }];
    }),
  };
}

// 이름과 묶음을 함께 보고 무엇인지 정한다. soft 는 짐작이라서 합계와 맞지 않으면 바꿔 볼 수 있다는 뜻이다
export function meaning({ text, groups }) {
  const near = groups[groups.length - 1] ?? '';
  const whole = groups.map(groupOf).filter(Boolean);
  const group = whole.includes('firm') ? 'firm' : whole[whole.length - 1];
  if (near && flat(text) === `${flat(near)}시간`) {
    return { kind: 'work', key: labelOf(near)?.key ?? 'hours' };
  }
  if (isTail(text) && near) {
    const upper = labelOf(near) ?? labelOf(flat(near).replace(/(?:근로|근무|수당|내역)$/, ''));
    if (/^(?:사업주|회사|사용자|기관)/.test(bare(text)) || group === 'firm') {
      return { kind: 'firm', key: '' };
    }
    if (/^(?:근로자|직원|본인|개인|사원)/.test(bare(text)) && upper) {
      return upper;
    }
    if (/^(?:시간|시수|분$|일|h)/.test(bare(text))) {
      return { kind: 'work', key: upper?.key && ['work', 'either', 'earn'].includes(upper.kind) ? upper.key : 'hours', soft: !upper };
    }
    if (/^(?:단가|시급)/.test(bare(text))) {
      return { kind: 'rate', key: 'hour' };
    }
    if (upper) {
      return upper.kind === 'either' || upper.kind === 'work' ? { kind: 'earn', key: ['hours', 'days'].includes(upper.key) ? 'base' : upper.key } : upper;
    }
  }
  const one = labelOf(text);
  if (group === 'firm') {
    return { kind: 'firm', key: '' };
  }
  if (!one) {
    return { earn: { kind: 'earn', key: 'other', soft: true }, cut: { kind: 'cut', key: 'other', soft: true }, work: { kind: 'work', key: '', soft: true }, who: { kind: 'skip', key: '' } }[group];
  }
  if (one.kind === 'sum' && ['any', 'paid', 'part'].includes(one.key) && ['earn', 'cut'].includes(group) && !/과세/.test(bare(text))) {
    return { kind: 'sum', key: group, soft: true };
  }
  if (one.kind === 'earn' && group === 'cut') { // 공제 아래의 '식대' 는 떼는 돈이다
    return { kind: 'cut', key: 'other' };
  }
  if (one.kind === 'either' && group === 'work') {
    return { kind: 'work', key: one.key };
  }
  return one;
}

// '12월 급여' 나 '급여내역' 아래에 뗀 돈과 실지급액까지 모두 적은 대장에서는 그 묶음이 지급이라는 뜻이 아니다
export function meanings(columns) {
  const isWide = (name) => {
    const own = columns.filter(x => x.groups.includes(name)).map(x => labelOf(x.text));
    return own.some(x => x?.kind === 'sum' && x.key === 'net') || own.filter(x => x?.kind === 'cut').length > (isPeriod(name) ? 0 : 1);
  };
  const wide = new Set(Array.from(new Set(columns.flatMap(x => x.groups))).filter(x => groupOf(x) === 'earn' && isWide(x)));
  return columns.map(x => ({ ...x, kind: undefined, ...meaning({ ...x, groups: x.groups.filter(y => !wide.has(y)) }) }));
}

// ---- 사람의 줄
const NAME = /^[가-힣]{2,5}(?:\s?[A-Za-z0-9가-힣]{1,3})?$|^[A-Za-z][A-Za-z .,'-]{1,40}$|^[가-힣](?: [가-힣]){1,3}$/;
const RANK = '(?:대표|대표이사|이사|상무|전무|부사장|사장|부장|차장|과장|대리|주임|사원|팀장|실장|점장|부점장|매니저|부매니저|소장|원장|부원장|반장|조장|계장|선임|책임|수석|기사|강사|선생님|선생|쌤|인턴|셰프|주방장|조리장|조리사|캡틴|간호사|직원|알바)';
const PLACE = '(?:홀|주방|조리|서빙|홀서빙|카운터|캐셔|배달|청소|미화|바리스타|제빵|제과|설거지|세척|포장|생산|생산직|사무|사무직|영업|영업직|총무|경리|관리|관리직|운전|물류|창고|매장|현장|보조|주방보조)';
const TITLED = new RegExp(`^(.{2,20}?)[ /,·|]+(${RANK}|${PLACE})님?$`);
const JOB = new RegExp(`^(?:${RANK}|${PLACE}|오전|오후|저녁|새벽|심야|주간|야간|주말|평일|오픈|마감|단기|장기|고정|파트|파트타임|정규직|계약직|일용직|시급|월급)$`);
const LED_JOB = new RegExp(`^(${RANK}|${PLACE}|[가-힣]{1,6}(?:부|팀|과|실|점))[ /,·|]+([가-힣]{2,4})$`);
const PLACED = new RegExp(`^(?:${PLACE}|[가-힣]{1,6}(?:부|팀|과|실|점))$`);
const PLAIN_JOB = new RegExp(`^(?:${RANK}|${PLACE})$`);
// '이하늘 실장' → ['이하늘', '실장']. '주말 알바', '주방 보조' 처럼 이름 대신 적은 말은 나누지 않는다
function parted(x) {
  const [, name = '', job = ''] = x.match(TITLED) ?? [];
  if (name && !JOB.test(flat(name))) {
    return [name, job];
  }
  const [, first, last = ''] = x.match(LED_JOB) ?? []; // '대리 김보기', '영업부 / 김보기'
  return personLike(last) && !JOB.test(last) ? [last, first] : [x, ''];
}
// 이름 옆에 적은 말. 직급이면 rank, 하는 일이면 dept, 괄호 안의 글은 이름이 같은 분을 가르는 데 쓴다: '이하늘(A)', '이하늘(영업)'
export function besideOf(x) {
  const aside = spaced(x).match(/\(([^()]{1,12})\)/)?.[1] ?? '';
  const job = parted(spaced(x))[1] || (PLAIN_JOB.test(aside) ? aside : ''); // '김보기 / 홀', '김보기(주방)'
  return { rank: PLACED.test(job) ? '' : job, dept: PLACED.test(job) ? job : '', aside: /\d{5}|\d\d[./-]\d{1,2}[./-]\d/.test(aside) || unnumbered(aside) !== aside ? '' : aside };
}
const TRAIL = /[\s/,|·:_-]*\d[\d\s*xX●○•.\-–—]{4,}$/; // '김보기 900101-1***', '김보기 010-0000-0000'
// 이름 앞에 적은 번호: '1. 김보기', '1990-01-05 김보기', '1001 김보기', '1001김보기'. 짧은 번호는 뒤에 사람 이름이 남을 때만 뗀다. '1팀', '3층 홀' 은 그대로 둔다
function led(x) {
  const [all, no = ''] = x.match(/^(\d{1,3}) ?[.)] ?(?=[가-힣A-Za-z])/) ?? x.match(/^(\d[\d\s*.\-–—]{4,}?)[\s/,|·:_-]*(?=[가-힣A-Za-z])/) ?? [];
  if (all) {
    return [no.trim(), x.slice(all.length)];
  }
  const [, few, rest = ''] = x.match(/^(\d{1,4})[\s/,|·:_-]*([가-힣A-Za-z].*)$/) ?? [];
  return few && (personLike(parted(rest)[0].replace(/\([^)]*\)/g, '').trim()) || /^[A-Za-z][A-Za-z .,'-]{4,40}$/.test(rest)) ? [few, rest] : ['', x];
}
export const leadOf = x => led(unnumbered(x).replace(TRAIL, ''))[0];
export const nameOf = x => parted(led(unnumbered(x).replace(TRAIL, ''))[1])[0].replace(/\s*\([^)]*\)\s*/g, '').replace(/^([가-힣]) (?=[가-힣](?: |$))/, '$1').replace(/ (?=[가-힣]$)/, '').trim(); // '김보기(점장)', '김 보 기'
// '류상환', '임금희', '이시수' 처럼 항목 이름의 꼴과 겹치는 사람 이름
const isOddName = name => personLike(name) && /^(?:.(?:상환|시수|경비|상여|일비|단가|공제|회비|지급|수당|급여|임금)|임금[가-힣]|공제[가-힣])$/.test(name) && !/^(?:임금[계액표률율분란]|공제[계액일란표분율]|(?:기|미|총|월|주|제|선|현|차|연|소|추)(?:상환|공제|시수|지급|급여|상여|수당|회비|경비))$/.test(name);
// 급여 아래에 이어 적은 다른 지출. 사람이 아니다
const EXPENSE = /^(?:임대료|임차료|월세|관리비|공과금|전기|전기료|전기요금|전기세|수도|수도료|수도요금|수도세|가스|가스비|가스료|가스요금|통신비|인터넷|전화료|전화요금|식자재|식재료|재료비|자재비|원재료|소모품|소모품비|비품|비품비|광고비|광고료|마케팅비|홍보비|보험료|화재보험|세금|부가세|부가가치세|카드|카드값|카드대금|카드수수료|배달수수료|수수료|이자|대출이자|대출금|렌탈료|렌탈비|임차비|수선비|수리비|운송비|운반비|택배비|주유비|유류비|차량유지비|접대비|회식비|복리후생비|교통비|주차비|청소비|세탁비|쓰레기봉투|기타|기타비용|기타지출|잡비|지출|매출|매입|순이익|이익|손익|현금|시재|잔액)$/;
export const isExpense = x => EXPENSE.test(flat(x));
function isPerson(x) {
  if (typeof x !== 'string' || !has(x) || isTotal(x) || x.length > 50) {
    return false;
  }
  const name = nameOf(x);
  if (isOddName(name)) {
    return true;
  }
  return Boolean(name) && !/^\d/.test(name) && !labelOf(name) && !groupOf(name) && !isTail(name) && !isExpense(name) && (NAME.test(name) || name.length <= (/[A-Za-z]{2}/.test(name) ? 45 : 20));
}
export const looksName = x => typeof x === 'string' && (personLike(nameOf(x)) || (NAME.test(nameOf(x)) && !labelOf(x) && !groupOf(x) && !isTail(x) && !isTotal(x)));

// '성 | 이름' 으로 나누어 적은 대장. 이름 칸만 읽으면 성이 빠진 이름이 명세서에 찍힌다. sur: '성' 이 적힌 칸
const SUR = /^(?:성|성씨|姓|(?:last|family) ?name|surname)$/i;
const GIVEN = /^(?:이름|명|名|(?:first|given) ?name)$/i;
const ONE_SUR = /^(?:[가-힣]|남궁|황보|제갈|사공|선우|서문|독고|동방)$/;
const isWhole = ([sur, name]) => name.startsWith(sur) && name.length > 2;
function knownName(rows, columns, { to, end, tall }) {
  const beside = (x, shape) => columns.find(y => y.o === x.o && Math.abs(y.c - x.c) === 1 && shape.test(bare(y.text)));
  const [given] = columns.filter(x => GIVEN.test(bare(x.text)) && beside(x, SUR));
  const known = given ?? columns.find(x => x.kind === 'who' && x.key === 'name');
  // 합친 '성명' 칸 아래에 '서 | 노을' 로 나누어 적기도 한다
  const isOpen = known && !given && !columns.some(x => x.c === known.c + 1 && x.o === known.o);
  const [sur, c] = given ? [beside(given, SUR).c, given.c] : isOpen ? [known.c, known.c + 1] : [];
  const lines = c === undefined ? [] : rows.slice(to + 1, Math.min(end, to + 1 + 200)).filter((_, i) => i % tall === known.o).map(x => [x[sur], x[c]].map(y => flat(y ?? ''))).filter(x => x.every(Boolean));
  // 성을 따로 적고 이름 칸에도 성까지 적은 것(서 | 서노을)은 붙이지 않는다
  const isFull = () => lines.some(isWhole) && lines.filter(([a, b]) => b.startsWith(a)).length * 2 > lines.length;
  const isApart = given ? !isFull() : lines.filter(([a, b]) => ONE_SUR.test(a) && /^[가-힣]{1,3}$/.test(b)).length * 5 > lines.length * 4;
  return lines.length && isApart ? { ...known, c, sur } : known;
}
// 줄에 적힌 이름. 성이 다른 칸에 있으면 붙인다. 영문 이름은 적힌 차례대로 띄어 쓴다
function nameIn(cells, { c, sur }) {
  const [own, first] = [cells[c] ?? '', cells[sur] ?? ''];
  if (sur === undefined || isWhole([flat(first), flat(own)]) || typeof own !== 'string' || typeof first !== 'string' || !/^(?:[가-힣]{1,4}|[A-Za-z][A-Za-z .,'-]*)$/.test(own.trim()) || !/^(?:[가-힣]{1,2}|[A-Za-z][A-Za-z .,'-]*)$/.test(first.trim())) {
    return own;
  }
  return /[A-Za-z]/.test(own + first) ? (sur < c ? [first, own] : [own, first]).map(spaced).join(' ') : `${flat(first)}${flat(own)}`;
}

// 이름 칸이 없으면, 첫 돈 칸의 왼쪽에서 사람 이름처럼 생긴 칸을 찾는다
function findName(rows, columns, { to, end, tall }) {
  const known = knownName(rows, columns, { to, end, tall });
  if (known) {
    return known;
  }
  const first = Math.min(...columns.filter(x => MONEY.includes(x.kind)).map(x => x.c));
  const body = rows.slice(to + 1, Math.min(end, to + 1 + 200));
  const list = Array.from({ length: Math.min(first, 8) }, (_, c) => {
    const texts = body.filter((_, i) => i % tall === 0).map(x => x[c] ?? '').filter(x => has(x) && !isTotal(x));
    return { c, share: texts.length ? texts.filter(looksName).length / texts.length : 0, sure: texts.filter(x => personLike(nameOf(x))).length };
  }).filter(x => x.share > 0.6);
  const best = list.sort((a, b) => b.sure - a.sure || a.c - b.c)[0];
  return best && { o: 0, c: best.c, text: '', groups: [], kind: 'who', key: 'name', soft: true };
}

// '홀계', '주방 계' 처럼 성이 아닌 말로 끝나는 이름. 사람 이름일 수도 있어서(서정계) 이것만 보고 버리지 않는다
const maybeTotal = x => /^(?:.{1,8}(?:계|합|\d명|팀|부|과|조|파트|지점|매장)|총.{1,6}|전체.{0,4})$/.test(uncounted(x));
// 더한 줄의 이름일 수 없는 줄: 생년월일이나 입사일이 적혀 있다
const isSomeone = (x, columns) => columns.some((y, i) => y.kind === 'who' && ['birth', 'rrn', 'join'].includes(y.key) && has(x.cells[i]) && /\d{4}/.test(flat(x.cells[i])));
// '박은실', '홍길동', '김은조', '이상직' 처럼 부서 이름의 끝 글자로 끝나는 사람 이름. '전산실', '조리조', '정규직' 처럼 앞의 두 글자가 하는 일이나 때이면 부서다
const CRAFT = '전산|전기|전략|전문|조리|조제|조립|경리|경비|안내|안전|기계|기사|기획|기술|기능|주조|주방|주간|주말|방송|방재|원무|임원|임시|지원|구매|설계|설비|설치|인사|인쇄|인턴|진료|정규|정비|정보|제작|제조|제빵|제과|연구|홍보|감사|강의|강사|고객|고정|공무|공장|노무|도장|도급|문서|배관|배송|배합|변전|선별|심야|오전|오후|오픈|마감|용접|용역|하역|현장|금형|편집';
const UNIT_NAME = new RegExp(`^(?:(?:${CRAFT})[실동조직장]|(?:방배|서초|성수|반포|한남|연남|서교|신관)동)$`);
const isNamed = x => /^(?:.|남궁|황보|제갈|선우|독고|사공|서문|동방)[가-힣][실동조직장]$/.test(x) && (x.length > 3 || SURNAMES.includes(x[0])) && !UNIT_NAME.test(x);
// 부서나 지점의 이름처럼 보여서 물어보지 않아도 되는 것
const isPlace = x => !isNamed(flat(x)) && (maybeTotal(x) || PLAIN.has(flat(x)) || /(?:점|부|팀|과|실|반|조|직|동|층|장|방|사|센터|파트|라인|공정|본부|지사|사업부)$/.test(flat(x)));

// 더한 줄로 보이지만 사람 이름일 수도 있는 것은 대장의 합계 줄로 가린다. 넣어야 맞으면 사람이고, 빼야 맞으면 더한 줄이다. 그래도 모르면 물어본다
function weigh(rows, people, sum, totals) {
  const read = totals.map(x => ({ at: x.at, row: x.row }));
  const near = (add, want, count) => want.some(n => n > 0) && want.every((n, j) => !n || Math.abs(add[j] - n) <= Math.max(3, count));
  const [into, out] = [new Set(), new Set()];
  read.forEach(({ at, row: want }, t) => {
    [0, read[t - 1]?.at ?? 0].forEach((from) => { // 모두를 더한 것과, 앞의 합계 줄 다음부터 더한 것
      const mine = people.map((x, r) => r).filter(r => people[r].at < at && people[r].at >= from);
      const maybe = mine.filter(r => sum[r]);
      const base = want.map((_, j) => mine.filter(r => !sum[r]).reduce((n, r) => n + rows[r][j], 0));
      const sets = maybe.length > 8 ? [[], ...maybe.map(r => [r]), maybe] : Array.from({ length: 2 ** maybe.length }, (_, k) => maybe.filter((_, b) => Math.floor(k / 2 ** b) % 2));
      sets.filter(set => near(base.map((n, j) => n + set.reduce((all, r) => all + rows[r][j], 0)), want, mine.length)).forEach((set) => {
        maybe.forEach(r => (set.includes(r) ? into : out).add(r));
      });
    });
  });
  return r => into.has(r) && !out.has(r) ? 'person' : out.has(r) && !into.has(r) ? 'sum' : '';
}

// 부서마다 더한 줄이 사람으로 읽히면 여러 사람의 월급이 한 사람의 명세서로 나간다. 지급에서 공제를 빼도 맞아떨어져서 합계로는 못 잡는다
// 그래서 바로 위의 줄 둘 이상을 더한 값과 돈 칸이 모두 같으면 사람이 아니라 더한 줄로 본다
function sift({ people, totals, columns, ...rest }) {
  const at = columns.map((x, i) => i).filter(i => [...MONEY, 'firm'].includes(columns[i].kind));
  const rows = people.map(x => at.map((i) => {
    const n = won(x.cells[i]);
    return Number.isFinite(n) ? n : 0;
  }));
  const sum = people.map(() => false);
  rows.forEach((row, r) => {
    const own = row.map((n, j) => [n, j]).filter(([n]) => n);
    const named = maybeTotal(people[r].name) && !personLike(nameOf(people[r].name));
    if (own.length < (named ? 1 : 3) || isSomeone(people[r], columns)) {
      return;
    }
    const fits = (add, count) => own.every(([n, j]) => Math.abs(add[j] - n) <= Math.min(9, count)) && row.every((n, j) => n || !add[j] || named);
    for (const skip of [true, false]) { // 앞에서 더한 줄로 본 것은 빼고 더한다. 그다음에는 넣고도 더해 본다
      const add = row.map(() => 0);
      let count = 0;
      for (let k = r - 1; k >= 0 && !sum[r]; k--) {
        if (skip && sum[k]) {
          continue;
        }
        rows[k].forEach((n, j) => {
          add[j] += n;
        });
        count += rows[k].some(Boolean) ? 1 : 0; // 쉬어서 금액이 없는 분은 더한 것이 아니다
        sum[r] = (count > 1 || (named && /(?:계|합|명)$/.test(uncounted(people[r].name)))) && fits(add, count);
      }
    }
  });
  const number = x => at.map((i) => {
    const n = won(x.cells[i]);
    return Number.isFinite(n) ? n : 0;
  });
  const judge = sum.some(Boolean) ? weigh(rows, people, sum, totals.map(x => ({ at: x.at, row: number(x) }))) : () => '';
  const doubt = new Set();
  sum.map((x, r) => r).filter(r => sum[r]).forEach((r) => {
    const { name } = people[r];
    const what = judge(r);
    if (what === 'person' ? !maybeTotal(name) || personLike(nameOf(name)) : what === '' && !isPlace(name)) {
      doubt[what === 'person' ? 'delete' : 'add'](r);
      sum[r] = false;
    }
  });
  return { ...rest, columns, people: people.map((x, r) => doubt.has(r) ? { ...x, doubt: true } : x).filter((_, r) => !sum[r]), totals: [...totals, ...people.filter((_, r) => sum[r]).map(({ at, name, cells }) => ({ at, text: name, cells }))].sort((a, b) => a.at - b.at) };
}

const same = (a, b) => a.length > 1 && a.every(([r, c, text], i) => b[i] && b[i][1] === c && b[i][2] === text && b[i][0] - b[0][0] === r - a[0][0]);
const written = (rows, { from, to }) => rows.slice(from, to + 1).flatMap((cells, r) => cells.map((x, c) => [r, c, flat(x)]).filter(x => x[2]));

// 오른쪽에 같은 사람들의 이름을 다시 적은 칸(옆에 붙인 근태표). '영문 이름' 처럼 이름이 겹치지 않는 칸은 아니다
function againOf(rows, { columns, name, from, to }) {
  const some = columns.filter(x => x.kind === 'who' && x.key === 'name' && x.o === name.o && x.c > name.c).map(x => x.c);
  const namesIn = c => rows.slice(from, to).map(cells => cells[c] ?? '').filter(looksName).map(x => flat(nameOf(x)));
  const own = new Set(some.length ? namesIn(name.c) : []);
  return some.filter((c) => {
    const list = namesIn(c);
    return list.filter(x => own.has(x)).length * 2 > list.length;
  });
}
function peopleOf(given, { columns, tall, name, from, to }) {
  const [people, totals, loose] = [[], [], []];
  const lines = tall === 1 ? linesOf(given, { columns, name, from, to }, { nameAt: r => nameIn(given[r] ?? [], name), isPerson }) : undefined; // 한 분을 여러 줄로 나누어 적은 것
  const rows = lines?.rows ?? given;
  const again = againOf(rows, { columns, name, from, to });
  // 아래에 이어 적은 다른 표의 제목 줄: '성명 | 근무일수 | 근무시간'. 거기부터는 이 대장의 사람이 아니다
  const isOther = r => labelOf(cellOf(rows, r, name.c))?.key === 'name' && [1, 2].some(k => looksName(cellOf(rows, r + k, name.c)))
    && rows[r].some((x, c) => has(x) && c !== name.c && !columns.some(y => y.c === c && [y.text, ...y.groups].some(z => flat(z) === flat(x))));
  const isJoined = cells => nameIn(cells, name) !== (cells[name.c] ?? ''); // 성이 '계' 인 분은 합계 줄이 아니다
  const totalIn = cells => cells.slice(0, Math.max(name.c + 1, 3)).find((x, c) => typeof x === 'string' && isTotal(x) && !(c === name.sur && isJoined(cells)));
  // 두세 줄짜리 표에 한 줄만 끼어들면(부서 이름, 한 줄짜리 소계) 그 뒤로 모두 밀린다. 지급에서 공제를 뺀 것이 실지급액인 자리를 보아 어디서 다시 시작할지 안다
  const net = columns.findIndex(x => x.kind === 'sum' && x.key === 'net');
  const isFit = (r) => {
    const line = columns.map(x => won(cellOf(rows, r + x.o, x.c)) || 0);
    const [pay, off] = [['earn', 'earn'], ['cut', 'cut']].map(([kind, key]) => line[columns.findIndex(x => x.kind === 'sum' && x.key === key)] || line.reduce((sum, n, i) => sum + (columns[i].kind === kind ? n : 0), 0));
    return line[net] !== 0 && Math.abs(pay - off - line[net]) <= 3;
  };
  const skips = (r, other) => tall > 1 && net >= 0 && isFit(r + 1) && !isFit(other); // 바로 다음 줄부터 읽으면 한 사람이 바르게 읽힌다
  let r = from;
  while (r < to) {
    const cells = rows[r] ?? [];
    const own = nameIn(rows[r + name.o] ?? [], name);
    const wrong = again.find(c => looksName(cellOf(rows, r + name.o, c)) && flat(nameOf(cellOf(rows, r + name.o, c))) !== flat(nameOf(own))); // 다른 분의 이름이 적힌 자리. 그 뒤는 남의 것이다
    const line = columns.map(x => (x.c >= wrong ? '' : cellOf(rows, r + x.o, x.c)));
    const numbers = columns.filter((x, i) => ['earn', 'cut', 'sum', 'either', 'firm', undefined].includes(x.kind) && isNumber(line[i])).length;
    if (totalIn(cells) !== undefined) {
      numbers && totals.push({ at: r, text: spaced(totalIn(cells)), cells: line });
      r += !numbers || skips(r, r + tall) ? 1 : tall;
    }
    else if (skips(r, r)) { // '주방' 처럼 부서 이름만 적은 줄
      r += 1;
    }
    else if (isPerson(own) && (numbers || looksName(own))) {
      people.push({ at: r, name: spaced(own), cells: line });
      r += tall;
    }
    else if (isOther(r)) {
      break;
    }
    else {
      // 한 사람이 두세 줄인 표에서 빈 줄 바로 다음이 사람이면, 그 사람의 줄을 이름 없는 줄로 보지 않는다
      const soon = Array.from({ length: tall - 1 }, (_, k) => r + k + 1).some(y => isPerson(nameIn(rows[y + name.o] ?? [], name)) || totalIn(rows[y] ?? []) !== undefined);
      const lost = numbers > 0 && !soon;
      lost && loose.push({ at: r, cells: line });
      r += lost ? tall : 1;
    }
  }
  const lined = list => (lines ? list.map(x => (lines.of.has(x.at) ? { ...x, line: lines.of.get(x.at) } : x)) : list);
  return { people: lined(people), totals: lined(totals), loose: lined(loose) };
}

// 항목 이름을 손님이 지은 대장. '알바 급여 | 알바 급여 시간' 처럼 짝이 있으면 하나는 돈이고 하나는 그 시간이다
function pairNames(columns, people) {
  const most = i => people.map(x => won(x.cells[i])).filter(Number.isFinite).reduce((a, b) => Math.max(a, b), 0);
  const stem = x => flat(x.text).replace(/\((시간|시간수|시수|분|h|hr|hrs)\)$/i, '$1').match(/^(.{2,14}?)(?:시간|시간수|시수|분|h|hr|hrs)$/i)?.[1];
  const limit = x => /\(분\)$/.test(flat(x.text)) ? HOURS * 60 : HOURS;
  const out = [...columns];
  columns.forEach((x, i) => {
    const name = stem(x);
    const at = name ? columns.findIndex((y, k) => k !== i && flat(y.text) === name) : -1;
    if (at < 0 || most(i) > limit(x) || most(at) < 1000 || (columns[at].kind === 'rate' && most(at) < 100000)) {
      return;
    }
    const mine = columns[at];
    const key = mine.kind === 'earn' || (mine.kind === 'either' && !['days', 'hours'].includes(mine.key)) ? mine.key : 'base'; // '연장(h) | 연장' 의 뒤 칸은 연장수당이다
    out[at] = mine.kind === 'earn' ? mine : { ...mine, kind: 'earn', key, soft: true };
    out[i] = { ...x, kind: 'work', key: key === 'base' || key === 'other' ? 'hours' : key };
  });
  return out;
}

// '연장수당 | 시간 | 야간수당 | 시간', '연장수당 | (시간)' 처럼 단위만 적은 칸은 '일한 시간' 이 아니라 옆에 적힌 돈의 것이다
// 앞의 것인지 뒤의 것인지는 시급과 곱해 보고, 끝내 모르면 시간으로 적지 않는다
function pairUnits(columns, people) {
  const at = columns.map((_, i) => i);
  const lone = at.filter(i => /^[([]?(?:시간수?|분|일수|hr?s?)[)\]]?$/i.test(flat(columns[i].text)) && !payOf({ ...columns[i], text: unitOf(columns[i].text) }));
  const isPaid = k => columns[k] && ['earn', 'either', undefined].includes(columns[k].kind) && people.some(x => won(x.cells[k]) > HOURS);
  // '1주' 와 '2주' 아래마다 '시간 | 급여' 가 하나씩이면 묶음이 벌써 짝을 지어 준다
  const under = (list, name) => list.filter(k => columns[k].groups.some(y => flat(y) === flat(name)));
  const mains = at.filter(k => isPaid(k) && (!columns[k].kind || columns[k].key === 'base' || isTail(columns[k].text)));
  const isBound = i => columns[i].groups.some(y => under(lone, y).length === 1 && under(mains, y).length === 1);
  const units = lone.filter(i => !isBound(i) && (COUNTED.test(flat(columns[i].text)) || lone.some(k => k !== i && unitOf(columns[k].text) === unitOf(columns[i].text)))); // '일수 | 시간' 은 일한 날과 시간이다
  if (!units.length) {
    return columns;
  }
  const rates = at.filter(i => columns[i].kind === 'rate');
  const isMade = (cells, i, k) => won(cells[k]) > 0 && rates.some(r => [0.5, 1, 1.5, 2].some(by => Math.abs(countAt({ minute: unitOf(columns[i].text) === '분' }, cells[i]) * rateIn(cells[r]) * by - won(cells[k])) <= 10));
  const topOf = k => flat(columns[k].groups[columns[k].groups.length - 1]);
  const sides = units.map((i) => {
    const near = [-1, 1].filter(side => isPaid(i + side));
    const own = near.filter(side => topOf(i + side) === topOf(i)); // 옆 묶음의 돈보다 같은 묶음의 돈이 먼저다
    return (own.length ? own : near).map(side => ({ side, fit: people.filter(x => isMade(x.cells, i, i + side)).length }));
  });
  const lean = Array.from(new Set(sides.filter(x => x.length === 1).map(x => x[0].side)));
  const out = [...columns];
  units.forEach((i, k) => {
    const [a, b] = sides[k];
    if (!a) { // 옆에 돈이 없으면 정말 일한 시간일 수 있다
      return;
    }
    const side = !b ? a.side : a.fit === b.fit ? (lean.length === 1 ? lean[0] : 0) : a.fit > b.fit ? a.side : b.side;
    const own = side ? { ...columns[i], text: unitOf(columns[i].text), groups: [...columns[i].groups, columns[i + side].text] } : columns[i];
    out[i] = { ...own, ...(side ? meaning(own) : { kind: 'skip', key: '' }) };
  });
  return out;
}

// ---- 모르는 칸은 가까운 칸을 보고 짐작한다
function near(columns, i) {
  const { o, c } = columns[i];
  const line = columns.filter(x => x.o === o && MONEY.includes(x.kind) && !x.soft);
  const left = line.filter(x => x.c < c).pop();
  const right = line.find(x => x.c > c);
  const side = x => x && (x.kind === 'sum' ? { earn: 'earn', cut: 'cut' }[x.key] : x.kind);
  if (!left) {
    return undefined; // 첫 돈 칸보다 앞에 있으면 사번이나 시급 같은 것이다
  }
  if (left.kind === 'sum') {
    return right && left.key !== 'net' ? side(right) : undefined;
  }
  return !right || side(right) === side(left) || right.kind === 'sum' ? side(left) : side(left);
}

// 제목이 비어 있는데 돈이 든 칸. 합계에는 들어 있을 수 있어서 버리지 않는다
function nameless(rows, columns, { from, to }) {
  const money = columns.filter(x => MONEY.includes(x.kind)).map(x => x.c);
  const taken = new Set(columns.map(x => x.c));
  const out = [...columns];
  for (let c = Math.min(...money) + 1; c < Math.max(...money); c++) {
    if (!taken.has(c) && rows.slice(from, to).some(cells => isNumber(cells[c] ?? '') && Math.abs(won(cells[c])) > 999)) {
      out.push({ o: 0, c, text: '', groups: [], kind: undefined, nameless: true });
    }
  }
  return out.length > columns.length ? out.sort((a, b) => a.c - b.c) : columns;
}

function settleKinds(columns, people) {
  const values = i => people.map(x => won(x.cells[i])).filter(n => Number.isFinite(n) && n !== null && n !== 0);
  const all = columns.map((x, i) => {
    const list = values(i);
    if (x.kind === 'either') { // '연장' 칸에 든 것이 12 나 '12시간' 이면 시간, 150,000 이면 돈이다
      const small = list.length ? list.every(n => Math.abs(n) <= HOURS) : people.some(p => writtenUnit(p.cells[i]));
      if (small) {
        return { ...x, kind: 'work' };
      }
      return x.key === 'late' ? { ...x, kind: 'cut', key: 'other' } : { ...x, kind: 'earn', key: x.key === 'hours' || /^(?:근무|근로)$/.test(bare(x.text)) ? 'base' : x.key };
    }
    // '현장' 이나 '업무' 칸에 돈이 들었으면 근무지나 직책이 아니라 모르는 항목이다
    if (x.kind === 'who' && ['dept', 'rank', 'type'].includes(x.key) && list.length && list.every(n => Math.abs(n) > 999) && people.every(p => !has(p.cells[i]) || Number.isFinite(won(p.cells[i])))) {
      return { ...x, kind: undefined, key: undefined };
    }
    return x;
  });
  const net = columns.every(x => !x.o) ? all.findIndex(x => x.kind === 'sum' && x.key === 'net') : -1;
  // '상여' 라는 묶음 안에 지급액과 함께 있는 것은 상여에서 뗀 돈이다
  const isPaid = x => (x.kind === 'sum' ? ['earn', 'paid'].includes(x.key) : x.kind === 'earn' && !/퇴직/.test(x.text));
  const isApart = x => all.some((y, k) => k > net && isPaid(y) && y.groups.some(z => x.groups.includes(z)));
  all.forEach((x, i) => { // 실지급액 뒤에 같은 이름으로 다시 나오는 4대보험은 회사가 내는 몫이다
    if (net > 0 && i > net && x.kind === 'cut' && ['pension', 'health', 'care', 'employ', 'four'].includes(x.key) && all.slice(0, net).some(y => y.kind === 'cut' && y.key === x.key) && !isApart(x)) {
      all[i] = { ...x, kind: 'firm', key: '' };
    }
  });
  const counted = settleWork(all, people);
  const filled = counted.map((x, i) => x.kind || (!x.text && !x.nameless) ? x : { ...x, guess: near(counted, i), money: values(i).some(n => Math.abs(n) > 999) });
  return filled.map((x) => {
    if (x.kind || (!x.text && !x.nameless)) {
      return x.kind ? x : { ...x, kind: 'skip', key: '', soft: true, blank: true };
    }
    return x.guess && x.money ? { ...x, kind: x.guess, key: 'other', soft: true, unknown: true } : { ...x, kind: 'skip', key: '', soft: true, unknown: x.money };
  });
}

// 표 위의 글. 뒤집은 표이면 뒤집기 앞의 시트에서 위쪽 줄들을 본다
function aroundOf(sheet, { rows }, flip, head) {
  if (!flip) {
    return rows.slice(Math.max(0, head.from - 12), head.from);
  }
  return sheet.rows.slice(0, 6);
}
// 합친 칸을 모르는 채로(붙여 넣은 것) 제목이 띄엄띄엄 있으면, 다음 제목 앞까지를 그 제목의 자리로 본다
function spread(rows, head) {
  const starts = Array.from(new Set(rows.slice(head.from, head.to + 1).flatMap(cells => cells.map((x, c) => has(x) ? c : -1).filter(c => c >= 0)))).sort((a, b) => a - b);
  return starts.length > 4 && starts[starts.length - 1] - starts[0] + 1 >= starts.length * 1.8 ? starts.map((c, i) => [c, (starts[i + 1] ?? c + 3) - 1]) : [];
}
// 합친 칸이 많은 보고서는 제목과 값의 시작하는 자리가 한두 칸씩 어긋난다. 값을 가장 많이 겹치는 제목 아래로 옮긴다
function snap(rows, merges, head, end) {
  const wide = (r, c) => merges.find(([a, b, d, e]) => r >= a && r <= d && b === c && e > c)?.[3] ?? c;
  const names = merges.length ? rows.slice(head.from, head.to + 1).flatMap((cells, k) => cells.map((x, c) => [head.from + k, c, x]).filter(x => has(x[2])).map(([r, c]) => [c, wide(r, c)])) : spread(rows, head);
  if (names.filter(([a, b]) => b > a).length < Math.max(3, names.length / 2)) {
    return rows;
  }
  const starts = new Set(names.map(x => x[0]));
  return rows.map((cells, r) => {
    if (r <= head.to || r >= end || cells.every((x, c) => !has(x) || starts.has(c))) {
      return cells;
    }
    const out = cells.map((x, c) => starts.has(c) ? x : '');
    cells.forEach((x, c) => {
      if (has(x) && !starts.has(c)) {
        const last = wide(r, c);
        const [best] = names.map(([a, b]) => [a, Math.min(b, last) - Math.max(a, c) + 1]).filter(y => y[1] > 0).sort((a, b) => b[1] - a[1]);
        out[best && !has(out[best[0]]) ? best[0] : c] = x;
      }
    });
    return out;
  });
}

// '시간' 줄과 '금액' 줄이 번갈아 나오는 표. 그 말이 적힌 칸을 찾는다
const SORT = [['n', /^(?:시간|시간수|시수|일수|h|hr|hrs)/], ['rate', /^(?:단가|시급|통상시급)/], ['firm', /^(?:회사|사업주|사용자|기관)/], ['won', /^(?:금액|급여|수당|지급액?|원|근로자|직원|본인)/]];
const sortOf = x => typeof x === 'string' && isTail(x) ? SORT.find(([, shape]) => shape.test(bare(x)))?.[0] : undefined;
function markOf(rows, columns, from, to) {
  const money = columns.filter(x => MONEY.includes(x.kind)).map(x => x.c); // 돈 칸이 없는 표(근무시간, 회사 부담금)도 온다
  for (let c = 0; money.length && c <= Math.min(...money); c++) {
    const list = rows.slice(from, to).map(x => x[c] ?? '').filter(has);
    const sorts = list.map(sortOf).filter(Boolean);
    if (sorts.length > 1 && sorts.length * 5 >= list.length * 4 && new Set(sorts).size > 1 && sorts.includes('won')) {
      return c;
    }
  }
  return undefined;
}
function pairedOf(rows, { columns, mark, name, from, to }) {
  const plain = x => ['who', 'rate', 'sum', 'skip', 'firm'].includes(x.kind);
  const sorts = Array.from(new Set(rows.slice(from, to).map(x => sortOf(x[mark])).filter(Boolean)));
  const spots = columns.flatMap((x, i) => plain(x) || x.c === mark ? [{ i }] : sorts.map(sort => ({ i, sort })));
  const people = [];
  for (let r = from; r < to; r++) {
    const own = cellOf(rows, r, name.c);
    if (isPerson(own)) {
      people.push({ at: r, name: spaced(own), lines: [] });
    }
    else if (has(own) || !sortOf(cellOf(rows, r, mark))) {
      continue; // 합계나 빈 줄
    }
    people.length && people[people.length - 1].lines.push(r);
  }
  const cells = ({ lines }) => spots.map(({ i, sort }) => {
    const list = sort ? lines.filter(r => sortOf(cellOf(rows, r, mark)) === sort) : lines;
    return list.map(r => cellOf(rows, r, columns[i].c)).find(has) ?? '';
  });
  const made = people.map(({ lines, ...x }) => ({ ...x, cells: cells({ lines }) }));
  const keep = spots.map(({ sort }, k) => !sort || sort === 'won' || made.some(x => has(x.cells[k])));
  const named = { n: '시간', rate: '단가', firm: '회사' };
  return {
    columns: spots.map(({ i, sort }) => named[sort] || (sort && ['work', 'either'].includes(labelOf(columns[i].text)?.kind)) ? { o: 0, c: columns[i].c, text: named[sort] ?? '금액', groups: [...columns[i].groups, columns[i].text] } : columns[i]).filter((_, k) => keep[k]).map(x => ({ ...x, kind: undefined, ...meaning(x) })),
    people: made.map(x => ({ ...x, cells: x.cells.filter((_, k) => keep[k]) })),
    totals: [],
    loose: [],
  };
}

// 읽은 칸과 사람을 다음 단계가 쓰는 꼴로 마무리한다
// 돈 칸이 하나뿐이면 합계가 아니라 그 돈이 지급 항목이다. '이름 | 시급 | 시간 | 지급액'
function lone(columns, people) {
  const at = columns.map((x, i) => i).filter(i => [...MONEY, 'either'].includes(columns[i].kind));
  const plainly = columns.findIndex(x => !x.kind && PLAINLY.test(bare(x.text)));
  const isPaid = i => people.length > 0 && people.filter(x => isNumber(x.cells[i] ?? '') && Math.abs(won(x.cells[i])) > 9999).length * 2 > people.length;
  const others = columns.map((x, i) => i).filter(i => !columns[i].kind && isPaid(i));
  const isSettle = x => x.kind === 'cut' && x.key === 'settle' && !/세|환급|추징/.test(bare(x.text)); // '정산금액'
  const only = at.length === 1 && (columns[at[0]].kind === 'sum' || isSettle(columns[at[0]])) && plainly < 0 ? at[0] : at.length ? -1 : plainly >= 0 ? plainly : others.length === 1 ? others[0] : -1;
  return only < 0 ? columns : columns.map((x, i) => i === only ? { ...x, kind: 'earn', key: 'base', soft: false, called: '급여' } : x);
}
export function finish({ marks: _, title: __, last: ___, ...x }) {
  const { people, ...one } = sift({ ...x, columns: settleKinds(lone(pairNames(pairUnits(x.columns, x.people), x.people), x.people), x.people) });
  return { ...one, people: people.slice(0, MOST), more: Math.max(0, people.length - MOST) };
}

// 제목만 보고 한 사람이 두 줄이라고 여겼는데, 제목이 빈 자리에 금액이 들어 있는 사람이 많거나 이름이 줄마다 적혀 있으면 한 줄짜리 표다
// '급여 | 공제' 아래에 '기본급 | 소득세' 처럼 큰 제목마다 칸이 하나뿐인 대장. 두 줄로 읽으면 아래 분의 금액이 위 분의 명세서에 찍힌다
function isStray(rows, { tall, columns, name, people }, { from, to }, end) {
  if (tall < 2) {
    return false;
  }
  const lines = Array.from({ length: tall }, (_, o) => o);
  const spots = new Set([...columns.map(x => `${x.o}.${x.c}`), ...rows.slice(from, to + 1).flatMap((cells, o) => cells.map((x, c) => has(x) ? `${o}.${c}` : ''))]);
  const paid = people.filter(({ at }) => lines.some(o => (rows[at + o] ?? []).some((x, c) => isNumber(x ?? '') && Math.abs(won(x)) > 999 && !spots.has(`${o}.${c}`))));
  const title = o => flat(cellOf(rows, from + o, name.c));
  const isOpen = lines.every(o => !title(o) || title(o) === title(name.o)); // '성명' 아래에 '직급' 처럼 다른 제목이 없다
  const names = rows.slice(to + 1, end).map(cells => flat(nameOf(nameIn(cells ?? [], name)))).map(x => (personLike(x) && !JOB.test(x) ? x : ''));
  const next = names.filter((x, i) => x && names[i + 1] && names[i + 1] !== x).length;
  return paid.length * 2 > people.length || (isOpen && next > 0 && next * 2 >= names.filter(Boolean).length);
}
// 제목은 '급여' 아래에 '근무시간' 하나뿐이어도, 이름이 적힌 줄에는 돈이 있고 바로 아래 이름 없는 줄에는 시간이 있으면 한 사람이 두 줄이다
function twinsOf(rows, columns, head, end) {
  const name = columns.find(x => meaning(x)?.key === 'name');
  const some = name ? columns.filter(x => x.groups.length && meaning(x)?.kind === 'work' && payOf(x)) : [];
  const isNamed = r => has(cellOf(rows, r, name.c)) && !isTotal(cellOf(rows, r, name.c));
  const tops = some.length ? Array.from({ length: Math.max(0, end - head.to - 1) }, (_, k) => head.to + 1 + k).filter(r => isNamed(r) && some.some(({ c }) => won(cellOf(rows, r, c)) > HOURS)) : [];
  const under = tops.filter(r => !has(cellOf(rows, r + 1, name.c)) && some.some(({ c }) => hours(cellOf(rows, r + 1, c)) > 0 && hours(cellOf(rows, r + 1, c)) <= HOURS));
  return under.length * 2 > tops.length ? some.map(x => x.c) : [];
}
// 거꾸로 이름 칸의 제목만 '성명 / 주민등록번호', '부서 / 성명' 두 줄이고, 금액이 든 줄마다 바로 아래에 글만 든 줄이 있으면 두 줄짜리다
function layout(rows, merges, head, end) {
  const got = columnsOf(rows, merges, head);
  if (got.tall > 1) {
    return got;
  }
  const twins = twinsOf(rows, got.columns, head, end);
  if (twins.length) {
    return columnsOf(rows, merges, head, true, false, twins);
  }
  const both = got.columns.find((x) => {
    const keys = [...x.groups, x.text].map(labelOf).filter(y => y?.kind === 'who').map(y => y.key);
    return keys.includes('name') && new Set(keys).size > 1;
  });
  if (!both) {
    return got;
  }
  const money = got.columns.filter(x => [...MONEY, 'either'].includes(meaning(x)?.kind));
  const isPaid = r => money.some(({ c }) => isNumber(cellOf(rows, r, c)));
  const isOne = r => has(cellOf(rows, r, both.c)) && !isTotal(cellOf(rows, r, both.c));
  const tops = Array.from({ length: Math.max(0, end - head.to - 1) }, (_, k) => head.to + 1 + k).filter(r => isPaid(r) && isOne(r));
  const under = tops.filter(r => r + 1 < end && !isPaid(r + 1) && isOne(r + 1));
  return under.length * 2 > tops.length ? columnsOf(rows, merges, head, true) : got;
}

// 부서 이름을 위아래로 합친 칸에 한 번만 적은 것을 그 옆의 모두에게 준다
function shared(rows, merges, columns, people) {
  const at = columns.map((x, i) => i).filter(i => columns[i].kind === 'who' && ['dept', 'rank', 'type'].includes(columns[i].key));
  const tall = merges.filter(([a, , c]) => c > a);
  const from = (r, c) => {
    const [a, b] = tall.find(([top, left, low, right]) => r >= top && r <= low && c >= left && c <= right) ?? [];
    return a === undefined ? '' : cellOf(rows, a, b);
  };
  return at.length && tall.length ? people.map(x => ({ ...x, cells: x.cells.map((y, i) => has(y) || !at.includes(i) ? y : from(x.at + columns[i].o, columns[i].c)) })) : people;
}

// 한 시트의 급여대장들. 표가 둘이면(정직원과 알바) 둘 다 준다
export function tablesIn(sheet, flip) {
  const { rows: typed, merges = [] } = flip ? turned(sheet) : sheet;
  const given = plainMonths(typed);
  const heads = headsOf(given);
  const rows = heads.reduce((list, head, i) => snap(list, merges, head, heads[i + 1]?.from ?? list.length), given);
  const out = [];
  const readBy = (head, end, { tall, columns: raw }) => {
    const known = meanings(swung(raw));
    const columns = tall === 1 && known.some(x => MONEY.includes(x.kind)) ? nameless(rows, known, { from: head.to + 1, to: end }) : known;
    const name = findName(rows, columns, { to: head.to, end, tall });
    if (!name) {
      return undefined;
    }
    const mark = tall === 1 ? markOf(rows, columns, head.to + 1, end) : undefined;
    const got = mark === undefined ? peopleOf(rows, { columns, tall, name, from: head.to + 1, to: end }) : pairedOf(rows, { columns, mark, name, from: head.to + 1, to: end });
    return { tall, columns, name, ...got, people: shared(rows, merges, got.columns ?? columns, got.people) };
  };
  heads.forEach((head, i) => {
    const end = heads[i + 1]?.from ?? rows.length;
    const last = out[out.length - 1];
    const marks = written(rows, head);
    if (last && same(last.marks, marks)) { // 쪽이 바뀌어 다시 나온 제목
      const more = peopleOf(rows, { ...last, from: head.to + 1, to: end });
      const own = rows.slice(last.last, head.from);
      const first = [...last.people, ...last.totals].length;
      if (!own.flat().some(x => /\d ?월/.test(x)) || own.map(x => x.map(flat).join('')).join('') === last.title) { // 달이 바뀌어 다시 나온 제목은 다른 표로 둔다
        ['people', 'totals', 'loose'].forEach(key => last[key].push(...more[key]));
        last.last = first < last.people.length + last.totals.length ? Math.max(...[...more.people, ...more.totals].map(x => x.at)) + last.tall : last.last;
        return;
      }
      more.people.length && out.push({ ...last, head, around: last.around, above: own, last: Math.max(...[...more.people, ...more.totals].map(x => x.at)) + last.tall, title: own.map(x => x.map(flat).join('')).join(''), ...more });
      return;
    }
    const first = readBy(head, end, layout(rows, merges, head, end));
    const got = first && isStray(rows, first, head, end) ? readBy(head, end, columnsOf(rows, merges, head, false, true)) : first;
    const above = rows.slice(last?.last ?? 0, head.from);
    got?.people.length && !isYearly(got.columns) && out.push({ flip, head, marks, around: aroundOf(sheet, { rows }, flip, heads[0]), above, title: above.map(x => x.map(flat).join('')).join(''), last: Math.max(...[...got.people, ...got.totals].map(x => x.at)) + got.tall, ...got });
  });
  return out.flatMap(byStrip).flatMap(byMonth).map(finish).filter(x => x.people.length);
}

// 표를 얼마나 알아보았는지: 사람마다 돈이 적힌 서로 다른 항목의 개수. 같은 항목이 되풀이되면(사람을 옆으로 잘못 이은 것) 한 번만 센다
export const worth = list => list.filter(x => !x.strip?.label).reduce((n, x) => n + x.people.reduce((sum, { cells }) => sum + new Set(x.columns.map((y, i) => MONEY.includes(y.kind) && !y.soft && won(cells[i]) ? `${y.kind}${flat(y.text)}${flat((y.groups ?? []).join('/'))}` : '').filter(Boolean)).size, 0), 0);
// { rows, merges } → 표들
// 일한 날과 시간만 적은 표
export function hoursOf(sheet) {
  const { rows, merges = [] } = sheet;
  return headsOf(rows, true).flatMap((head, i, heads) => {
    const { tall, columns: raw } = columnsOf(rows, merges, head);
    const columns = raw.map(x => ({ ...x, kind: undefined, ...meaning(x) })).map(x => x.kind === 'either' ? { ...x, kind: 'work' } : x);
    const name = knownName(rows, columns, { to: head.to, end: heads[i + 1]?.from ?? rows.length, tall }) ?? columns.find(x => x.key === 'id');
    const { people } = peopleOf(rows, { columns, tall, name, from: head.to + 1, to: heads[i + 1]?.from ?? rows.length });
    return people.length ? [{ columns: settleWork(columns, people), people, around: rows.slice(Math.max(0, head.from - 12), head.from) }] : [];
  });
}

export function tablesOf(given) {
  const sheet = unfold(given);
  const { lines } = sheet;
  // 숨긴 칸에 적힌 항목과 숨긴 줄에 적힌 사람. 사람이 옆으로 늘어선 표에서는 거꾸로다
  const [low, side] = [new Set(given.hidden ?? []), new Set(given.tucked ?? [])];
  const veil = x => ({ ...x, columns: x.columns.map(y => (x.flip ? low : side).has(y.c) ? { ...y, veiled: true } : y), ...(x.flip && side.size ? { people: x.people.map(y => side.has(y.at) ? { ...y, hidden: true } : y) } : {}) });
  const plain = tablesIn(sheet, false).map(veil);
  if (lines) {
    return plain.map(x => ({ ...x, people: x.people.map(y => ({ ...y, at: lines[y.at] })), totals: x.totals.map(y => ({ ...y, at: lines[y.at] })) }));
  }
  const wide = Math.max(0, ...sheet.rows.slice(0, 200).map(x => x.length));
  const flipped = wide > 1 && wide < 400 && sheet.rows.length < 400 ? tablesIn(sheet, true).map(veil) : [];
  return worth(flipped) > worth(plain) ? flipped : plain;
}
