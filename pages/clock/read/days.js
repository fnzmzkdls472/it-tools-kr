// 쪽지 하나(하루 한 줄이나 칸 하나)를 그날의 근무로 만든다. 시각은 그날 0시부터 센 분이고, 다음 날 퇴근은 1440 을 넘는다
import { nearDay } from './month.js';
import { NONE, clock, mark } from './pair.js';
import { isNil } from './slip.js';
import { isMore } from './words.js';

const DAY = 1440;
const LONG = 40 * 60;

// 쪽지에서 근무 짝들. 고른 갈래의 칸만 보고, 고친 시각이 있으면 그것을 쓴다
function pairsOf(slip, ctx) {
  const [p, q] = slip.sides;
  if (!slip.spans.length && p && p.group === ctx.group && (!q || (slip.sides.length === 2 && q.group === ctx.group && p.side === 'in' && q.side === 'out' && p.nth === q.nth && p.turn === q.turn))) { // 가장 흔한 것: 출근 하나와 퇴근 하나
    return { list: [q ? [p.at, q.at] : p.side === 'in' ? [p.at, null] : [null, p.at]], twice: false, isFixed: false };
  }
  const isMine = x => (x.group === 'fixed' ? ctx.fixed : x.group === ctx.group || isMore(x));
  const byNth = new Map();
  let [twice, isFixed] = [false, false];
  for (const { side, at, nth, turn, group } of slip.sides.filter(isMine)) {
    byNth.has(nth) || byNth.set(nth, { in: [], out: [], fixed: {}, turns: new Map() });
    const one = byNth.get(nth);
    group === 'fixed' ? one.fixed[side] = at : one[side].push(at);
    if (turn && group !== 'fixed') {
      one.turns.has(turn) || one.turns.set(turn, { in: [], out: [] });
      one.turns.get(turn)[side].push(at);
    }
  }
  const list = [];
  for (const [nth, one] of [...byNth].sort((a, b) => a[0] - b[0])) {
    for (const side of ['in', 'out']) {
      if (one.fixed[side]) {
        one[side] = [one.fixed[side]];
        isFixed = true;
      }
    }
    const [ins, outs] = [one.in, one.out];
    const turns = one.fixed.in || one.fixed.out ? [] : [...one.turns].sort((a, b) => a[0] - b[0]).map(([, x]) => [x.in[0] ?? null, x.out[x.out.length - 1] ?? null]);
    if (turns.length > 1 && turns.every(([x], i) => !i || !x || !turns[i - 1][0] || Math.abs(x.t - turns[i - 1][0].t) > 60)) { // 칸이 되풀이된 표. 출근이 거의 같으면 두 번 일한 것이 아니라 같은 근무를 두 번 적은 것이다
      list.push(...turns);
    }
    else if (ins.length > 1 && ins.length === outs.length && ins[1].t - ins[0].t > 60) { // 한 칸에 줄을 바꾸어 두 번의 근무를 적은 것
      ins.forEach((x, i) => list.push([x, outs[i]]));
    }
    else {
      twice ||= ins.length > 1 || outs.length > 1;
      list.push([ins[0] ?? null, outs[outs.length - 1] ?? null, isMore({ nth })]);
    }
  }
  slip.spans.filter(isMine).forEach(({ a, b }) => list.some(([p, q]) => a && b && p?.t === a.t && q && q.t % DAY === b.t % DAY) || list.push([a, b])); // 두 칸에 나누어 적고 한 칸에 또 이어 적은 표
  return { list: list.filter(x => x[0] || x[1]), twice, isFixed };
}

// 연장으로 따로 적은 시각이 앞의 근무 안에 들면 이미 센 것이고, 맞닿으면 이어 붙인다
function isJoined(shifts, a, b) {
  const one = shifts.find(x => x.in !== null && x.out !== null && (a === null ? b > x.in && b <= x.out : b === null ? a >= x.in && a < x.out : a <= x.out && b >= x.in));
  one && a !== null && b !== null && Object.assign(one, { in: Math.min(one.in, a), out: Math.max(one.out, b) });
  return Boolean(one);
}

// '9-6' 처럼 오전과 오후가 없는 것: 앞은 아침부터, 뒤는 앞보다 늦은 첫 시각. 저녁 근무라고 적혔거나 여섯 시 앞이면 오후로 본다
function byNoon([a, b], slip) {
  const isLate = /저녁|마감|야간|오후|밤|석간|클로즈|석식|디너/.test(slip.words.map(x => x.text).join(' ') + slip.shift);
  const from = a && { ...a, t: a.t < 360 || (a.t < 720 && isLate) ? a.t + 720 : a.t };
  const to = from && b && b.t <= from.t ? b.t + Math.ceil((from.t - b.t + 1) / 720) * 720 : b && b.t;
  return [from, b && { ...b, t: !from && to < 720 ? to + 720 : to }];
}

