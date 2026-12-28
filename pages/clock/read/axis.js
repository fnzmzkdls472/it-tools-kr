// 옆으로 늘어선 날짜와 요일 찾기
import { axisDay, hintIn, numberOf, weekOnly } from './date.js';
import { glance } from './glance.js';
import { labelOf } from './words.js';

export const isWeekRow = row => Boolean(row) && row.filter(v => weekOnly(v)).length > 3; // 요일이 늘어선 줄
export const SPAN = /^\s*\d{1,2}:?(?:\d\d)?\s*[~-]\s*\d{1,2}:?(?:\d\d)?\s*$/; // '0859 - 1759', '9-18'
// 표 위에 적힌 기간들
export function termsOf(grid) {
  grid.terms ??= grid.rows.slice(0, 12).flatMap(row => row.filter(v => typeof v === 'string' && v.length < 80 && /\d\D*[~-]\D*\d/.test(v)).map(hintIn).filter(x => x.until));
  return grid.terms;
}
const COUNTED = new Set(['told', 'time', 'sum', 'break', 'gone', 'pay']);
const ASIDE = new Set(['private', 'skip', 'date', 'mon', 'pay', 'sum']); // '생년월일 | 1990-01-01', '작성일 | 2026-12-31' 은 이름표와 값이다
const isPacked = v => /^\s*\d{3,4}\s*$/.test(v);
// 날짜가 하루씩 늘어나며 옆으로 늘어선 자리. 숫자만 있으면 다섯, '1일' 이나 '12/1' 이면 셋부터. 표 위에 적힌 기간과 처음과 끝이 같거나 위아래가 요일이면 둘부터
export function axisOf(row, spots, hits, { above, lower, terms }) {
  const [below] = lower;
  let [best, run, solid] = [[], [], 0];
  const keys = hits.filter(x => ['name', 'id', 'date', 'dom'].includes(x.role) && x.text !== '일'); // '일' 은 일요일일 수 있다
  const close = () => {
    const days = run.filter((x, i) => !i || x.day.d !== run[i - 1].day.d);
    const lead = keys.some(x => (['date', 'dom'].includes(x.role) || (['name', 'id'].includes(x.role) && (run[0]?.day.d === 1 || run[0]?.day.m || run[0]?.day.w))) && x.c < run[0]?.c);
    const isNamed = hits.some(x => ['name', 'id'].includes(x.role) && x.c < run[0]?.c) && !hits.some(x => ['date', 'dom', 'at'].includes(x.role));
    const isTimed = under => run.some(x => glance(under[x.c]) === 3 || weekOnly(under[x.c]) || SPAN.test(under[x.c])) || under.some((v, c) => c < run[0].c && ['in', 'out'].includes(labelOf(v)?.role));
    const isOver = isNamed && lower.some(isTimed); // 몇 줄 안에 시각이나 요일이 있는 것
    const isDaily = days.filter((x, i) => i && (x.day.d - days[i - 1].day.d === 1 || x.day.d === 1)).length >= (days.length - 1) * 0.5; // '9.05 | 9.07 | 9.10' 은 날짜가 아니라 시각이다
    const isTwo = days.length === 2 && solid > 0 && run.every(x => ['in', 'out'].includes(labelOf(below?.[x.c])?.role)); // 이틀뿐인 표는 아랫줄에 출근과 퇴근이 있을 때만
    const isFew = isOver && (days.length > 1 || (days.length === 1 && run[0].day.m > 0 && !/^\s*\d+\s*$/.test(row[run[0].c]) && !ASIDE.has(labelOf(row[run[0].c - 1])?.role))); // '이름 | 구분 | 4 | 5', '이름 | 12/3(목)'
    const isLed = days.length === 2 && lead && run.every(x => x.day.m || x.day.w); // '이름 | 12/1 | 12/2', '성명 | 2(수) | 3(목)'
    const isTerm = days.length > 1 && spots.every(c => run.some(x => x.c === c) || hits.some(x => x.c === c)) && terms.some(x => x.from.d === days[0].day.d && x.until.d === days[days.length - 1].day.d);
    const isLined = days.length > 1 && lower.some(under => run.some(x => glance(under[x.c]) === 3) && under.some((v, c) => c < run[0].c && labelOf(v)?.role === 'in')); // 아랫줄의 왼쪽에 '출근' 이라 적히고 그 날들 아래에 시각이 있다
    const isBare = days.length === 1 && row.every((v, c) => !glance(v) || run.some(x => x.c === c) || labelOf(v) || weekOnly(v)); // 이름이 적힌 줄의 8 이나 '9-18' 은 날짜가 아니라 그 사람의 것이다
    const isWeekly = (days.length > 1 || isBare) && ([above, below].some(x => (days.length > 1 ? x : isWeekRow(x)) && run.every(({ c }) => weekOnly(x[c]))) || (isWeekRow(row) && run.every(x => x.day.w || /일\s*$/.test(row[x.c])))); // '1⏎일' 은 1일 일요일이다
    const front = hits.filter(x => x.c < run[0]?.c);
    const isCount = front.length > 0 && front.every(x => COUNTED.has(x.role)) && !(days.length > 4 && days.every((x, i) => !i || x.day.d - days[i - 1].day.d === 1 || x.day.d === 1)); // '근무시간 | 9.5 | 9.6 | 9.8' 은 날짜가 아니라 잰 시간이다
    const isLong = isTwo || isLed || isTerm || isFew || isWeekly || isLined || days.length >= (solid || lead ? 3 : 5);
    isLong && isDaily && !isCount && run.length > best.length && (best = run);
    [run, solid] = [[], 0];
  };
  for (const c of spots) {
    const v = row[c];
    const day = typeof v === 'string' && /[가-힣]/.test(v[0]) && !weekOnly(v[0]) ? null : axisDay(v, keys.length > 0);
    const last = run[run.length - 1];
    if (!day || (last && (!comesAfter(last.day, day) || isPacked(v) !== isPacked(row[last.c])))) { // '1.02 | 103' 은 나란한 날짜가 아니다
      close();
    }
    if (day) {
      run.push({ c, day });
      solid += Number(day.m > 0 || Boolean(day.w) || (typeof v === 'string' && /일/.test(v)));
    }
  }
  close();
  return best;
}
// 다음 날인가(주말을 건너뛴 표도 있다). 합친 칸에서 채운 같은 날도 이어진 것으로 본다
function comesAfter(a, b) {
  if (a.m && b.m) {
    const n = numberOf(b.y || 2001, b.m, b.d) - numberOf(a.y || 2001, a.m, a.d);
    return (n >= 0 && n < 5) || (!a.y && a.m === 12 && b.m === 1);
  }
  return ((b.d >= a.d && b.d - a.d < 4) || (a.d > 27 && b.d < 4)) && (a.m > 0 || !b.m || b.d === 1); // '3 | 3.5' 는 날짜가 아니다
}
const WEEK = '일월화수목금토';
export function weeksOf(row, spots) {
  let [best, run] = [[], []];
  const close = () => {
    new Set(run.map(x => x.w)).size > 2 && run.length > best.length && (best = run);
    run = [];
  };
  for (const c of spots) {
    const w = weekOnly(row[c]);
    const last = run[run.length - 1];
    const step = last && w ? (WEEK.indexOf(w) - WEEK.indexOf(last.w) + 7) % 7 : 0;
    if (!w || (last && step > 3)) {
      close();
    }
    w && run.push({ c, w });
  }
  close();
  return best;
}
