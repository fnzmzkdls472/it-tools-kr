// 한 사람의 한 달을 달력으로 센다: 날마다 일한 시간, 주마다 주휴수당으로 셀 시간과 없으면 그 까닭. 시간은 모두 분이다. 화면은 모른다
// 한 주는 월요일부터 일요일까지이고, 주휴수당은 일요일이 든 달에 넣는다. 그래야 한 주를 두 번 세거나 빠뜨리지 않는다
// 근거: 근로기준법 제18조 제3항(한 주 15시간), 제55조, 제56조, 시행령 제30조, 별표 1(5명 미만에 적용하는 것), 노동절 제정에 관한 법률, 대법원 2025-08-14 선고 2022다291153(닷새가 안 되면 5로 나눈다)
import { moveDay } from '../phone/core/day.js';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { YEARS } from './numbers.js';

const [DAY, WEEK, LEAST] = [480, 2400, 900]; // 하루 8시간, 한 주 40시간, 주휴수당이 붙는 한 주 15시간
const FULL = 209 * 60; // 한 주 40시간의 한 달. 고용노동부가 최저임금을 한 달 금액으로 알릴 때 쓰는 시간이다
const MONTH = [365, 84]; // 한 달은 평균 365 ÷ 7 ÷ 12 주

const add = list => list.reduce((a, b) => a + b, 0);
const nth = day => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 은 월요일, 6 은 일요일
const isMay = day => day.endsWith('-05-01');

// 하루치로 셀 주휴 시간. 1분 미만은 올린다. split: 한 주 40시간 안에서 엿새 넘게 나오기로 한 분의 시간을 몇으로 나눌지(6 또는 5)
export const restOf = (total, days, split = 6) => Math.ceil(Math.min(total, WEEK) / (days > 5 && total <= WEEK ? split : 5));

// 월급에 들어 있는 한 달 시간. 정한 시간과 주휴 시간이고, 시간 단위로 반올림한다. 한 주 40시간이면 209시간이다
// 5명 이상인 가게에서 하루 8시간이나 한 주 40시간을 넘게 정했으면 넘은 시간은 1.5배로 센다. 요일을 정하지 않았으면 209시간으로 본다
export function fullHours({ hours, five = false }) {
  const total = add(hours);
  let filled = 0;
  hours.forEach(x => (filled = Math.min(WEEK, filled + Math.min(DAY, x))));
  const all = total + (total < LEAST ? 0 : Math.min(WEEK, total) / 5) + (five ? (total - filled) / 2 : 0);
  return total ? Math.max(1, Math.round(all * MONTH[0] / MONTH[1] / 60)) : FULL / 60;
}

// 정한 대로 한 달 일했을 때의 평균 급여. 공단에 신고하는 한 달 급여로 쓴다. 원 미만은 올린다
export function average({ hours, split }, { wage, packed = false }) {
  const total = add(hours);
  const rest = packed || total < LEAST ? 0 : restOf(total, hours.filter(Boolean).length, split);
  return total === WEEK && rest === DAY ? wage * FULL / 60 : Math.ceil((total + rest) * wage * MONTH[0] / MONTH[1] / 60);
}

// 월급인 분이 한 주에 정한 것보다 더 일한 시간. 휴일에 일한 것은 따로 세어서 넣지 않는다. 같은 주에 빠진 시간만큼은 바꾸어 나온 것으로 본다
// over: 하루 8시간이나 한 주 40시간을 넘어(짧게 정했으면 정한 시간을 넘어) 얹어 줄 것, more: 그 밖에 더 일한 것
function beyond(days) {
  const all = pick => add(days.filter(x => !x.free).map(pick));
  const plus = all(x => Math.max(0, x.work - x.agreed));
  const over = Math.min(plus, all(x => x.over));
  const missed = all(x => (x.paid || x.kind === 'paid' ? 0 : Math.max(0, x.agreed - x.work)));
  return { over, more: Math.max(0, plus - over - missed) };
}