// 출근이 따로 적혀 있는데 퇴근 칸에 구간이 들었으면('18:04 → 18:30') 끝만 퇴근이다. 출근 칸의 것은 처음만
function settleEnds(slip) {
  const has = (x, side) => slip.sides.some(y => y.side === side && y.nth === x.nth && y.group === x.group);
  const isEnd = x => Boolean(x.side) && has(x, x.side === 'in' ? 'out' : 'in') && !has(x, x.side);
  const list = slip.spans.filter(isEnd);
  const ends = list.map(x => ({ side: x.side, at: x.side === 'in' ? x.a : x.b, nth: x.nth, group: x.group }));
  return list.length ? { ...slip, spans: slip.spans.filter(x => !isEnd(x)), sides: [...slip.sides, ...ends].sort((p, q) => (p.side < q.side ? -1 : 1)), more: [...slip.more, ...list.map(x => (x.side === 'in' ? x.b : x.a).t)] } : slip;
}
// 스물네 시간 일하는 당직은 출근과 퇴근이 같은 시각이다. 그렇다는 말이나 셈해 둔 시간이 있을 때만 그렇게 본다
const isFullDay = slip => slip.told > 1200 || /당직|숙직|철야|격일|맞교대|종일|24\s*(?:시간|h)/i.test(`${slip.words.map(x => x.text).join(' ')} ${slip.shift}`);
export function dayFrom(given, ctx, note) {
  const slip = given.spans.length ? settleEnds(given) : given;
  const { n } = slip.day;
  const { list, twice, isFixed } = pairsOf(slip, ctx);
  const day = { n, shifts: [], one: false, lone: false, brk: slip.brk, rest: slip.rest, away: slip.away, gone: slip.gone, only: null, told: slip.told, marks: NONE, more: [...slip.more], words: slip.words, seen: [slip, ...slip.also ?? []], raw: slip.raw, slip };
  twice && mark(day, 'twice');
  isFixed && mark(day, 'fixed');
  const place = (x, isOut) => {
    const on = isOut && slip.outOn ? slip.outOn : x.on;
    x.star && mark(day, 'fixed');
    return on ? (nearDay(on, n) - n) * DAY + (x.t % DAY) : x.t + (isOut && slip.next && x.t < DAY && !x.next ? DAY : 0) - (!isOut && slip.prev ? DAY : 0);
  };
  let end = Number.NEGATIVE_INFINITY;
  for (const [first, second, isAdded] of list) {
    const pair = [first, second];
    const isTwelve = ctx.noon === 'some' && pair.every(p => p?.h12) && pair[1].t <= pair[0].t && pair[1].t + DAY - pair[0].t > 960;
    const [x, y] = ctx.noon === 'work' || isTwelve ? byNoon(pair, slip) : pair;
    let [a, b] = [x && place(x, false), y && place(y, true)];
    if (slip.prev && a !== null && b !== null && b - a > 1200) { // '전일' 이 퇴근까지 다음 날로 적은 줄에 붙어 있으면 근무 날짜를 말하는 것이다
      a += DAY;
    }
    const isTold = Boolean(y && (y.next || (y.on && !slip.byOut) || slip.outOn || slip.next || y.t >= DAY || ctx.noon === 'work')); // 다음 날이라고 적혀 있는가
    if (ctx.zero === 'none' || isNil(slip, a, b)) { // 기록이 없는 날에 0:00 이 들어가는 파일
      a = a === 0 ? null : a;
      b = b === 0 || (b === DAY && y.t === 0) ? null : b;
    }
    if (a === null && b === null) {
      continue;
    }
    if (a !== null && a === b && isFullDay(slip)) {
      b += DAY;
    }
    if (a !== null && a === b) { // 한 번 찍힌 것이 두 칸에 든 것
      day.shifts.push({ in: a, out: null });
      day.one = list.length === 1;
      note('order', slip, `출근과 퇴근이 ${clock(a % DAY)} 로 같음`);
      continue;
    }
    if (a !== null && b !== null && b < a) {
      if (b >= a - DAY) {
        b += DAY;
        isTold || mark(day, 'next');
      }
      else {
        note('order', slip, '퇴근 날짜가 출근보다 앞섬');
        b = null;
      }
    }
    if (a !== null && b !== null && b - a > LONG) {
      note('order', slip, `출근과 퇴근 사이가 ${Math.round((b - a) / 60)}시간`);
      b = null;
    }
    if (a !== null && a >= 0 && a < end - DAY / 2) { // 자정을 넘긴 둘째 근무
      a += DAY;
      b !== null && b < a && (b += DAY);
    }
    if (a === null && Math.abs(b) > DAY * 3) {
      note('order', slip, '퇴근 날짜가 그 줄의 날짜와 멂');
      continue;
    }
    if (a === null && b < DAY && !isTold && ctx.isDawn(b)) {
      day.lone = true;
      b += n > ctx.first ? DAY : 0; // 첫날의 것은 앞 달 마지막 밤의 끝이다
    }
    if (isAdded && isJoined(day.shifts, a, b)) {
      continue;
    }
    day.shifts.push({ in: a, out: b });
    end = b ?? a;
  }
  slip.bare.length && fromBare(slip.bare, day, place);
  shiftBack(day, slip);
  insides(day, slip, note);
  if (!day.shifts.length) {
    const isTold = slip.told > 0 && !slip.words.some(x => x.kind === 'off') && !slip.bad.length && !slip.sides.length && !slip.spans.length; // 시각은 비우고 일한 시간만 적은 날. 연차에 적힌 8시간은 일한 것이 아니다
    day.only = slip.hours ?? (ctx.timeless || isTold || slip.words.some(x => x.kind === 'away') ? slip.told : null);
    day.only === 0 && !slip.words.length && (day.only = null);
  }
  day.words.some(x => x.kind === 'auto') && mark(day, 'auto');
  day.shifts.sort((p, q) => (p.in ?? p.out) - (q.in ?? q.out));
  const isMissed = n <= ctx.now && [...slip.sides, ...slip.spans].some(x => x.group !== ctx.group); // 예정만 있고 찍힌 것이 없는 날
  return day.shifts.length || day.only !== null || slip.words.length || slip.bad.length || isMissed ? day : null;
}
// 출근이 전날인 것과, 퇴근의 날짜만 아는 새벽 퇴근은 앞날의 근무다
function shiftBack(day, slip) {
  const [x] = day.shifts;
  if (x && x.in !== null && (x.in < 0 || x.in >= DAY * 2)) { // 출근 시각에 적힌 날짜가 줄의 날짜보다 먼저다
    const move = Math.floor(x.in / DAY);
    day.n += move;
    day.shifts.forEach(y => ['in', 'out'].forEach(k => y[k] !== null && (y[k] -= move * DAY)));
  }
  else if (x && x.in === null && slip.byOut && day.lone && x.out >= DAY) {
    day.n -= 1;
  }
}
// 쉬기와 외출의 시작과 끝. 자정을 넘긴 것은 다음 날로
function insides(day, slip, note) {
  if (!slip.rin.length && !slip.rout.length && !slip.aw.length && !slip.bk.length && !day.rest.length) {
    return;
  }
  const from = day.shifts[0]?.in ?? 0;
  const inOrder = list => list.map(x => (x.on ? (nearDay(x.on, day.n) - day.n) * DAY + x.t : x.t < from && x.t < DAY ? x.t + DAY : x.t));
  for (const [starts, stops, key, name] of [[slip.rin, slip.rout, 'rest', '쉬기'], [slip.aw, slip.bk, 'away', '외출']]) {
    const [p, q] = [inOrder(starts), inOrder(stops)];
    if (p.length === q.length) {
      day[key] = [...day[key], ...p.map((x, i) => (q[i] >= x ? [x, q[i]] : x - q[i] < 720 ? [q[i], x] : [x, q[i] + DAY]))]; // 'Lunch Out' 은 쉬러 나간 것이고 'Break In' 은 쉬기 시작이다. 앞의 시각이 시작이다
    }
    else {
      p.forEach(x => note('half', slip, `${clock(x % DAY)} ${name}${key === 'rest' ? ' 시작' : ''}`));
      q.forEach(x => note('half', slip, `${clock(x % DAY)} ${key === 'rest' ? '쉬기 끝' : '복귀'}`));
    }
  }
  const until = Math.max(0, ...day.shifts.map(x => x.out ?? from + DAY));
  day.rest = day.rest.map(([p, q]) => (q <= from && p + DAY < until ? [p + DAY, q + DAY] : [p, q])); // 근무 안에 들 때만 다음 날로
}
// 이름표 없이 적힌 시각들: 둘씩 짝, 홀수면 처음과 끝
function fromBare(bare, day, place) {
  const list = bare.map(x => place(x, false));
  list.forEach((x, i) => i && x < list[i - 1] && (list[i] += DAY));
  if (list.length === 1) {
    day.shifts.push({ in: list[0], out: null });
    day.one = day.shifts.length === 1;
  }
  else if (list.length % 2) {
    day.shifts.push({ in: list[0], out: list[list.length - 1] });
    day.more.push(...list.slice(1, -1));
    mark(day, 'middle');
  }
  else {
    for (let i = 0; i < list.length; i += 2) {
      day.shifts.push({ in: list[i], out: list[i + 1] });
    }
  }
}
