// 하루하루를 세어 일한 시간, 연장, 밤, 휴일로 나눈다. 모두 분으로 세고, 시간으로 바꾸는 것은 보일 때 한 번뿐이다
import { moveDay, weekday } from '../phone/core/day.js';
import { HOLIDAYS } from '../phone/core/holidays.js';

const DAY = 1440;
const OFF = 480; // 휴일의 여덟 시간은 법에 적힌 수라서(근로기준법 제56조 제2항) 하루 기준을 바꾸어도 그대로다
const WEEK = '일월화수목금토';
const NIGHT = [-1, 0, 1, 2].map(n => [n * DAY + 1320, n * DAY + 1800]); // 밤 10시부터 아침 6시까지
export const KNOWN = '2026-10-10'; // 공휴일 표는 이날부터 빠진 날이 없다

// 가게가 정하는 규칙. 브라우저에 남기는 것은 이것뿐이다
export const RULES = {
  rest: 'none', // 쉰 시간: none 빼지 않음, stay 머문 시간에 따라, each 날마다 몇 분, clock 정한 시각
  steps: [[270, 30], [540, 60]], // 머문 분이 앞의 수부터 뒤의 분을 뺀다
  each: 60,
  at: [[720, 780]],
  file: true, // 파일에 적힌 쉰 시간이 규칙보다 먼저
  dark: false, // 쉰 시각을 모르는 날, 밤에 쉰 것으로 보고 밤에서 먼저 뺀다
  day: 480,
  week: 2400,
  start: 1, // 한 주의 첫날. 0이 일요일
  off: [], // 휴일로 볼 요일
  red: false, // 공휴일도 휴일로
  dates: {}, // 하루씩 고른 것 { '2026-12-24': true }
  zero: false, // 자정을 넘긴 근무의 휴일을 0시에서 나눈다
  apart: false, // 휴일에 일한 시간을 한 주 40시간에 넣지 않는다
  from: null, // 이 시각보다 앞은 세지 않는다
  until: null,
  late: false, // 달을 걸친 주의 연장을 주가 끝나는 달에
};

export const long = list => list.reduce((n, [a, b]) => n + b - a, 0);
const meet = (list, others) => list.flatMap(([x, y]) => others.map(([a, b]) => [Math.max(x, a), Math.min(y, b)]).filter(([a, b]) => a < b));

// 구간들에서 구간들을 뺀다. 구간은 [시작, 끝) 이다
function minus(list, cuts) {
  return cuts.reduce((now, [a, b]) => now.flatMap(([x, y]) => (b <= a || b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => p < q))), list);
}

// 겹친 구간을 하나로
function joined(list) {
  const out = [];
  list.filter(([a, b]) => a < b).sort((x, y) => x[0] - y[0]).forEach(([a, b]) => {
    const last = out[out.length - 1];
    if (last && a <= last[1]) {
      last[1] = Math.max(last[1], b);
    }
    else {
      out.push([a, b]);
    }
  });
  return out;
}

// 앞에서부터 n분
function ahead(list, n) {
  let left = n;
  return list.flatMap(([a, b]) => {
    const size = Math.max(0, Math.min(left, b - a));
    left -= size;
    return size ? [[a, a + size]] : [];
  });
}

// 쉰 시각을 모르는 분을 뺀다. 밤이 아닌 시간에서 먼저 빼고 모자란 만큼만 밤에서 뺀다. 밤에 쉰 분을 알면 그만큼은 밤에서
function blind(list, need, night) {
  const [dark, light] = [meet(list, NIGHT), minus(list, NIGHT)];
  const most = Math.max(Math.min(night, need, long(dark)), need - long(light));
  return minus(list, [...ahead(dark, most), ...ahead(light, need - most)]);
}

// 읽은 하루의 형편. ok 만 셀 수 있고, only 는 시각 없이 시간만 적힌 날이다
export function stateOf(day) {
  if (day.skip) {
    return 'skip';
  }
  if (day.one) {
    return 'one';
  }
  if (day.shifts.length) {
    return day.shifts.some(x => x.in === null) ? 'noin' : day.shifts.some(x => x.out === null) ? 'noout' : day.shifts.some(x => x.out <= x.in) ? 'same' : 'ok';
  }
  return day.only !== null && day.only !== undefined ? 'only' : day.off ? 'off' : 'none';
}

