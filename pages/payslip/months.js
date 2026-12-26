// 여러 달을 옆으로 나란히 적은 급여대장. 달 이름을 알아보고, 달마다 한 벌씩 나눈다
import { dayIn, won } from './amount.js';
import { bare, flat, labelOf, spaced } from './labels.js';

const has = x => x !== '' && x !== undefined && x !== null;
const MONEY = ['earn', 'cut', 'sum', 'either'];
const isMoney = x => MONEY.includes(labelOf(x)?.kind);

// ---- 달과 때를 부르는 이름
// 이번 달 것이 아닌 묶음: '전월(11월)', '작년 12월', '연간누계', '전월 대비 증감'
export const PAST = /^(?:전월|전달|지난달|직전월|전년|작년|지난해|전년도)(?:동월)?(?:\d{1,2}월)?(?:분|급여|지급|내역|(?:지급|급여)내역)?$|누계|누적|증감|[월년달도]대비|^차[이액]$/;
const ADDED = /누계|누적|증감|[월년달도]대비|^차[이액]$/; // 그 가운데 더하거나 견준 것
export const NOW = /^(?:당월|금월|이번달|이달)(?:분|급여|지급|내역|(?:지급|급여)내역)?$/;
// '12월', "'26.12월", '2026년 12월분 급여', '12월 지급내역', '12월 귀속분' 은 12. '12월 1주' 나 '12월 연장수당' 은 달의 이름이 아니다
const SAID = '(?:급여|임금|보수|월급|강사료|지급|공제|귀속|근무|근로)';
const MONTH = new RegExp(`^(?:((?:20)?\\d\\d)[년.-])?(\\d{1,2})월(?:분|말)?${SAID}*(?:내역|내용|명세|정산|실적)?분?(?:계|합계|소계)?$`);
export function monthly(x) {
  const month = Number(bare(x).match(MONTH)?.[2] ?? 0);
  return month < 13 ? month : 0;
}
// 해까지 적혀 있으면 '2026-12', 아니면 '12'
export function stampOf(x) {
  const [, year = '', month] = bare(x).match(MONTH) ?? [];
  return monthly(x) ? `${year && `${year.padStart(4, '20')}-`}${Number(month)}` : '';
}
export const isPeriod = x => typeof x === 'string' && (monthly(x) > 0 || PAST.test(bare(x)) || NOW.test(bare(x)));
// 달마다 적은 것을 더하거나 고르게 나눈 묶음: '합계', '4분기 계', '석 달 평균'
const WHOLE = /(?:합계|총계|소계|평균|합산|총합)$|^(?:계|합|총액|전체)$|(?:기|년|간|달|월)계$|분기$|반기$|^(?:연간|년간)$/;

// ---- 달을 적은 줄 찾기
// 한 줄에서 때의 이름마다 차지하는 칸들: [{ at, from, to }]. read 가 값을 주지 않는 다른 글이 나오면 거기서 끝난다
function spansOf(cells, read, width) {
  const out = [];
  let open;
  cells.forEach((x, c) => {
    const at = has(x) ? read(x) : undefined;
    if (!has(x) || (open && open.at === at)) { // 빈칸이거나, 칸마다 같은 이름을 적은 것
      return;
    }
    if (open) {
      open.to = c - 1;
    }
    open = at ? { at, from: c, to: width - 1 } : undefined;
    open && out.push(open);
  });
  return out;
}
// 때마다 같은 돈 칸이 되풀이되는지: '10월(급여 | 실지급액) | 11월(급여 | 실지급액)'
function isAgain(titles, spans) {
  const sets = Array.from(new Set(spans.map(x => x.at)), at => new Set(spans.filter(x => x.at === at).flatMap(({ from, to }) => titles.slice(from, to + 1).filter(has).map(flat))));
  return sets.length > 1 && Array.from(sets[0]).some(x => isMoney(x) && sets.every(some => some.has(x)));
}
const widthOf = lines => lines.reduce((n, cells) => Math.max(n, cells.length), 0);
// 제목 줄(head) 위의 줄(k)이 '10월 지급내역 | 11월 지급내역' 처럼 달마다 묶은 줄인지
export function isMonths(rows, k, head) {
  const cells = rows[k] ?? [];
  return cells.filter(isPeriod).length > 1 && isAgain(rows[head], spansOf(cells, x => isPeriod(x) && (stampOf(x) || bare(x)), widthOf([cells, rows[head]])));
}

// '기본급 | 수당' 아래에 '10월 | 11월 | 합계 | 10월 | 11월 | 합계' 처럼 달만 적은 줄(k). '성명' 처럼 윗줄과 같은 글은 한 번 더 적은 것이다
export function isMonthLine(rows, k) {
  const words = (rows[k] ?? []).filter((x, c) => has(x) && flat(x) !== flat(rows[k - 1]?.[c] ?? ''));
  return words.filter(x => typeof x === 'string' && monthly(x)).length > 1 && words.every(x => isPeriod(x) || (typeof x === 'string' && WHOLE.test(bare(x))));
}

