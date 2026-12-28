// 한 사람의 하루 조각들을 날짜마다 하나로 모은다
import { tidy } from './hush.js';
import { NEAR, clock, mark } from './pair.js';

const DAY = 1440;
export function gather(list, first, note) {
  const days = new Map();
  for (const x of list) {
    const mine = days.get(x.n);
    if (!mine) {
      days.set(x.n, x);
    }
    else if (isSame(mine, x)) {
      note('dup', x.slip ?? x, x.raw?.join(' | ') ?? '');
      mine.seen = [...mine.seen, ...x.seen];
    }
    else if (x.n === first && (x.lone || mine.lone) && !(x.lone && mine.lone) && (x.shifts.length > 0 && mine.shifts.length > 0)) { // 첫날 새벽의 퇴근은 앞 달 근무의 끝이다
      const [lone, whole] = x.lone ? [x, mine] : [mine, x];
      note('early', lone.slip ?? lone, `${clock(lone.shifts[0].out % DAY)} 퇴근`);
      days.set(x.n, whole);
    }
    else {
      joined(mine, x, note);
    }
  }
  return days;
}
function isSame(a, b) {
  return a.shifts.length > 0 && JSON.stringify(a.shifts) === JSON.stringify(b.shifts) && (a.brk ?? null) === (b.brk ?? null) && (a.told ?? null) === (b.told ?? null);
}
function close(p, q) {
  return p !== null && q !== null && Math.abs(p - q) <= NEAR;
}
function joined(a, b, note) {
  const [x, y] = [a.shifts[a.shifts.length - 1], b.shifts[0]];
  const single = a.shifts.length === 1 && b.shifts.length === 1;
  const fits = (p, q) => p === null || q === null || close(p, q);
  if (single && (close(x.in, y.in) || close(x.out, y.out)) && fits(x.in, y.in) && fits(x.out, y.out)) { // 거의 같은 줄이 둘
    note('twice', b.slip ?? b, b.raw?.join(' | ') ?? '');
    a.shifts = [{ in: x.in === null ? y.in : y.in === null ? x.in : Math.min(x.in, y.in), out: x.out === null ? y.out : y.out === null ? x.out : Math.max(x.out, y.out) }];
    mark(a, 'twice');
    a.brk ??= b.brk;
    a.told ??= b.told;
  }
  else {
    const isHalves = single && x.out === null && y.in === null && !a.one && y.out >= 0; // 출근 줄과 퇴근 줄
    a.shifts = isHalves ? [{ in: x.in, out: y.out < x.in ? y.out + DAY : y.out }] : [...a.shifts, ...b.shifts].sort((p, q) => (p.in ?? p.out) - (q.in ?? q.out));
    a.one = (a.one || b.one) && a.shifts.length === 1;
    a.brk = plus(a.brk, b.brk);
    a.told = plus(a.told, b.told);
    a.only = a.shifts.length ? null : plus(a.only, b.only);
  }
  a.rest = merged(a.rest, b.rest);
  a.away = merged(a.away, b.away);
  a.gone = (a.gone ?? 0) + (b.gone ?? 0);
  a.lone = false;
  b.marks.forEach(m => mark(a, m));
  ['words', 'more', 'seen', 'raw'].forEach(key => (a[key] = [...a[key] ?? [], ...b[key] ?? []]));
}
function plus(a, b) {
  return a === null || a === undefined ? b ?? null : b === null || b === undefined ? a : a + b;
}
function merged(a, b) {
  return [...a, ...b.filter(([p, q]) => !a.some(([x, y]) => x === p && y === q))];
}

// 지난달 표의 마지막 밤과 이번 달 표의 첫 새벽을 잇는다. starts 는 표마다의 첫날
export function joinMonths(days, starts, first) {
  for (const n of starts) {
    const [night, dawn] = [days.get(n - 1), days.get(n)];
    const [from, to] = [night?.shifts[night.shifts.length - 1], dawn?.shifts[0]];
    if (n > first && from && to && from.in !== null && from.out === null && from.in >= 720 && !night.one && to.in === null && dawn.lone) {
      from.out = to.out % DAY + DAY;
      night.seen = [...night.seen, ...dawn.seen];
      night.raw = [...night.raw ?? [], ...dawn.raw ?? []];
      dawn.shifts.shift();
      dawn.shifts.length || dawn.words.length || days.delete(n);
    }
  }
}

// 밤 12시에 줄을 바꾸어 적은 근무(17:00~24:00, 다음 날 0:00~02:10)는 하나다
export function joinMidnight(days) {
  for (const n of [...days.keys()].sort((a, b) => a - b)) {
    const [night, dawn] = [days.get(n), days.get(n + 1)];
    const [from, to] = [night?.shifts[night.shifts.length - 1], dawn?.shifts[0]];
    if (!from || !to || from.in === null || ![DAY, DAY - 1].includes(from.out) || to.in !== 0 || to.out === null || to.out > from.in) {
      continue;
    }
    from.out = to.out + DAY;
    dawn.shifts.shift();
    for (const key of ['rest', 'away']) {
      const isMine = ([p]) => p < to.out;
      night[key] = [...night[key], ...dawn[key].filter(isMine).map(([p, q]) => [p + DAY, q + DAY])];
      dawn[key] = dawn[key].filter(x => !isMine(x));
    }
    const [auto, rest] = [true, false].map(k => [night, dawn].map(x => x.words.filter(y => (y.kind === 'auto') === k)));
    [night.words, dawn.words] = rest;
    auto.some(x => x.length) && (night.marks = night.marks.filter(x => x !== 'auto')); // 저절로 들어간 것은 밤 12시뿐이다
    if (!dawn.shifts.length && !dawn.words.some(x => x.kind === 'off')) {
      [night.brk, night.told] = [plus(night.brk, dawn.brk), plus(night.told, dawn.told)];
      night.gone += dawn.gone;
      ['words', 'more', 'seen', 'raw'].forEach(key => (night[key] = [...night[key] ?? [], ...dawn[key] ?? []]));
      days.delete(n + 1);
    }
  }
}

// 날에 적힌 말: 쉬는 말이나 지각 같은 말이 먼저, 없으면 비고의 짧은 글
const SILENT = { word: '', kinds: [] };
export function saidOf(words) {
  if (!words.length) {
    return SILENT;
  }
  const uniq = [];
  const rank = x => Number(!x.kind || x.kind === 'done');
  [...words].sort((a, b) => rank(a) - rank(b)).forEach((x) => {
    const text = tidy(x.text).slice(0, 40);
    /[^\d\s.,:;/*()~-]/.test(text) && !uniq.some(y => y.text.includes(text)) && uniq.push({ ...x, text });
  });
  const main = uniq.filter(x => !rank(x));
  return { word: (main.length ? main : uniq).map(x => x.text).slice(0, 3).join(', '), kinds: main.map(x => x.kind) };
}
