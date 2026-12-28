// 출퇴근 기록을 읽어 사람마다 하루하루의 근무로. 어떤 표든 시각이 든 칸마다 누구의, 어느 날의, 무엇인지를 찾는 한 길로 읽는다
import { today as now } from '../../phone/core/day.js';
import { dayOut, leftovers, noting, roleOut, unreadOf } from './book.js';
import { NAMELESS, chooseTables } from './choose.js';
import { countPeople, keyOf } from './twin.js';
import { dayNumber } from './date.js';
import { dateSlips, joinSides } from './dating.js';
import { dayFrom } from './days.js';
import { whichColumns, whichDot, whichFixed, whichHidden, whichNoon, whichPair, whichUnit, whichZero } from './doubt.js';
import { bySide, fullOf, tablesIn } from './find.js';
import { gather, joinMidnight, joinMonths } from './merge.js';
import { learn } from './names.js';
import { nicksIn } from './nick.js';
import { settleMonths } from './month.js';
import { clock, isDawn } from './pair.js';
import { readPunches } from './punch.js';
import { namesFromSheets, crowd as newCrowd, settle, splitter } from './who.js';

const DAY = 1440;

export function readAll(files, { today = now(), answers = {} } = {}) {
  learn();
  learn(nicksIn(files));
  const crowd = newCrowd();
  const alike = new Map();
  const tables = files.flatMap((file, f) => tablesIn({ name: file.name ?? '', sheets: file.sheets ?? [] }, f, crowd, { ...answers, alike, today }));
  bySide(tables);
  const asks = [];
  const ask = x => x && asks.push(x);
  const { note, list: notes } = noting();
  tables.forEach((one) => {
    for (const x of [...one.t.slips, ...one.t.punches, ...one.t.totals, ...one.t.nameless]) {
      x.f = one.f;
      x.s = one.s;
      x.rows = one.also?.get(x.r) ?? (x.rows && [...x.rows].map(r => one.at?.[r] ?? r));
      x.line = x.r;
      x.r = one.at?.[x.r] ?? x.r;
    }
    one.full = fullOf(one.t);
  });
  ask(settleMonths(tables, { today, answer: answers.month }));
  namesFromSheets(crowd.all(), tables);
  const everyone = settle(crowd.all(), splitter(tables, answers, ask));

  const chosen = chooseTables(tables, { now: dayNumber(today), answer: answers.tables, note });
  const used = tables.filter(x => x.used || x.extra?.size);
  const pair = whichPair(used, answers.pair);
  const [fixed, hidden, zero, noon] = [[whichFixed, 'fixed'], [whichHidden, 'hidden'], [whichZero, 'zero'], [whichNoon, 'noon']].map(([which, key]) => which(used, answers[key]));
  [chosen.ask, pair, fixed.ask, hidden.ask, zero.ask, noon.ask, whichDot(used), whichUnit(used), whichColumns(used)].forEach(ask);

  const { mine, unread, bare } = sorted(used, everyone, hidden.value, note);
  const span = spanOf(used);
  used.some(x => x.lopsided) && mine.forEach((slips, person) => mine.set(person, joinSides(slips)));
  mine.forEach((slips, person) => slips.some(x => x.back) && mine.set(person, stepBack(slips, span.first, note)));
  const punches = readPunches([...alikeOf(used), bare], span, { answers, ask, note, strange: used.flatMap(x => x.t.strange ?? []) });
  for (const file of new Set(used.map(x => x.f))) {
    const same = used.filter(x => x.f === file);
    dateSlips(same.flatMap(x => x.mine).filter(x => x.sides.length || x.spans.length), same[0].group, span);
  }
  const people = [];
  const empty = [];
  const starts = [...new Set(used.map(x => x.span[0]))].filter(Number.isFinite).sort((a, b) => a - b);
  for (const [person, slips] of mine) {
    const list = [...punches.get(person)?.values() ?? [], ...daysOf(slips, { fixed: fixed.value, zero: zero.value, noon: noon.value, first: span.first, now: dayNumber(today) }, note)];
    const days = gather(list.sort((a, b) => a.n - b.n || startOf(a) - startOf(b)), span.first, note);
    joinMonths(days, starts, span.first);
    joinMidnight(days);
    edges(days, span, note);
    days.forEach(x => x.shifts.filter(y => y.in !== null && y.out !== null && y.out < y.in).forEach((y) => {
      y.out = null;
      note('order', x.slip ?? x.seen[0], '퇴근이 출근보다 앞섬');
    }));
    const made = [...days.values()].sort((a, b) => a.n - b.n).map(dayOut);
    made.length ? people.push({ key: person.key, name: person.name, id: person.id, dept: person.dept, days: made }) : person.name && person.refs.some(x => used.some(y => y.t.names.has(x))) && empty.push(person.name);
  }
  leftovers([...used, ...tables.filter(x => x.why === NAMELESS)], note);
  chosen.plan || people.forEach(x => x.days.forEach(y => y.date > today && y.shifts.length && note('future', { who: x, day: { n: dayNumber(y.date) }, f: y.at[0]?.[0], s: y.at[0]?.[1], r: y.at[0]?.[2] }, y.raw)));
  const dates = people.flatMap(x => [x.days[0].date, x.days[x.days.length - 1].date]).sort();
  const isRecord = people.some(x => x.days.some(y => y.shifts.length || y.only !== null)) || (people.length > 0 && used.some(x => x.used && x.block.cols.some(y => y.role === 'in' && y.group !== 'plan')));
  return {
    shape: isRecord ? chosen.plan ? 'plan' : 'record' : tables.some(x => x.kind === 'sums') ? 'sums' : 'none',
    people: isRecord ? people : [],
    empty,
    from: dates[0] ?? '',
    until: dates[dates.length - 1] ?? '',
    firm: tables.find(x => x.firm)?.firm ?? '',
    tables: tables.map(x => ({ id: x.id, file: x.file, sheet: x.sheet, title: x.title, top: x.at?.[x.block.top] ?? x.block.top, bottom: bottomOf(x), kind: x.free ? 'text' : x.kind, people: countPeople(x), days: x.days.size, used: x.used, why: x.used ? '' : x.why ?? '' })),
    columns: tables.flatMap(x => x.block.cols.filter(y => y.role || y.label || y.day).map(y => ({ table: x.id, col: y.c, label: y.label, role: roleOut(y) }))),
    asks: isRecord ? asks : asks.filter(x => ['tables', 'columns', 'hidden'].includes(x.key)),
    notes: notes(),
    unread,
  };
}
// 머리글이 쪽마다 되풀이되거나 시트로 나뉜 기록은 하나로 보고 짝짓는다
function alikeOf(used) {
  const lists = new Map();
  for (const x of used) {
    const key = `${x.f}|${x.block.cols.map(y => `${y.c}${y.label}`).join('|')}`;
    lists.has(key) || lists.set(key, []);
    x.kept.forEach(y => lists.get(key).push(y));
  }
  return [...lists.values()];
}
// 시트에서 이 표가 끝나는 줄. 달력은 하루가 여러 줄에 걸쳐 있다
function bottomOf({ at, also, block: { start, end } }) {
  return also ? Math.max(...at.slice(start, end + 1), ...[...also].filter(([r]) => r >= start && r <= end).flatMap(([, rows]) => rows)) : at?.[end] ?? end;
}
function startOf(x) {
  return x.shifts[0]?.in ?? x.shifts[0]?.out ?? 0;
}

