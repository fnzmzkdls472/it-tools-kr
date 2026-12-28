// 날짜 칸에 여러 날을 적은 줄: '12/2(수)~12/4(금)  연차'. 쉬는 말이면 그날마다 적고, 시각이면 어느 날의 것인지 몰라 읽지 못한 것으로 둔다
import { dateIn, numberOf, textOf } from './date.js';
import { dayOf } from './row.js';

const MOST = 62;
// 그 줄이 말하는 둘째 날부터 끝 날까지. 하루뿐이면 빈 묶음
export function daysAfter(day, v) {
  const rest = typeof v === 'string' && /[~\-〜∼～]/.test(v) ? dateIn(v, true)?.rest ?? '' : '';
  const end = /^[~-]/.test(rest) ? dateIn(rest.slice(1).trim(), true) : null;
  if (!end || !day?.m) {
    return [];
  }
  const y = day.y || 2026;
  const a = numberOf(y, day.m, day.d);
  const b = numberOf(end.y || (y + Number(Boolean(end.m) && end.m < day.m)), end.m || day.m, end.d);
  return b > a && b - a < MOST
    ? Array.from({ length: b - a }, (_, i) => textOf(a + i + 1).split('-').map(Number)).map(([year, m, d]) => ({ y: day.y && year, m, d, w: '' }))
    : [];
}
const isClocked = x => x.sides.length > 0 || x.spans.length > 0 || x.bare.length > 0;
// 그 줄에서 나온 쪽지들을 나머지 날에도 놓는다
export function spreadOver(t, from, rest, { v, c }) {
  for (const slip of t.slips.slice(from)) {
    const [side] = slip.sides;
    const isNight = rest.length === 1 && slip.sides.length === 2 && slip.sides[1].at.t < side.at.t; // '12/1~12/2  22:00  07:00' 은 하룻밤이다
    if (isClocked(slip) && !isNight) {
      Object.assign(slip, { sides: [], spans: [], bare: [], bad: [...slip.bad, { c, v }] });
    }
    else if (!isClocked(slip) && slip.words.length) {
      rest.forEach(x => t.slips.push({ ...slip, day: Object.assign(t.keep(dayOf(x), slip.who), { used: true }) }));
    }
  }
}