export const isOff = (date, rules) => rules.dates[date] ?? (rules.off.includes(WEEK.indexOf(weekday(date))) || (rules.red && Boolean(HOLIDAYS[date])));

// 정한 시각 밖을 잘라 낸다. 잘라 낸 분은 따로 센다
function clipped({ in: from, out: to }, rules) {
  const until = rules.until === null ? null : rules.until + (rules.from !== null && rules.until <= rules.from ? DAY : 0);
  const start = rules.from === null ? from : Math.min(to, Math.max(from, rules.from));
  const end = until === null ? to : Math.max(start, Math.min(to, until));
  return { part: [start, end], early: start - from, late: to - end };
}

// 쉰 시간을 뺀다. parts 는 근무마다의 구간들. 하루에 두 번 나온 날의 '머문 시간' 은 근무마다 따로 본다
function rested(day, parts, rules) {
  const all = parts.flat();
  const stay = long(all);
  const night = day.night ?? (rules.dark ? DAY : 0);
  const guess = need => need > 0 && meet(all, NIGHT).length > 0 && (day.night ?? null) === null;
  const own = (rules.file || day.mine) && (day.break !== null || day.rest.length > 0);
  if (own) {
    const cut = minus(all, day.rest);
    const need = Math.max(0, (day.break ?? 0) - (stay - long(cut)));
    return need > 0 && need >= long(cut) ? { look: 'rest' } : { list: blind(cut, need, night), by: day.mine ? 'mine' : 'file', guess: guess(need) };
  }
  if (rules.rest === 'clock') {
    const cuts = [-1, 0, 1, 2].flatMap(n => rules.at.map(([a, b]) => [n * DAY + a, n * DAY + b + (b <= a ? DAY : 0)]));
    return { list: minus(all, cuts), by: 'rule' };
  }
  const needs = rules.rest === 'stay' ? parts.map(x => rules.steps.reduce((n, [from, rest]) => (long(x) >= from ? rest : n), 0)) : parts.map(() => 0);
  if (needs.some((n, i) => n > 0 && n >= long(parts[i])) || (rules.rest === 'each' && rules.each > 0 && rules.each >= stay)) {
    return { look: 'rest' };
  }
  const list = rules.rest === 'each' ? blind(all, rules.each, night) : parts.flatMap((x, i) => blind(x, needs[i], night));
  return { list, by: 'rule', guess: guess(rules.rest === 'each' ? rules.each : Math.max(0, ...needs)) };
}

// 하루를 센다. 한 주를 보아야 아는 것(over40)은 비워 둔다. off(날짜) 는 휴일인지
export function countDay(day, rules, off = date => isOff(date, rules)) {
  const state = stateOf(day);
  const blank = { date: day.date, state, look: '', worked: 0, stay: 0, rest: 0, by: '', away: 0, early: 0, late: 0, night: 0, over8: 0, over40: 0, off: off(day.date), off8: 0, offMore: 0, guess: false, crosses: false, list: [], steps: [] };
  if (state !== 'ok' && state !== 'only') {
    return { ...blank, look: ['one', 'noin', 'noout', 'same'].includes(state) ? state : '' };
  }
  let list = [[0, day.only]];
  let got = {};
  if (state === 'ok') {
    const cuts = day.shifts.map(x => clipped(x, rules));
    const away = joined(day.away);
    const parts = joined(cuts.map(x => x.part)).map(x => minus([x], away));
    const whole = long(joined(cuts.map(x => x.part)));
    const rest = rested(day, parts, rules);
    const left = rest.look ? 0 : long(rest.list);
    if (rest.look || (day.gone > 0 && day.gone >= left)) {
      return { ...blank, look: 'rest', stay: whole };
    }
    list = day.gone ? blind(rest.list, day.gone, 0) : rest.list;
    got = {
      stay: whole,
      rest: long(parts.flat()) - left,
      by: long(parts.flat()) > left || rest.by !== 'rule' ? rest.by : '',
      away: whole - long(parts.flat()) + (day.gone || 0),
      early: cuts.reduce((n, x) => n + x.early, 0),
      late: cuts.reduce((n, x) => n + x.late, 0),
      night: long(meet(list, NIGHT)),
      guess: Boolean(rest.guess),
    };
  }
  // 0시에서 나누는 곳이면 자정마다 끊어 그날이 휴일인지 본다. 아니면 모두 시작한 날의 것이다
  const next = moveDay(day.date, 1);
  const crosses = state === 'ok' && long(meet(list, [[DAY, 2 * DAY]])) > 0 && off(next) !== off(day.date);
  const pieces = rules.zero && state === 'ok'
    ? [0, 1, 2].flatMap(n => meet(list, [[n * DAY, (n + 1) * DAY]]).map(([a, b]) => [b - a, off(moveDay(day.date, n))]))
    : [[long(list), off(day.date)]];
  const out = { ...blank, ...got, list: state === 'ok' ? list : [], crosses, worked: long(list) };
  let sofar = 0;
  out.steps = pieces.map(([size, holiday]) => {
    const inside = Math.max(0, Math.min(size, rules.day - sofar)); // 하루 기준 안에 든 몫. 한 주에는 이만큼만 쌓는다
    sofar += size;
    if (holiday) {
      const room = Math.max(0, Math.min(size, OFF - out.off8 - out.offMore));
      out.off8 += room;
      out.offMore += size - room;
    }
    else {
      out.over8 += size - inside;
    }
    return [inside, holiday];
  });
  return out;
}