// 셀 쪽지와 찍힌 것을 사람마다 나눈다. 날짜를 모르는 것, 숨긴 줄, 읽지 못한 칸은 따로 알린다
function sorted(used, everyone, hasHidden, note) {
  const mine = new Map(everyone.map(x => [x, []]));
  const [unread, bare] = [[], []];
  const loose = new Set(used.filter(x => x.block.axis && needsTurn(x)).map(x => `${x.f}|${x.s}`)); // 사람마다 표가 따로인 보고서는 한 사람이 그러면 모두 그렇다
  for (const one of used) {
    const isKept = (x) => {
      const text = x.raw ? x.raw.join(' | ') : clock(x.t);
      if (!x.day || x.day.n === null || x.day.lost) {
        text && note('dateless', x, text);
        return false;
      }
      if (!x.who?.person || (!one.used && !one.extra.has(keyOf(x.who, x.day.n)))) {
        return false;
      }
      x.hidden && !hasHidden && note('hidden', x, text);
      return !x.hidden || hasHidden;
    };
    const isLoose = (one.block.axis && loose.has(`${one.f}|${one.s}`)) || needsTurn(one);
    one.kept = one.t.punches.filter(isKept);
    one.mine = one.t.slips.filter(isKept);
    one.lopsided = used.length > 1 && one.mine.length > 0 && ['in', 'out'].some(k => one.mine.every(x => x.sides.every(y => y.side === k) && !x.spans.length)); // 출근만 있거나 퇴근만 있는 표
    for (const x of one.mine) {
      x.one = one;
      x.bad.forEach(y => (y.half ? note('half', x, y.v) : unread.push(unreadOf(x, y))));
      if (isLoose && x.bare.length) { // 이름표 없이 한 칸에 모두 적힌 시각은 찍힌 것으로 본다
        x.bare.forEach(y => bare.push({ who: x.who, day: x.day, t: y.t, mode: '', r: x.r, f: x.f, s: x.s, v: y.t }));
        x.bare = [];
      }
      mine.get(x.who.person).push(x);
    }
    one.kept.forEach(x => mine.get(x.who.person));
  }
  return { mine, unread, bare };
}
// '전일퇴근' 칸에 적힌 것은 그 사람의 앞날 가운데 퇴근이 비어 있는 날의 것이다. 주말을 건너뛴 표도 있다
function stepBack(slips, first, note) {
  const own = slips.filter(x => !x.back).sort((a, b) => b.day.n - a.day.n);
  const taken = new Set();
  return slips.filter((x) => {
    if (!x.back) {
      return true;
    }
    const open = own.find(y => y.day.n < x.day.n && x.day.n - y.day.n < 5);
    const isOpen = open && !taken.has(open) && open.sides.some(y => y.side === 'in') && !open.sides.some(y => y.side === 'out');
    const n = isOpen ? open.day.n : x.day.n - 1;
    if (n < first) {
      note('early', x, `${x.raw.join(' | ')} 퇴근`);
      x.sides = [];
      return false;
    }
    taken.add(open);
    x.day = { ...x.day, n };
    return true;
  });
}
// 이름표 없는 시각이 한 칸에 모두 적힌 표를 찍힌 것으로 볼지. 새벽 것이 앞에 있거나, 셋 넘게 들었거나, 밤에 찍히고 다음 날 아침에 찍힌 것이 이어지면 그렇다
function needsTurn(one) {
  const list = one.block.cross || one.block.cells.some(x => x.role === 'range') ? one.t.slips.filter(x => x.bare.length && x.day?.n !== null) : [];
  if (list.some(x => x.bare.length === 2 && x.bare[1].t < x.bare[0].t && x.bare[0].t > 300)) { // 새벽 퇴근을 출근한 날 칸에 적은 표
    return false;
  }
  const byDay = new Map(list.map(x => [`${x.who?.person?.order}|${x.day?.n}`, x.bare]));
  const nearby = (x, n) => byDay.get(`${x.who?.person?.order}|${x.day?.n + n}`);
  const night = list.filter(x => x.bare.length === 1 && x.bare[0].t >= 960 && nearby(x, 1)?.[0].t < 720);
  const isWide = all => all?.length > 1 && all[1].t - all[0].t > 780; // 아침과 밤에 찍혀 열세 시간이 넘는 날
  const isNight = night.some(x => isWide(nearby(x, 1)) || (nearby(x, 1).length === 1 && nearby(x, 1)[0].t + DAY - x.bare[0].t < 720)) || list.some(x => x.bare.length === 1 && x.bare[0].t < 720 && isWide(nearby(x, -1)));
  const isRough = list.filter(x => x.bare[0].t % 10).length * 2 > list.length; // 손으로 적은 것은 거의 딱 떨어진다
  const spans = new Map();
  list.filter(x => x.bare.length === 2).forEach(({ who, bare }) => {
    spans.has(who) || spans.set(who, []);
    spans.get(who).push(bare[1].t - bare[0].t);
  });
  const isLong = isRough && [...spans.values()].some(x => x.length > 1 && x.every(n => n > (x.length > 2 ? 840 : 870))); // 날마다 열네 시간을 넘게 일한 것보다는 밤 근무다
  return night.length > 1 || isNight || isLong || list.some(x => x.bare.length > 2 || x.bare[0].t < 300 || (x.bare.length > 1 && x.bare[1].t < x.bare[0].t));
}
// 기록이 놓인 첫날과 끝날. 표마다의 것은 one.span
function spanOf(used) {
  for (const one of used) {
    const list = [...one.t.days].filter(x => x.n !== null && !x.lost).map(x => x.n);
    one.span = list.reduce(([a, b], n) => [Math.min(a, n), Math.max(b, n)], [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]);
  }
  return { first: Math.min(...used.map(x => x.span[0])), last: Math.max(...used.map(x => x.span[1])) };
}
function daysOf(slips, ctx, note) {
  const mine = { ins: [], outs: [] };
  for (const x of slips) { // 언제 출근하고, 자정을 넘긴 퇴근이 몇 시쯤인지
    const at = side => x.sides.find(y => y.side === side && y.group === x.one.group)?.at.t ?? x.spans[0]?.[side === 'in' ? 'a' : 'b']?.t ?? (x.bare.length === 2 ? x.bare[side === 'in' ? 0 : 1].t : undefined);
    const [a, b] = [at('in'), at('out')];
    a !== undefined && mine.ins.push(a % DAY);
    a !== undefined && b !== undefined && a !== b && mine.outs.push({ t: b % DAY, crossed: b < a || b >= DAY });
  }
  const isLate = t => isDawn(t, mine, []);
  const ways = new Map();
  const wayOf = one => ways.get(one) ?? ways.set(one, { ...ctx, group: one.group, timeless: one.block.timeless, isDawn: isLate }).get(one);
  return slips.map(x => dayFrom(x, wayOf(x.one), note)).filter(Boolean);
}
// 첫날 새벽의 퇴근과 마지막 밤의 출근은 짝이 다른 달에 있다
function edges(days, { first, last }, note) {
  const [head, tail] = [days.get(first), days.get(last)];
  head?.lone && head.slip && head.shifts[0]?.in === null && note('early', head.slip, `${clock(head.shifts[0].out % DAY)} 퇴근`);
  const end = tail?.slip && tail.shifts[tail.shifts.length - 1];
  end && end.out === null && end.in >= 900 && note('late', tail.slip, `${clock(end.in % DAY)} 출근`);
}