// 정한 대로 한 주를 모두 나왔을 때의 급여(떼기 전)와 그 안의 주휴수당. 5명 이상인 가게의 연장수당은 넣지 않는다
export function weekly({ hours, split }, { wage, packed = false }) {
  const total = add(hours);
  const rest = packed || total < LEAST ? 0 : restOf(total, hours.filter(Boolean).length, split);
  return { pay: Math.round((total + rest) * wage / 60), rest: Math.round(rest * wage / 60) };
}

// who: { hours 월요일부터 일요일까지 정한 시간, five 5명 이상인 가게인지, split, first 처음 나온 날, last 마지막으로 나온 날, salary 월급인지 }
// 월급에는 정한 시간의 몫이 이미 들어 있다. 그래서 salary 면 over 와 more 는 정한 것보다 더 일한 시간이다
// marks: { '2027-01-12': { kind } }. kind 는 'work' 정한 것과 다르게 일함(minutes), 'gone' 결근, 'off' 쉬기로 함, 'paid' 돈을 주고 쉼(연차)
// gives: { '2027-01-17': true } 그 일요일의 주휴수당을 규칙과 다르게 주거나(true) 주지 않기로(false) 했으면
export function count(month, { hours, five = false, split = 6, first = '', last = '', salary = false }, marks = {}, gives = {}) {
  const total = add(hours);
  const need = hours.filter(Boolean).length;
  const free = hours[6] ? -1 : 6; // 일요일에 나오기로 하지 않았으면 일요일을 주휴일로 본다
  // 5명 이상인 가게에서 연장으로 셀 한 주 기준. 한 주 40시간보다 짧게 일하기로 한 분은 그 주에 정한 시간인데, 정한 시간은 하루 8시간까지다(근로기준법 제2조 제1항 제8호)
  const most = total && total < WEEK ? add(hours.map(x => Math.min(DAY, x))) : WEEK;
  const weeks = [];

  // 한 주의 날들. until 부터는 달력에 고친 것이 있어도 보지 않고 정한 대로 나온다고 본다
  function weekOf(monday, until = '9') {
    let filled = 0; // 월요일부터 쌓인 시간. 하루 기준을 넘은 것은 넣지 않는다
    const days = hours.map((agreed, k) => {
      const day = moveDay(monday, k);
      const here = (!first || first <= day) && (!last || day <= last);
      const due = here && agreed > 0; // 나오기로 한 날
      const red = five ? day in HOLIDAYS : isMay(day); // 유급휴일. 5명 미만인 가게는 노동절만이다
      const mark = here && day < until ? marks[day] : undefined;
      const kind = mark?.kind ?? (due && !red ? 'usual' : '');
      const work = kind === 'usual' ? agreed : kind === 'work' ? mark.minutes : 0;
      const whole = Math.min(DAY, agreed) || Math.min(DAY, Math.ceil(total / (need || 5)));
      const paid = kind === 'paid' ? whole : red && due && k !== free && kind !== 'gone' ? whole : 0;

      // 5명 이상인 가게는 정한 시간을 넘긴 것부터 얹어 준다. 5명 미만은 얹는 것이 없으니 나누지 않는다
      const isRed = five ? red || k === free : salary && red;
      const part = Math.min(work, five && total < WEEK && agreed ? Math.min(DAY, agreed) : DAY);
      filled += part;
      const over = five && !isRed ? work - part + Math.max(0, Math.min(part, filled - most)) : 0;
      return {
        day,
        mine: day.startsWith(month),
        here,
        agreed: here ? agreed : 0,
        name: HOLIDAYS[day] ?? '',
        red: red && due && k !== free, // 쉬어도 돈을 주는 날
        kind,
        work,
        paid,
        over,
        free: isRed, // 휴일에 일한 것은 휴일수당으로 따로 센다
        red1: isRed ? Math.min(DAY, work) : 0, // 휴일에 일한 8시간까지
        red2: isRed ? Math.max(0, work - DAY) : 0, // 8시간을 넘은 것
        came: ['usual', 'work', 'paid'].includes(kind) || (due && (kind === 'off' || (red && !kind))),
      };
    });
    return { days, filled };
  }

  // 달을 걸친 주에 더 일한 것은 앞달이 먼저 셈하고, 뒷달은 거기에 더해진 것만 센다. 그래야 뒷달에 적은 것이 이미 준 앞달의 급여를 바꾸지 않는다
  const [start, end] = [`${month}-01`, `${month}-32`];
  function extraOf(monday) {
    const now = beyond(weekOf(monday, end).days);
    const before = monday < start ? beyond(weekOf(monday, start).days) : { over: 0, more: 0 };
    const fresh = Math.max(0, now.over + now.more - before.over - before.more);
    const over = Math.min(fresh, Math.max(0, now.over - before.over));
    return { over, more: fresh - over };
  }

  for (let monday = moveDay(start, -nth(start)); monday < end; monday = moveDay(monday, 7)) {
    const { days, filled } = weekOf(monday);
    const sunday = days[6].day;
    const came = days.filter(x => x.came).length;
    const gone = days.filter(x => x.kind === 'gone').length;
    const base = total ? restOf(total, need, split) : restOf(filled, 0); // 요일을 정하지 않았으면 그 주에 일한 시간으로 센다
    const why = first > sunday || (last && last < monday)
      ? 'away' // 다니지 않은 주
      : !came && !gone
          ? 'none' // 나온 날이 없는 주
          : (total || filled) < LEAST
              ? 'short'
              : last && last < sunday
                ? 'end' // 일요일 앞에 그만두었다
                : gone
                  ? 'gone'
                  : !days.some(x => x.work)
                      ? 'off' // 한 주를 모두 쉬었다
                      : came < need ? 'first' : ''; // 주 중간에 처음 나와서 정한 날을 채우지 못했다
    const set = gives[sunday];
    const extra = salary && total ? extraOf(monday) : { over: 0, more: 0 };
    weeks.push({ monday, sunday, mine: sunday.startsWith(month), days, why, set, extra, rest: (set ?? !why) && why !== 'away' ? base : 0 });
  }

  const mine = weeks.flatMap(x => x.days).filter(x => x.mine);
  const rests = weeks.filter(x => x.mine && x.rest).map(x => x.rest);
  const all = key => add(mine.map(x => x[key]));
  return {
    weeks,
    days: mine.filter(x => x.work).length,
    off: mine.filter(x => x.paid).length,
    gone: mine.filter(x => x.kind === 'gone').length,
    work: all('work'),
    paid: all('paid'),
    over: salary ? add(weeks.map(x => x.extra.over)) : all('over'),
    more: add(weeks.map(x => x.extra.more)),
    red1: all('red1'),
    red2: all('red2'),
    rests,
    rest: add(rests),
  };
}

