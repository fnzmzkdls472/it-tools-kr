// 표가 어디에서 끝나는지: 옆으로 나란한 표를 나누고, 마지막 줄을 찾는다
import { SPAN } from './axis.js';
import { dateIn, hintIn } from './date.js';
import { packed } from './digits.js';
import { glance, isBlank } from './glance.js';
import { isGhost, ownCells } from './grid.js';
import { nameLike } from './names.js';
import { isFoot, isSum } from './total.js';
import { pairsIn } from './pairs.js';
import { labelOf, wordOf } from './words.js';

// 값이 드는 칸의 뜻. 나머지는 누구의 언제인지를 말하는 칸이거나 읽지 않는 칸이다
export const VALUE = new Set(['in', 'out', 'range', 'time', 'at', 'break', 'restin', 'restout', 'away', 'back', 'gone', 'told', 'next', 'prev']);
export const PAIR = new Set(['in', 'out', 'range', 'start', 'stop']);
export const TIMED = new Set(['in', 'out', 'range', 'start', 'stop', 'time', 'at']);
export const ANCHOR = new Set(['no', 'id', 'name', 'date', 'dom', 'week', 'dept']);

// 옆으로 나란한 표들을 나눈다: '날짜 출근 퇴근 | 날짜 출근 퇴근'. 앞에 나온 이름표가 값 칸 뒤에 또 나오고, 값 칸도 되풀이되면 새 표다
export function segmentsOf(cols, isHollow, goesWith) {
  const ends = cols.map((x, i) => (x.isLast ? i : -1)).filter(i => i >= 0); // 이름이 시각 뒤에 오는 것
  if (ends.length) {
    return ends.map((to, k) => [k ? ends[k - 1] + 1 : 0, k === ends.length - 1 ? cols.length - 1 : to]);
  }
  const parts = [];
  let [left, seen, values] = [0, new Set(), new Set()];
  const key = x => `${x.role}|${x.group}`;
  cols.forEach((col, i) => {
    // 시각이 든 표 옆에 빈칸을 두고 놓은 공휴일 표나 직원 명단
    if (['date', 'name', 'id'].includes(col.role) && i > left + 2 && values.size && !values.has('day') && !TIMED.has(cols.slice(left).find(x => x.label)?.role) && !cols.slice(i).some(x => TIMED.has(x.role)) && !cols[i - 1].label && isHollow(cols[i - 1]) && !goesWith(cols.find(x => TIMED.has(x.role)), col)) {
      parts.push([left, i - 1]);
      [left, seen, values] = [i, new Set(), new Set()];
    }
    if (ANCHOR.has(col.role) && col.role !== 'dept' && seen.has(col.role) && values.size) { // '지점 | 파트' 는 둘 다 부서다
      const end = cols.findIndex((x, k) => k > i && x.role === col.role);
      const mine = cols.slice(i, end < 0 ? cols.length : end);
      const isTie = col.role === 'no' && !mine.some(x => x.role !== 'no' && ANCHOR.has(x.role)); // 줄 번호만 가운데에 또 적은 것
      if (!isTie && (values.has('day') || mine.some(x => values.has(key(x))))) {
        parts.push([left, i - 1]);
        [left, seen, values] = [i, new Set(), new Set()];
      }
    }
    ANCHOR.has(col.role) && seen.add(col.role);
    TIMED.has(col.role) && values.add(key(col));
    col.day && values.add('day');
  });
  return [...parts, [left, cols.length - 1]];
}
// '근무코드 | 출근 | 퇴근 | 휴게': 누구의 언제인지를 말하는 칸이 없는 표
export const isCodes = cols => cols.find(x => x.label)?.role === 'shift' && !cols.some(x => x.day || x.week || x.who || ['name', 'id', 'date', 'dom', 'week', 'at'].includes(x.role));
const isClockish = v => glance(v) === 3 || (glance(v) === 2 && Number(v) >= 100 && !Number.isNaN(packed(String(v).trim())));
const isSpan = v => typeof v === 'string' && Boolean(hintIn(v).from);
const isSaid = v => typeof v === 'string' && (/[가-힣A-Za-z)]\s*[:：]\s*\S/.test(v) || hintIn(v).m > 0);
// 표의 마지막 줄. 다음 표의 제목과 빈 줄은 뺀다
export function lastRow(grid, start, next, cols) {
  const under = new Set(cols.filter(x => x.day || x.week).map(x => x.c));
  const isAxis = under.size > 0;
  const attrs = cols.filter(x => ['date', 'dom', 'at', 'name', 'id'].includes(x.role)).map(x => x.c);
  const roles = new Map(cols.map(x => [x.c, x.role]));
  const isLength = v => /^\s*\d+(?:\.\d+)?\s*(?:시간|분|h|m)/i.test(v); // '1시간', '60분'
  const isKey = (c, v) => !labelOf(v) && (roles.get(c) === 'name' ? nameLike(v) : ['date', 'dom', 'at'].includes(roles.get(c)) && (glance(v) > 1 ? Boolean(dateIn(v)) : dateIn(v)?.rest === ''));
  const lead = isCodes(cols) ? cols.find(x => x.label).c : -1;
  if (lead >= 0 && !grid.rows.slice(start, start + 5).some(row => row.slice(0, lead).some(v => glance(v)))) { // 근무코드는 잇따른 줄에만 있다. 그 아래는 다음 표의 제목이다
    const isCode = r => glance(grid.rows[r][lead]) > 0 && ownCells(grid, r).length > 1;
    let r = start;
    while (r < next && isCode(r)) {
      r += 1;
    }
    return r - 1;
  }
  const fits = (c, v) => isKey(c, v) || isSum(v) || ((VALUE.has(roles.get(c)) || PAIR.has(roles.get(c)) || under.has(c)) && ([2, 3, 5].includes(glance(v)) || isLength(v))) || (isAxis && VALUE.has(labelOf(v)?.role));
  // 다음 머리글 위에 빈 줄 없이 붙은 제목: 제자리에 든 이름도 날짜도 시각도 없는데 '성명 | 이하늘' 이나 '현장명: …', 딴 칸의 날짜가 있다
  const isTitle = (r, row, own) => {
    const isNumber = c => glance(row[c]) === 2 && Number(row[c]) > 31 && own.some(x => roles.get(x) !== 'date' && isSpan(row[x])); // '101 | 이하늘 | 홀 | 2026-12-01 ~ 2026-12-31' 의 101 은 날짜가 아니다
    const isTold = (c, i) => ['name', 'id', 'no', 'dept', 'rank'].includes(labelOf(row[own[i - 1]])?.role); // '사번 | 1002 | 성명 | 이하늘' 의 1002 는 10시 2분이 아니다
    return next < grid.tall && next - r < 6 && own.every((c, i) => !fits(c, row[c]) || isNumber(c) || isTold(c, i)) && (pairsIn(row) !== null || own.some(c => isSaid(row[c])));
  };
  const dayed = cols.filter(x => x.day).map(x => x.c);
  const isHeld = (row, own) => own.length > 1 && own[0] < dayed[0] && nameLike(row[own[0]]) && own.some(c => dayed.includes(c) && (isClockish(row[c]) || SPAN.test(row[c]) || wordOf(row[c]))); // '정바다 | | 0846~1735', '정바다 | | 연차' 는 하루만 적은 사람이다
  for (let r = next - 1; r >= start; r -= 1) {
    const row = grid.rows[r];
    if (isBlank(row) || isFoot(row)) {
      continue;
    }
    const own = ownCells(grid, r);
    if (dayed.length && isHeld(row, own)) {
      return r;
    }
    if (isTitle(r, row, own)) {
      continue;
    }
    const data = own.filter(c => glance(row[c]) > 1).length;
    const isWide = own.length === 1 && isGhost(grid, r, own[0] + 1) && row[own[0] + 1] === row[own[0]]; // 옆으로 길게 합친 한 칸은 다음 표의 제목이나 맨 아래의 알림이다
    if (row.some(v => isSum(v)) || (!isWide && (own.length > 2 || own.some(c => roles.get(c) === 'at' && glance(row[c]) === 5) || own.some(c => under.has(c) && isClockish(row[c])) || (isAxis && own.length > Number(next < grid.tall) && labelOf(row[own[0]])) || (own.length > 1 && (data || own.some(c => isKey(c, row[c])))) || (next === grid.tall && (own.length > 1 || attrs.includes(own[0])))))) {
      return r;
    }
  }
  return start - 1;
}
