// 시트 하나를 네모난 표로. 합친 칸을 채우고, 어느 줄이 머리인지(이름표, 옆으로 늘어선 날짜와 요일) 찾는다
import { axisOf, isWeekRow, termsOf, weeksOf } from './axis.js';
import { dateIn, loneDay, weekOnly } from './date.js';
import { glance, isBlank } from './glance.js';
import { isRank, nameLike } from './names.js';
import { bandOf, labelOf, unitIn, wordOf } from './words.js';

const KEY = 4096;
const isOdd = v => (typeof v === 'number' ? !Number.isFinite(v) : typeof v !== 'string' && v !== null && v !== undefined);
export function gridOf(sheet) {
  const rows = (Array.isArray(sheet.rows) ? sheet.rows : []).map(x => (Array.isArray(x) ? x.some(isOdd) ? x.map(v => (isOdd(v) ? typeof v === 'boolean' ? String(v) : '' : v)) : x : [x]));
  const [ghost, own] = [new Set(), new Set()];
  for (const [top, left, bottom, right] of sheet.merges ?? []) {
    const value = rows[top]?.[left];
    if (value === undefined || value === null || value === '' || ghost.size > 300000) {
      continue;
    }
    for (let r = top; r <= Math.min(bottom, rows.length - 1); r += 1) {
      if (!own.has(r)) {
        rows[r] = [...rows[r]];
        own.add(r);
      }
      for (let c = left; c <= Math.min(right, 999); c += 1) {
        if (r !== top || c !== left) {
          rows[r][c] = value;
          ghost.add(r * KEY + c);
        }
      }
    }
  }
  return { name: sheet.name ?? '', rows, ghosts: ghost, hidden: new Set(sheet.hidden ?? []), tucked: new Set(sheet.tucked ?? []), tall: rows.length };
}
// 합친 칸에서 채워 넣은 것인가(원래 적힌 자리가 아닌가)
export const isGhost = (grid, r, c) => grid.ghosts.size > 0 && grid.ghosts.has(r * KEY + c);
// 옆으로 합친 칸이 시작하는 자리
export function originOf(grid, r, c) {
  let left = c;
  while (left > 0 && isGhost(grid, r, left) && grid.rows[r][left - 1] === grid.rows[r][c]) {
    left -= 1;
  }
  return left;
}
// 그 줄에 저마다 적힌 칸들. 합쳐서 채운 것은 빼고
export function ownCells(grid, r) {
  const list = [];
  (grid.rows[r] ?? []).forEach((v, c) => glance(v) > 0 && !isGhost(grid, r, c) && list.push(c));
  return list;
}
// 하루만 적힌 줄의 날: '12월 1일 화요일', '일자 | 2026-12-01 | 요일 | 화'
export function bannerOf(cells) {
  const isSerial = v => typeof v === 'number' && v >= 36526 && Number.isInteger(v);
  const days = cells.length < 5 ? cells.filter(v => (isSerial(v) || (typeof v === 'string' && glance(v) !== 3 && !weekOnly(v) && !labelOf(v)))) : [];
  const day = days.length === 1 ? loneDay(days[0]) : null;
  return day && cells.every(v => v === days[0] || weekOnly(v) || ['date', 'dom', 'week'].includes(labelOf(v)?.role)) ? day : null;
}