// 그 날이 든 한 주의 첫날
export function weekOf(date, start) {
  return moveDay(date, -((WEEK.indexOf(weekday(date)) - start + 7) % 7));
}

// 한 주씩 쌓아 기준을 넘은 분을 찾는다. days 는 날짜 차례
function stack(days, rules, apart) {
  const weeks = new Map();
  const over = days.map((day) => {
    const from = weekOf(day.date, rules.start);
    weeks.has(from) || weeks.set(from, { from, until: moveDay(from, 6), worked: 0, base: 0, over: 0, came: 0, look: 0 });
    const week = weeks.get(from);
    week.worked += day.worked;
    week.came += Number(day.worked > 0);
    week.look += Number(day.look !== '');
    let more = 0;
    day.steps.forEach(([inside, holiday]) => {
      if (holiday && apart) {
        return;
      }
      week.base += inside;
      more += holiday ? 0 : Math.max(0, Math.min(inside, week.base - rules.week));
    });
    week.over += more;
    return more;
  });
  return { over, weeks: [...weeks.values()].map(({ base: _, ...x }) => ({ ...x, all: Math.max(0, x.worked - rules.week) })) };
}

const SUMS = ['worked', 'rest', 'away', 'early', 'late', 'night', 'over8', 'over40', 'off8', 'offMore'];

// 한 사람. days 는 읽은 하루들(날짜 차례), span 은 더할 날의 처음과 끝. 한 주는 그 밖의 날까지 모두 써서 센다
// 하루가 휴일인지는 그 사람의 그날에 따로 적은 것(holiday)이 먼저다
export function countPerson(days, rules, span = {}) {
  const own = new Map(days.filter(x => typeof x.holiday === 'boolean').map(x => [x.date, x.holiday]));
  const list = days.map(x => countDay(x, rules, date => own.get(date) ?? isOff(date, rules)));
  const { over, weeks } = stack(list, rules, rules.apart);
  list.forEach((x, i) => {
    x.over40 = over[i];
  });
  const within = date => (!span.from || date >= span.from) && (!span.until || date <= span.until);
  const counted = list.filter(x => within(x.date));
  const sum = { came: 0, look: 0, ...Object.fromEntries(SUMS.map(key => [key, counted.reduce((n, x) => n + x[key], 0)])) };
  sum.came = counted.filter(x => x.look || x.state === 'ok' || x.state === 'only').length;
  sum.look = counted.filter(x => x.look).length;
  if (rules.late) {
    sum.over40 = weeks.filter(x => within(x.until)).reduce((n, x) => n + x.over, 0);
  }
  sum.over = sum.over8 + sum.over40;
  // 휴일에 일한 시간을 한 주에 넣는지에 따라 연장이 달라지는 만큼
  const other = stack(list, rules, !rules.apart).over;
  sum.sway = list.reduce((n, x, i) => n + (within(x.date) ? Math.abs(other[i] - over[i]) : 0), 0);
  return { days: list, weeks, sum, within };
}