// 달을 날짜나 숫자로 적은 칸: '2026-12-01', '2026-12', '2026.12', 202612, 2026.12, 12 → { y, m }
const isMoneyLike = x => typeof x === 'number' && !(x > 0 && x < 13) && !(x > 2000 && x < 2100) && !(x > 200000 && x < 210000); // 달로 볼 수 없는 숫자
export function writtenMonth(x) {
  const text = (typeof x === 'number' && !isMoneyLike(x)) || (typeof x === 'string' && x.length < 20 && /^\s*['’‘`]?\d/.test(x)) ? spaced(x).replace(/^['’‘`]/, '') : '';
  const [, y, m] = text.match(/^(20\d\d|2\d) ?[.\-/] ?(\d{1,2})\.?$/) ?? text.match(/^(20\d\d)(0[1-9]|1[0-2])$/) ?? text.match(/^()([1-9]|1[0-2])$/) ?? [];
  if (m) {
    return Number(m) < 13 ? { y: y ? Number(y.padStart(4, '20')) : 0, m: Number(m) } : undefined;
  }
  const day = text ? dayIn(text) : '';
  if (!day) {
    return undefined;
  }
  // 달의 첫날이나 끝날은 달을 적은 것이다. 그 밖의 날은 급여를 준 날이라, 보름 앞이면 지난달 것을 준 것이다
  const [year, month, date] = day.split('-').map(Number);
  return date > 1 && date < 16 ? { y: month > 1 ? year : year - 1, m: month > 1 ? month - 1 : 12 } : { y: year, m: month };
}
// 숫자만 적은 달은 한 달씩 이어지고 주차로 볼 수 없을 때만 달로 본다. 2026.1 은 2026.11 의 옆이면 10월이다
function settled(list) {
  const isTen = (x, i) => x.y > 0 && x.m === 1 && [list[i - 1], list[i + 1]].some(z => z?.y === x.y && z.m === 11);
  const months = list.map((x, i) => (isTen(x, i) ? { ...x, m: 10 } : x));
  const isNext = (x, i) => !i || [1, 11].includes(Math.abs(x.m - months[i - 1].m));
  return months.every(x => x.y > 0) || (months.every(isNext) && months.some(x => x.y > 0 || x.m > 6)) ? months : [];
}
// 표의 윗줄에 날짜나 숫자로 적은 달을 '2026년 12월' 로 고쳐 적는다. 달마다 한 자리씩이고 바로 아래의 제목이 달마다 되풀이되거나, 바로 위의 항목마다 같은 달로 시작할 때만 한다
export function plainMonths(rows) {
  let out = rows;
  rows.forEach((cells, r) => {
    const read = cells.some(isMoneyLike) ? [] : cells.map(writtenMonth);
    if (read.filter(Boolean).length < 2 || cells.some((x, c) => !read[c] && typeof x === 'number')) {
      return;
    }
    const near = [1, 2, 3].map(k => rows[r + k] ?? []);
    const spans = spansOf(cells, x => JSON.stringify(writtenMonth(x)), widthOf([cells, ...near]));
    const months = settled(spans.map(x => read[x.from]));
    const count = list => new Set(list.map(x => JSON.stringify(x))).size;
    const items = (rows[r - 1] ?? []).map((x, c, all) => (isMoney(x) && flat(x) !== flat(all[c - 1] ?? '') ? read[c] : undefined)).filter(Boolean);
    const isOver = count(spans.map(x => x.at)) === spans.length && near.some(x => isAgain(x, spans));
    if (count(months) < 2 || !(isOver || (items.length > 1 && count(items) === 1))) {
      return;
    }
    out = out === rows ? [...rows] : out;
    out[r] = cells.map((x, c) => {
      const { y, m } = read[c] ? months[spans.findIndex(({ from, to }) => c >= from && c <= to)] : {};
      return m ? `${y ? `${y}년 ` : ''}${m}월` : x;
    });
  });
  return out;
}

// ---- 달마다 나누기
// 달이 항목의 아래에 있거나('기본급 | 10월 | 11월'), 항목 앞에 붙어 있는 것('10월 급여 | 11월 급여')을 달 아래에 항목이 있는 꼴로 바꾼다
export function swung(columns) {
  const parts = columns.map(({ text, groups }) => {
    const last = groups[groups.length - 1] ?? '';
    if (last && (isPeriod(text) || WHOLE.test(bare(text))) && [...MONEY, 'work', 'rate'].includes(labelOf(last)?.kind)) {
      return { text: last, groups: [...groups.slice(0, -1), text], isUnder: true };
    }
    const [, month, rest] = spaced(text).match(/^((?:(?:20)?\d\d년 ?)?\d{1,2}월)분? ?(.+)$/) ?? [];
    return month && !groups.some(isPeriod) && isMoney(rest) ? { text: rest, groups: [...groups, month] } : undefined;
  });
  const dated = parts.filter(x => x?.groups.some(monthly)).map(x => ({ ...x, text: flat(x.text), month: x.groups.map(stampOf).find(Boolean) }));
  const isTwice = dated.some((x, i) => dated.some((y, k) => k > i && y.text === x.text && y.month !== x.month));
  // '급여' 하나의 아래에 1월, 2월, 3월… 을 적은 것은 한 해 모음이다
  return isTwice && (new Set(dated.map(x => x.text)).size > 1 || !dated.some(x => x.isUnder)) ? columns.map((x, i) => (parts[i] ? { ...x, text: parts[i].text, groups: parts[i].groups } : x)) : columns;
}
// 칸이 1월, 2월, 3월… 뿐인 한 해 모음. 어느 달의 급여대장도 아니다
export function isYearly(columns) {
  const months = columns.filter(x => !x.kind && monthly(x.text)).length;
  return months > 2 || (months > 1 && !columns.some(x => ['earn', 'cut', 'either'].includes(x.kind) || (x.kind === 'sum' && ['cut', 'net'].includes(x.key))));
}

const [PASSED, THIS] = ['passed', 'this'];
const isItem = x => ['earn', 'cut', 'either', undefined].includes(x.kind);
const isBase = x => x.kind === 'earn' && x.key === 'base';
const isSum = key => x => x.kind === 'sum' && x.key === key;
const isNet = isSum('net');
const isIn = kind => ({ groups }) => groups.some(x => kind.test(bare(x)));
// 칸이 어느 때의 것인지: 달('12' 나 '2026-12'), 이번 달(THIS), 지난 것(PASSED), 때를 적지 않은 것('')
const whenOf = x => (isIn(PAST)(x) ? PASSED : x.groups.map(stampOf).find(Boolean) ?? (isIn(NOW)(x) ? THIS : ''));
const isDated = x => /\d/.test(x);
// 나란한 달마다 { when 달, year 해, span: [가장 앞의 달, 가장 뒤의 달] }. 해를 적지 않은 달은 옆의 달로 안다: '11월 | 12월 | 1월' 의 1월은 다음 해다
export function datesOf(months) {
  const list = months.map(x => ({ y: x.length > 2 ? Number(x.slice(0, 4)) : 0, m: Number(x.slice(x.length > 2 ? 5 : 0)) }));
  let turn = 0;
  const turns = list.map(({ m }, i) => {
    const step = i ? m - list[i - 1].m : 0;
    turn += step < -6 ? 1 : step > 6 ? -1 : 0;
    return turn;
  });
  const order = list.map(({ m }, i) => turns[i] * 12 + m).sort((a, b) => a - b);
  const told = list.findIndex(x => x.y);
  return list.map(({ y, m }, i) => ({ when: m, span: [order[0], order[order.length - 1]].map(x => (x + 23) % 12 + 1), ...(told < 0 ? {} : { year: y || list[told].y + turns[i] - turns[told] }) }));
}

// 때를 적은 묶음이 여럿인 표를 어떻게 볼지. when: 칸마다의 때
// '12월(기본급, 식대) | 11월(연장수당, 야간수당) | 공제 | 실지급액' 은 두 달치가 아니라 수당을 한 달 늦게 주는 대장이다. 실지급액이 하나뿐이면 무엇을 더해야 그 금액이 되는지로 가른다
// once: 모두 한 달 명세서, time: 때를 적지 않은 칸은 이때의 것, sums: 때를 적지 않은 합계는 모든 때를 더한 것. 아무것도 없으면 때마다 한 벌
function judge({ columns, people }, when) {
  const at = columns.map((_, i) => i);
  const times = Array.from(new Set(when.filter(Boolean)));
  const own = (time, test) => at.some(i => when[i] === time && test(columns[i]));
  if (times.filter(x => own(x, isNet)).length > 1 || !times.every(x => own(x, isItem))) {
    return {};
  }
  const isTwice = test => at.some(i => when[i] && at.some(k => when[k] !== when[i] && (when[k] || when[i] === PASSED) && test(columns[i], columns[k])));
  const isRound = isTwice((a, b) => isItem(a) && isItem(b) && (flat(a.text) === flat(b.text) || (isBase(a) && isBase(b))));
  const isApart = isTwice((a, b) => isBase(a) && isBase(b)) && !own('', x => (x.kind === 'cut' || isSum('cut')(x)) && !isIn(WHOLE)(x)); // 달마다 기본급이 있고 함께 뗀 돈이 없다
  const goal = [i => !when[i] && isNet(columns[i]), i => isNet(columns[i]), i => !when[i] && ['earn', 'any', 'paid'].some(key => isSum(key)(columns[i]))].map(test => at.find(test)).find(i => i !== undefined);
  const paid = ({ cells }, i) => (Math.abs(won(cells[i]) || 0) > 744 ? won(cells[i]) : 0); // 일한 시간은 돈이 아니다
  const fits = (some) => {
    const [plus, minus, taken] = [x => isItem(x) && x.kind !== 'cut', x => x.kind === 'cut', isSum('cut')].map(test => at.filter(i => some(when[i]) && test(columns[i])));
    const add = (x, list) => list.reduce((sum, i) => sum + paid(x, i), 0);
    return people.filter((x) => {
      const [left, off] = [add(x, plus) - paid(x, goal), Math.abs(add(x, minus.length ? minus : taken))];
      return paid(x, goal) && (Math.abs(left - off) <= 3 || (!isNet(columns[goal]) && Math.abs(left) <= 3)); // '지급액' 은 떼기 앞의 금액이기도 하다
    }).length;
  };
  const [whole, ...alone] = goal === undefined ? [0, 0] : [() => true, x => !x, ...times.map(time => x => !x || x === time)].map(fits);
  const most = Math.max(...alone);
  if (most && (most > whole || (most === whole && isRound))) {
    return { time: ['', ...times][alone.indexOf(most)] };
  }
  return whole > most ? { [isApart ? 'sums' : 'once']: true } : { once: !isRound || own('', isBase) };
}

// 석 달을 옆으로 이어 적은 대장은 달마다 나누고, '전월' 이나 '누계', 달마다의 것을 더한 '합계' 아래의 칸은 버린다
export function byMonth(given) {
  const { columns } = given;
  const at = columns.map((_, i) => i);
  const times = columns.map(whenOf);
  const isPaid = x => at.some(i => times[i] === x && (isItem(columns[i]) || columns[i].kind === 'sum'));
  const when = times.map(x => (!isDated(x) ? x : !isPaid(x) ? '' : times.includes(THIS) ? PASSED : x)); // '11월(연장시간)' 처럼 돈이 없는 달은 한 벌이 되지 않고, '당월' 옆의 '11월' 은 지난달 것이다
  const months = Array.from(new Set(when.filter(isDated)));
  const dates = datesOf(months);
  // main: 제목에 달이 없을 때 쓸 달. 기본급이 있는 달이고, 여럿이면 가장 나중의 것이다
  const [main] = dates.filter((_, k) => at.some(i => when[i] === months[k] && isBase(columns[i]))).sort((a, b) => (a.span[1] - a.when + 12) % 12 - (b.span[1] - b.when + 12) % 12);
  if (!when.includes(PASSED) && months.length < 2) {
    return [main ? { ...given, main } : given];
  }
  const pick = (some, more, named = columns) => {
    const own = list => list.map(x => ({ ...x, cells: some.map(i => x.cells[i]) }));
    return { ...given, columns: some.map(i => named[i]), people: own(given.people), totals: own(given.totals), loose: own(given.loose), ...more };
  };
  const isRepeated = i => at.some(k => (isDated(when[k]) || when[k] === THIS) && flat(columns[k].text) === flat(columns[i].text));
  const kept = at.filter(i => !isIn(ADDED)(columns[i]) && (when[i] || !isIn(WHOLE)(columns[i]) || !isRepeated(i)));
  const { once, time, sums } = judge(pick(kept), kept.map(i => when[i]));
  if (once) {
    return [pick(kept, main ? { main } : {})];
  }
  const holds = (x, test) => kept.some(i => when[i] === x && test(columns[i]));
  const list = time !== undefined ? months.filter(x => x === time) : months.some(x => holds(x, isNet)) ? months.filter(x => holds(x, isNet)) : months; // 실지급액이 있는 달과 없는 달이 섞여 있으면 없는 달은 견주려고 적은 것이다
  const isFull = list.length > 1 && list.every(x => holds(x, y => y.kind === 'sum'));
  const isWhole = i => time === undefined && !when[i] && ((columns[i].kind === 'sum' && (sums || isFull)) || (months.length > 1 && MONEY.includes(columns[i].kind) && isRepeated(i)));
  const plain = columns.map(x => ({ ...x, groups: x.groups.filter(y => !isPeriod(y)) }));
  const only = (month, more) => pick(kept.filter(i => (!when[i] || when[i] === month || (when[i] === THIS && time !== '')) && !isWhole(i)), more, plain);
  return list.length ? list.map(x => only(x, dates[months.indexOf(x)])) : [only()];
}