const TIMED = new Set(['in', 'out', 'range', 'time', 'at', 'start', 'stop']);
const CORE = new Set(['name', 'id', 'date', 'dom', 'week', 'in', 'out', 'start', 'stop', 'range', 'at', 'time', 'dateout']);
const GOOD = new Set([...CORE, 'mode', 'dept', 'break', 'told', 'shift', 'restin', 'restout', 'away', 'back', 'next', 'no', 'mon', 'year', 'gone', 'rank']);
// 머리인 줄마다 { r, hits: [{ c, 이름표 }], axis: [{ c, day }], weeks: [{ c, w }], names: 이름처럼 생긴 칸의 수 }
export function headsOf(grid) {
  if (!grid.heads) {
    let names = []; // 앞 머리의 이름 칸들
    grid.heads = grid.rows.map((row, r) => {
      const head = headIn(grid, row, r);
      if (!head || (head.hits.length && names.some(c => nameLike(row[c])) && head.hits.every(x => wordOf(row[x.c]) || isRank(row[x.c])))) { // '이름' 아래의 '김보기 | 사원 | 야간 | 연차' 는 머리가 아니라 기록이다
        return null;
      }
      names = head.hits.length ? head.hits.filter(x => x.role === 'name').map(x => x.c) : names;
      return head;
    }).filter(Boolean);
  }
  return grid.heads;
}
const YEARLY = /^\s*(?:20\d\d\s*[년./-]\s*)?\d{1,2}\s*월?\s*$/;
const DAYLIKE = /^[\s([]*[\d０-９월화수목금토일月火水木金土日\u110B\u1112\u1109\u1106\u1100\u1110mtwfsjadon]/i; // 날짜나 요일일 수 있는 첫 글자(풀어 쓴 자모까지)
const DATED = /^\s*(?:[([]?\s*[월화수목금토일](?:요일)?\s*[)\]]?\s*)?'?\d{1,4}\s?[.\-/월일년]/;
const lookAt = v => (glance(v) === 5 && /\s0?0:00(?::00)?$/.test(v) ? 4 : glance(v)); // '2026-11-14 00:00:00' 은 날짜다
const isDated = (v, kind) => kind === 2 || kind === 4 || (kind === 1 && DATED.test(v) && !labelOf(v) && dateIn(v, true)?.rest === ''); // 숫자나 날짜가 적힌 칸. '3.3%' 나 '1.5배' 는 아니다
// 시각이 둘 넘게 든 줄은 머리가 아니라 기록이다
function isTimed(row) {
  let n = 0;
  for (let c = 0; c < row.length && n < 2; c += 1) {
    const kind = lookAt(row[c]);
    n += Number(kind === 3 || kind === 5);
  }
  return n > 1;
}
function isBand(v) {
  const { group, nth } = bandOf(v);
  return Boolean(group || nth);
}
const isRestOff = (row, c) => /^\s*off\s*$/i.test(row[c]) && !row.some(v => typeof v === 'string' && /^\s*on\s*$/i.test(v)); // 'OFF' 는 'ON' 곁에서만 퇴근이다
function headIn(grid, row, r) {
  if (row.length < 2 || isTimed(row)) {
    return null;
  }
  let [clocks, filled, names, cores, goods, digits, streak, days] = [0, 0, 0, 0, 0, 0, 0, 0]; // days 는 날짜나 요일 같은 칸이 잇따른 길이
  const [hits, seen, spots, others] = [[], new Set(), [], []];
  let last = '';
  for (let c = 0; c < row.length; c += 1) {
    const kind = lookAt(row[c]);
    if (!kind) {
      continue;
    }
    clocks += Number(kind === 3 || kind === 5);
    const isCopy = isGhost(grid, r, c);
    filled += Number(!isCopy);
    digits += Number(isDated(row[c], kind));
    if (kind === 1) {
      const label = isRestOff(row, c) || (isRank(row[c]) && nameLike(last)) ? null : labelOf(row[c]); // '김보기 | 매니저' 의 매니저는 이름표가 아니다
      last = row[c];
      if (label) {
        hits.push({ c, ...label });
        if (!seen.has(label.role)) {
          seen.add(label.role);
          cores += Number(CORE.has(label.role) && label.text !== '일'); // 일요일일 수 있다
          goods += Number(GOOD.has(label.role));
        }
      }
      else if (!isCopy) {
        others.push(c);
      }
    }
    if (kind === 2 || kind === 4 || (kind === 1 && (row[c].length < 12 || (row[c].length < 20 && DAYLIKE.test(row[c]))))) {
      spots.push(c);
      streak = kind !== 1 || DAYLIKE.test(row[c]) ? streak + 1 : 0;
      days = Math.max(days, streak);
    }
  }
  if (clocks && cores < 3) { // 시각이 적힌 줄은 거의 모두 기록이다
    return null;
  }
  const mine = clocks || digits ? [] : [...others, ...hits.map(x => x.c).filter(c => !isGhost(grid, r, c))].map(c => row[c]);
  if (new Set(mine.filter(isBand)).size > 1 && mine.every(v => isBand(v) || unitIn(v))) { // '출근 | | 퇴근 |' 바로 아래의 '예정 | 실제 | 예정 | 실제'
    return { r, hits, axis: [], weeks: [], names: 0, isUnder: true };
  }
  const below = grid.rows[r + 1];
  const isListed = days > 0 && hits.some(x => ['date', 'at'].includes(x.role) && dateIn(below?.[x.c] ?? '', true)?.m); // '날짜 | 이름 | 1 | 2 | 3 | 4' 의 수는 날이 아니라 찍힌 차례다
  if (isListed && row.filter(v => glance(v) === 2).every((v, i) => Number(v) === i + 1)) {
    [filled, digits] = [filled - digits, 0];
  }
  const isLone = days === 1 && !hits.length && [grid.rows[r - 1], below, row].some(x => isWeekRow(x)); // 달의 첫 주나 마지막 주에 하루만 든 주간표
  const run = !isListed && (days > 1 || (days && hits.length) || isLone) ? axisOf(row, spots, hits, { above: grid.rows[r - 1], lower: grid.rows.slice(r + 1, r + 5), terms: termsOf(grid) }) : [];
  const others2 = digits - run.filter(x => isDated(row[x.c], lookAt(row[x.c]))).length;
  const axis = others2 > Math.max(2, run.length * 0.2) ? [] : run; // 다른 숫자가 많은 줄은 날짜가 늘어선 머리가 아니다
  const weeks = days > 2 ? weeksOf(row, spots) : [];
  if (axis.length || weeks.length) {
    return clocks ? null : { r, hits: hits.filter(x => !weeks.some(y => y.c === x.c)), axis, weeks, names: 0 };
  }
  if (!hits.length || ((clocks || digits) && cores < 3) || clocks + digits > hits.length) { // 머리에는 숫자가 드물다. '21 | 생산1 | 사원 | 결근' 은 기록이다
    const first = row.findIndex(v => glance(v) > 0);
    const isDay = isDated(row[first], lookAt(row[first])) && !glance(below?.[first]) && others.some(c => glance(below?.[c]) === 3); // '12/1(화) | 김보기 | 이하늘' 아래 줄에 시각만 적은 것
    const crew = isDay ? others.filter(c => c !== first) : others;
    const lead = isDay || (filled - others.length === 1 && YEARLY.test(row[first])); // '2026년 12월 | | 김보기 | 이하늘'
    const isNames = !hits.length && !clocks && crew.length > 1 && (lead || crew.length === filled);
    return isNames && crew.every(c => nameLike(row[c])) ? { r, hits: [], axis, weeks, names: crew.length, bare: crew } : isNames && !lead && others.every(c => unitIn(row[c])) ? { r, hits: [], axis, weeks, names: 0, units: true } : null;
  }
  names = others.filter(c => nameLike(row[c])).length;
  // '성명 | 류시내 | 사번 | A-03' 이나 '번호: | | 101 | 이름: | | 김보기' 는 머리가 아니라 이름표와 값이다
  const after = c => row.find((v, i) => i > c && glance(v) > 0);
  const tagged = hits.filter(x => /[:：]\s*$/.test(row[x.c]));
  const owners = hits.filter(x => x.role === 'name');
  const isOwned = owners.length > 0 && owners.every(x => nameLike(after(x.c))) && (names === 1 || owners.length > 1); // '이름 | 김보기 | | 이름 | 이하늘' 은 나란한 표마다의 주인이다
  if ((tagged.length > 1 && !tagged.every(x => labelOf(row[x.c + 1]) || x.c === row.length - 1)) || (isOwned && !hits.some(x => TIMED.has(x.role)))) {
    return null;
  }
  if (bannerOf(ownCells(grid, r).map(c => row[c]))) {
    return null;
  }
  const follows = hits.filter(x => x.role !== 'sum' && isValue(row, x.c)).length;
  const wide = hits.filter(x => !isGhost(grid, r, x.c)).length;
  const isHead = cores > 1 || (cores && (goods > 1 || seen.size > 2)) || (names > 1 && (seen.has('date') || seen.has('week') || seen.has('dom') || seen.has('mode'))) || (names && cores && seen.has('date') && filled < 4);
  const isRow = names || wide > 2 ? follows * 2 <= Math.max(wide, 3) || names > 1 : follows < 2 && !(follows && filled > wide * 2);
  const isKnown = !others.length && !clocks && !digits && wide > 1 && leads(hits, grid.rows.slice(r + 1, r + 6));
  return isKnown || (isHead && (isRow || stands(hits, below)) && (cores > 1 || wide > 1 || names)) ? { r, hits, axis, weeks, names } : null;
}
// '일 | 근무시간 | 비고' 처럼 아는 말뿐이고 바로 아래 몇 줄에 날짜와 시각이 제자리에 들었으면 머리글이다
const WHEN = new Set(['date', 'dom', 'week']);
const isSpan = v => glance(v) === 3 || (typeof v === 'string' && /^\s*\d{1,4}\s*시?\s*[-~]\s*\d{1,4}/.test(v));
function leads(hits, rows) {
  const end = rows.findIndex(isBlank);
  const near = end < 0 ? rows : rows.slice(0, end);
  const has = (list, test) => list.some(x => near.some(row => test(row[x.c] ?? '')));
  return has(hits.filter(x => WHEN.has(x.role)), v => Boolean(dateIn(v, true) || weekOnly(v))) && has(hits.filter(x => !WHEN.has(x.role)), isSpan);
}
// 바로 아래 칸에 이름표와 맞는 것이 들었는가: '날짜 | 근무자1 | 시간1 | 근무자2 | 시간2' 는 모르는 말이 많아도 머리글이다
function stands(hits, below = []) {
  const fits = ({ c, role }) => (TIMED.has(role) ? [3, 5].includes(glance(below[c])) : ['date', 'dom'].includes(role) ? Boolean(dateIn(below[c] ?? '', true)) : role === 'week' && Boolean(weekOnly(below[c])));
  return new Set(hits.filter(fits).map(x => (TIMED.has(x.role) ? 'time' : 'date'))).size > 1 && hits.filter(fits).length >= hits.length * 0.6;
}
// 차례를 매긴 칸 이름은 값이 아니다: '근무일 | 사원 | 1차 | 2차', '첫번째 | 두번째', '기록1 | 기록2 | 기록3'
const TURN = /^\s*제?\s?\d{1,2}\s?(?:차|회|번째?|회차)\s*$/;
function isValue(row, c) {
  const text = row[c + 1];
  const isRun = typeof text === 'string' && /\D1$/.test(text) && [2, 3].every(n => row[c + 1 + n - 1] === text.replace(/1$/, n));
  return glance(text) > 0 && !isRun && !labelOf(text) && !TURN.test(text) && !bandOf(text).nth;
}