// ---- 시간을 적고 읽기
// '65시간', '4시간 30분'
export const timeText = minutes => [minutes >= 60 && `${Math.floor(minutes / 60)}시간`, minutes % 60 > 0 && `${minutes % 60}분`].filter(Boolean).join(' ') || '0시간';

// 좁은 칸에 적는 시간. 15분 단위는 '4.5', 나머지는 '4:20'
export const short = minutes => (minutes % 15 ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}` : String(minutes / 60));

// 사람이 적은 시간을 분으로 읽는다. '5', '4.5', '4:30', '4시간 30분', '50분'. 빈칸은 0, 못 읽거나 most 분(보통 하루)을 넘으면 NaN
export function readTime(text, most = 1440) {
  const s = text.normalize('NFKC').replace(/\s+/g, '');
  const [, hour, minute = 0] = /^(\d{1,3})(?::|시간)([0-5]?\d)?분?$/.exec(s) ?? [];
  const [, only] = /^(\d{1,4})분$/.exec(s) ?? [];
  const n = !s
    ? 0
    : hour
      ? hour * 60 + Number(minute)
      : only
        ? Number(only)
        : /^(?:\d{1,3}(?:[.,]\d{0,3})?|[.,]\d{1,3})(?:시간)?$/.test(s) ? Math.round(Number.parseFloat(s.replace(',', '.')) * 60) : Number.NaN;
  return n <= most ? n : Number.NaN;
}

// ---- 시간에 돈을 곱한다
const comma = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

// 줄 돈의 항목들. 항목마다 원 미만을 올린다. way 는 명세서에 적을 계산방법이다
// packed: 시급에 주휴수당이 들어 있는지, night: 5명 이상인 가게에서 밤 10시부터 아침 6시까지 일한 시간
export function earn(sums, { wage, five = false, packed = false, night = 0 }) {
  const pay = (minutes, times = 1) => minutes * wage * times / 60;
  const won = `${comma(wage)}원`;
  const { work, over, red1, red2, rest, rests, paid } = sums;
  const plain = work - over - red1 - red2;
  const even = rests.length > 1 && rests.every(x => x === rests[0]);
  return [
    ['base', '기본급', pay(plain), `${timeText(plain)} × ${won}`],
    ['rest', '주휴수당', packed ? 0 : pay(rest), `${even ? `${rests.length}주 × ${timeText(rests[0])}` : timeText(rest)} × ${won}`],
    ['paid', '유급휴일·연차', pay(paid), `${timeText(paid)} × ${won}`],
    ['over', '연장수당', pay(over, 1.5), `${timeText(over)} × ${won} × 1.5`],
    ['night', '야간수당', five ? pay(night, 0.5) : 0, `${timeText(night)} × ${won} × 0.5`],
    ['red', '휴일수당', pay(red1, 1.5) + pay(red2, 2), [red1 && `${timeText(red1)} × ${won} × 1.5`, red2 && `${timeText(red2)} × ${won} × 2`].filter(Boolean).join(' + ')],
  ].filter(([key, , n]) => n > 0 || key === 'base').map(([key, name, n, way]) => ({ key, name, won: Math.ceil(n - 1e-7), way }));
}

// 월급인 분에게 줄 돈의 항목들. there 는 그달에 다닌 날 수, end 는 그달의 날 수, meal 은 달마다 주는 식대, full 은 월급에 들어 있는 한 달 시간(fullHours)이다
// 더 일한 시간에는 한 시간 몫(통상시급)을 곱한다. 월급과 달마다 주는 식대를 한 달 시간으로 나눈 것이고, 원 미만은 올린다
export const hourly = ({ wage, meal = 0, full }) => Math.ceil((wage + meal) / full - 1e-7);
export function earnMonthly(sums, { wage, meal, full, five = false, night = 0, there, end }) {
  const one = hourly({ wage, meal, full });
  const won = `${comma(one)}원`;
  const { over, more, red1, red2 } = sums;
  const [half, twice] = five ? [1.5, 2] : [1, 1]; // 5명 미만인 가게는 얹는 것이 없다
  const line = (minutes, times) => minutes > 0 && `${timeText(minutes)} × ${won}${times === 1 ? '' : ` × ${times}`}`;
  return [
    ['base', '월급', wage * there / end, there < end ? `${comma(wage)}원 × ${there}일 ÷ ${end}일` : ''],
    ['over', '연장수당', over * one * half / 60, line(over, half)],
    ['more', '추가근무수당', more * one / 60, line(more, 1)],
    ['night', '야간수당', five ? night * one * 0.5 / 60 : 0, line(night, 0.5)],
    ['red', '휴일수당', (red1 * half + red2 * twice) * one / 60, five ? [line(red1, half), line(red2, twice)].filter(Boolean).join(' + ') : line(red1 + red2, 1)],
  ].filter(([key, , n]) => n > 0 || key === 'base').map(([key, name, n, way]) => ({ key, name, won: Math.ceil(n - 1e-7), way }));
}

export const leastWage = month => YEARS[month.slice(0, 4)].wage; // 그달의 최저시급
