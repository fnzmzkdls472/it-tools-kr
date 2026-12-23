// 연차 유급휴가. 화면은 모른다. 날짜는 '2027-05-18' 처럼 글자로, 연차는 시간으로 세고 마지막에 그 사람의 하루로 나눈다
// 근로기준법 제60조(생기는 날과 없어지는 때)·제61조(사용 촉진)·제18조 ③(주 15시간), 시행령 제6조(통상임금)·별표 2 제4호 나목(짧게 일하는 사람), 민법 제160조(달을 세는 법)
// 연차를 '주머니'로 센다. 주머니마다 생긴 날과 끝나는 날이 있다. 무료 엑셀 연차 관리대장(v3/leave.py)과 같은 규칙이다
import { date, moveDay, parts } from '../phone/core/day.js';

export const FULL = { day: 8, week: 40 }; // 보통 직원의 하루와 한 주
export const LIMIT = 1e9; // 월급이 10억 원부터는 계산하지 않는다
const FIRST = 11; // 첫해에 달마다 생기는 것은 모두 11일이다

const pass = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
const tail = (y, m) => parts(date(y, m + 1, 0))[2];
const round = x => Math.round(x * 1000) / 1000;

// 그날에 들어와 n달을 꽉 채운 다음 날. 그달에 같은 날이 없으면 다음 달 1일이다. 1월 31일에 들어오면 첫 달은 3월 1일에 찬다
export function after(day, n) {
  const [y, m, d] = parts(day);
  return d <= tail(y, m + n) ? date(y, m + n, d) : date(y, m + n + 1, 1);
}

// n달 앞의 같은 날. 그달에 없으면 그달의 마지막 날이다
export function before(day, n) {
  const [y, m, d] = parts(day);
  return date(y, m - n, Math.min(d, tail(y, m - n)));
}

// n년을 다닌 사람의 연차. 3년째부터 두 해마다 하루씩 늘어 25일까지
export const yearly = n => Math.min(25, 15 + Math.floor((n - 1) / 2));

// 한 주에 일하는 시간으로 본 월급의 시간. 주 40시간은 209시간이고, 짧게 일하면 주휴 시간까지 더해 한 달 평균을 낸다
export const monthHours = week => week >= FULL.week ? 209 : Math.round(week * 1.2 * 365 / 84 * 10) / 10;

// who = { hire: 입사일, fiscal: 1월 1일에 맞추는 회사인지, hours: { day, week } }
// n일(top/bottom 만큼)이 몇 시간인지. 짧게 일하면 한 주 시간만큼 줄이고, 한 시간이 안 되는 것은 올린다
function give({ hours = FULL }, n, top = 1, bottom = 1) {
  if (hours.week >= FULL.week) {
    return Math.ceil(n * top * 2 / bottom) / 2 * FULL.day; // 나누어떨어지지 않으면 반날 자리로 올린다
  }
  return Math.ceil(n * top * Math.round(hours.week * 100) / (500 * bottom));
}

// 그날까지 생긴 주머니를 앞에서부터. { yearly: 해마다 생기는 것인지, from, to: 쓸 수 있는 마지막 날, some: [[생긴 날, 시간]], n: 몇 년째, part: 첫 1월 1일에 다닌 날만큼 준 것 }
export function pools(who, until) {
  const { hire } = who;
  const list = [{ yearly: false, from: hire, to: moveDay(after(hire, 12), -1), some: Array.from({ length: FIRST }, (_, i) => [after(hire, i + 1), give(who, 1)]) }];
  if (!who.fiscal) {
    for (let n = 1; after(hire, 12 * n) <= until; n++) {
      const from = after(hire, 12 * n);
      list.push({ yearly: true, n, from, to: moveDay(after(hire, 12 * n + 12), -1), some: [[from, give(who, yearly(n))]] });
    }
    return list;
  }
  const [first] = parts(hire);
  for (let y = first + 1; date(y, 1, 1) <= until; y++) {
    const from = date(y, 1, 1);
    let n = 0;
    while (after(hire, 12 * n + 12) <= from) {
      n++;
    }
    const all = pass(date(y - 1, 1, 1), from);
    const part = n ? undefined : { days: pass(hire, from), all };
    list.push({ yearly: true, n, part, from, to: date(y, 12, 31), some: [[from, part ? give(who, 15, part.days, all) : give(who, yearly(n))]] });
  }
  return list;
}

const born = (pool, day) => pool.some.reduce((sum, [at, hours]) => sum + (at <= day ? hours : 0), 0);

// 그날에 쓸 수 있는 연차. used 는 since 부터 쓴 날 수다. 아직 들어오지 않았으면 undefined
export function leave(who, day, used = 0) {
  const { hire, hours = FULL } = who;
  if (hire > day) {
    return undefined;
  }
  const turn = after(hire, 12);
  const list = pools(who, day);
  const live = list.filter(x => x.from <= day && day <= x.to);
  const now = live[live.length - 1];
  const got = live.reduce((sum, x) => sum + born(x, day), 0);
  const next = pools(who, date(parts(day)[0] + 1, 12, 31)).flatMap(x => x.some).filter(([at]) => at > day).sort(([a], [b]) => (a < b ? -1 : 1));
  const days = x => round(x / hours.day);
  return {
    first: day < turn, // 들어온 지 1년이 안 됐는지
    both: live.length > 1, // 달마다 생긴 것과 1월 1일에 생긴 것이 함께 있는지
    late: Boolean(now.part) && live.length < 2, // 1년이 차서 달마다 생긴 것은 끝나고, 첫 1월 1일에 받은 것만 남았는지
    turn,
    live,
    since: now.part && live.length < 2 ? turn : live[0].from,
    to: now.to,
    got: days(got),
    left: round(days(got) - used),
    next: { day: next[0][0], days: days(next.filter(([at]) => at === next[0][0]).reduce((sum, [, x]) => sum + x, 0)) },
  };
}

// 들어온 날부터 그날까지 준 연차를 모두 더한 날 수
export function total(who, day) {
  return round(pools(who, day).reduce((sum, x) => sum + born(x, day), 0) / (who.hours ?? FULL).day);
}

// 사용 촉진을 할 때. 주머니마다 [1차를 주는 첫날, 마지막 날, 2차를 주는 마지막 날] 이다. 첫해의 것은 먼저 생긴 9일과 나중에 생긴 2일을 따로 한다
export function push(who, pool) {
  const end = moveDay(pool.to, 1);
  const round1 = (start, length, last) => ({ from: start, to: moveDay(start, length), until: last });
  if (!pool.yearly) {
    const [three, one] = [before(end, 3), before(end, 1)];
    return [round1(three, 9, moveDay(one, -1)), round1(one, 4, moveDay(end, -11))];
  }
  return [round1(before(end, 6), 9, moveDay(before(end, 2), -1))];
}

// 남은 연차를 돈으로 주면. month 는 한 달 통상임금, hour 는 시급이고 둘 가운데 하나를 준다
export function pay({ month = 0, hour = 0, hours = FULL }, days) {
  const base = monthHours(hours.week);
  const sum = month ? month * hours.day * days / base : hour * hours.day * days;
  return { base, one: Math.round(month ? month * hours.day / base : hour * hours.day), sum: Math.round(round(sum)) };
}
