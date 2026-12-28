// 읽은 기록에 사람이 고친 것을 얹어 세고, 화면과 파일에 보일 것을 고른다
import { moveDay } from '../phone/core/day.js';
import { countDay, countPerson, isOff, stateOf } from './count.js';

const LONG = 16 * 60; // 이보다 길게 이어진 근무가 그 사람에게 드물면 짝을 잘못 지은 것일 수 있다
const NEAR = 1; // 파일에 적힌 근무시간과 견줄 때 봐주는 분. 8.97시간처럼 줄여 적은 것 때문이다
export const LOOKS = ['noout', 'noin', 'one', 'same', 'rest']; // 고치기 전에는 세지 않는 것
export const blank = date => ({ date, shifts: [], one: false, break: null, rest: [], away: [], gone: 0, only: null, told: null, word: '', off: false, marks: [], more: [], raw: '', at: [] });

// edit: { shifts, break, night, holiday, skip, sure }. 쉰 분을 적으면 파일의 것과 규칙보다 먼저다. sure 는 이상해 보여도 맞다고 한 날
export function edited(day, edit) {
  if (!edit) {
    return day;
  }
  const { shifts, break: rest, night, holiday, skip, sure } = edit;
  const touched = Object.entries(edit).some(([key, x]) => key !== 'sure' && x !== undefined && x !== false) || typeof holiday === 'boolean';
  return {
    ...day,
    ...sure ? { sure } : {},
    ...shifts ? { shifts, one: false, only: null } : {},
    ...rest === undefined || rest === null ? {} : { break: rest, rest: [], mine: true },
    ...night === undefined || night === null ? {} : { night },
    ...typeof holiday === 'boolean' ? { holiday } : {},
    ...skip ? { skip } : {},
    marks: touched ? [...day.marks, 'edited'] : day.marks,
  };
}

// '08:57' 과 '18:04' 를 그날의 분으로. 퇴근이 출근보다 이르면 다음 날이다. old: 고치기 전의 시각(24시간 근무나 자정 뒤의 출근을 지킨다)
export function shiftOf(from, to, old = { in: null, out: null }) {
  const read = text => (/^\d\d?:\d\d$/.test(text) ? Number(text.split(':')[0]) * 60 + Number(text.split(':')[1]) : null);
  const [a, b] = [read(from), read(to)];
  if (a !== null && b !== null && old.in !== null && old.out !== null && a === old.in % 1440 && b === old.out % 1440) {
    return old;
  }
  const start = a === null ? null : a + (old.in !== null && old.in >= 1440 && a < 720 ? 1440 : 0);
  if (b === null || start === null) {
    return { in: start, out: b };
  }
  const base = start - start % 1440;
  const day = b < start % 1440 || (b === start % 1440 && old.out - old.in >= 1440) ? 1440 : 0;
  return { in: start, out: base + b + day };
}

// 같은 이름이 둘이면 사번이나 부서를 붙인다
function labels(people) {
  const seen = new Map();
  people.forEach(x => seen.set(x.name, (seen.get(x.name) ?? 0) + 1));
  return people.map(x => (x.name && seen.get(x.name) === 1 ? x.name : [x.name, x.id || x.dept].filter(Boolean).join(' ') || '이름 없음'));
}

export const daysBetween = (from, until) => Math.round((Date.parse(until) - Date.parse(from)) / 864e5) + 1;

// 기록이 든 달들. days 는 그달에 기록이 있는 날짜의 수
export function monthsOf(people) {
  const all = new Map();
  people.forEach(x => x.days.forEach(({ date }) => all.set(date.slice(0, 7), (all.get(date.slice(0, 7)) ?? new Set()).add(date))));
  return Array.from(all, ([month, dates]) => ({ month, days: dates.size })).sort((a, b) => (a.month < b.month ? -1 : 1));
}
const whole = month => ({ from: `${month}-01`, until: `${month}-31` });

// 어느 날부터 어느 날까지 더할지. pick: '' 저절로, 'all' 모두, '2026-12' 그달, { from, until }
// 저절로 고를 때: 한 달을 넘지 않으면 모두(21일부터 20일까지처럼 달을 걸쳐 월급을 세는 곳), 넘으면 기록이 가장 많은 달
export function spanOf(book, months, pick = '') {
  if (typeof pick === 'object') {
    return pick;
  }
  if (/^\d{4}-\d\d$/.test(pick) && months.some(x => x.month === pick)) {
    return whole(pick);
  }
  const all = { from: book.from, until: book.until };
  if (pick === 'all' || months.length < 2) {
    return all;
  }
  const best = months.reduce((a, b) => (b.days >= a.days ? b : a));
  const rest = months.reduce((n, x) => n + x.days, 0) - best.days;
  return daysBetween(book.from, book.until) <= 31 && rest > 2 ? all : whole(best.month);
}

// 다시 볼 날. look 은 고치기 전에는 세지 않는 것, 나머지는 세었지만 이상한 것
function troubles(person, within) {
  const { days } = person;
  const longs = days.filter(x => x.stay >= LONG).length;
  const usual = longs > 1 && longs * 3 > days.filter(x => x.stay).length; // 하루 걸러 24시간 일하는 분
  return days.flatMap((x, i) => {
    const before = days[i - 1];
    const crossed = before?.date === moveDay(x.date, -1) && before.state === 'ok' && x.read.shifts.length > 0 && x.read.shifts[0].in !== null && before.read.shifts[before.read.shifts.length - 1].out - 1440 > x.read.shifts[0].in;
    const what = x.look || (crossed ? 'cross' : x.stay >= LONG && !usual ? 'long' : '');
    return what && within(x.date) && !x.read.sure ? [{ key: person.key, label: person.label, date: x.date, what, day: x }] : [];
  });
}

// book: 읽은 것. edits: { 사람: { 날짜: 고친 것 } }. pick: 더할 날
export function reckon({ book, rules, edits = {}, pick = '' }) {
  const names = labels(book.people);
  const all = book.people.map((x, i) => {
    const mine = edits[x.key] ?? {};
    const had = new Set(x.days.map(y => y.date));
    const added = Object.keys(mine).filter(date => mine[date].shifts && !had.has(date)).map(blank);
    return { ...x, label: names[i], days: [...x.days, ...added].sort((a, b) => (a.date < b.date ? -1 : 1)).map(y => edited(y, mine[y.date])) };
  });
  const months = monthsOf(all);
  const dates = all.flatMap(x => x.days.map(y => y.date)).sort(); // 더한 날이 파일의 끝날보다 뒤일 수도 있다
  const span = spanOf({ from: dates[0] ?? book.from, until: dates[dates.length - 1] ?? book.until }, months, pick);
  const people = all.map((x) => {
    const { days, weeks, sum, within } = countPerson(x.days, rules, span);
    const out = { ...x, days: days.map((y, i) => ({ ...y, read: x.days[i] })), weeks, sum };
    return { ...out, shown: out.days.filter(y => within(y.date)), troubles: troubles(out, within) };
  });
  // 찍힌 차례로 나온 이름은 뜻이 없다. 사번이 모두 있으면 사번 차례로 놓는다
  book.tables?.some(x => x.used && x.kind === 'punch') && people.every(x => x.id) && people.sort((a, b) => a.id.localeCompare(b.id, 'ko', { numeric: true }));
  const total = key => people.reduce((n, x) => n + x.sum[key], 0);
  const shown = people.flatMap(x => x.shown);
  const isTold = y => y.read.told !== null && y.read.told !== undefined && y.state === 'ok' && !y.look;
  return {
    people,
    months,
    span,
    troubles: people.flatMap(x => x.troubles),
    sum: Object.fromEntries(['came', 'look', 'worked', 'rest', 'away', 'early', 'late', 'night', 'over8', 'over40', 'over', 'off8', 'offMore', 'sway'].map(key => [key, total(key)])),
    ruled: shown.filter(x => x.by === 'rule' && x.rest).reduce((n, x) => n + x.rest, 0), // 규칙으로 뺀 분
    guessed: shown.filter(x => x.guess).length, // 쉰 시각을 몰라 밤 시간이 길게 나온 날
    crossed: shown.filter(x => x.crosses).length, // 자정을 넘기며 휴일이 바뀐 날
    only: shown.filter(x => x.state === 'only').length,
    told: shown.filter(isTold).length,
    differ: people.flatMap(x => x.shown.filter(y => isTold(y) && Math.abs(y.read.told - y.worked) > NEAR).map(y => ({ key: x.key, label: x.label, date: y.date, told: y.read.told, worked: y.worked }))),
    before: missing(book, span, rules),
  };
}

// 첫 주의 앞날이 기록에 없으면 그 주의 40시간을 다 세지 못한 것이다
function missing(book, span, rules) {
  const from = book.from > span.from ? book.from : span.from;
  const start = weekStart(from, rules.start);
  return from && start < book.from && book.from <= moveDay(start, 6) ? { from: start, until: moveDay(book.from, -1) } : null;
}
function weekStart(date, start) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return moveDay(date, -((day - start + 7) % 7));
}

// 파일에 셈해 둔 근무시간이 있으면 어떤 규칙으로 쉬는 시간을 뺐는지 맞춰 본다. 열에 아홉이 같아야 그렇다고 한다
const STEPS = [[[240, 30], [480, 60]], [[270, 30], [540, 60]], [[240, 30], [540, 60]], [[480, 60]], [[540, 60]], [[360, 60]], [[300, 60]], [[240, 60]]];
const CLOCKS = [[[720, 780]], [[780, 840]], [[720, 780], [1080, 1110]], [[720, 780], [1080, 1140]]];
export function guessRest(book, rules) {
  const days = book.people.flatMap(x => x.days).filter(x => x.told !== null && x.told !== undefined && stateOf(x) === 'ok' && x.break === null && !x.rest.length);
  if (days.length < 5) {
    return null;
  }
  const cuts = new Map();
  days.forEach((x) => {
    const n = countDay(x, { ...rules, rest: 'none' }).worked - x.told;
    n > 0 && cuts.set(n, (cuts.get(n) ?? 0) + 1);
  });
  const usual = Array.from(cuts).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => ({ rest: 'each', each: n }));
  const tries = [{ rest: 'none' }, ...STEPS.map(steps => ({ rest: 'stay', steps })), ...usual, ...CLOCKS.map(at => ({ rest: 'clock', at }))];
  const scored = tries.map((some) => {
    const rule = { ...rules, ...some };
    return {
      some,
      fit: days.filter((x) => {
        const got = countDay(x, rule);
        return !got.look && Math.abs(got.worked - x.told) <= NEAR;
      }).length,
    };
  });
  const best = scored.reduce((a, b) => (b.fit > a.fit ? b : a));
  return best.fit >= days.length * 0.9 ? { ...best, all: days.length } : null;
}

// 이름을 적은 차례대로 줄을 세운다. 급여대장에 붙일 때 쓴다. 못 찾은 이름은 빈 줄로 둔다
export function inOrder(people, text) {
  const bare = x => String(x).normalize('NFC').replace(/\s+/g, '').toLowerCase();
  const names = text.split(/\r?\n/).map(x => x.split('\t')[0].trim());
  while (names.length && !names[names.length - 1]) {
    names.pop();
  }
  const lines = names.map((name) => {
    const fits = name ? people.filter(x => bare(x.name) === bare(name) || bare(x.label) === bare(name) || (x.id && bare(x.id) === bare(name))) : [];
    return { name, person: fits.length === 1 ? fits[0] : null, many: fits.length > 1 };
  });
  const used = new Set(lines.map(x => x.person).filter(Boolean));
  return { lines, left: people.filter(x => !used.has(x)), lost: lines.filter(x => x.name && !x.person) };
}
export { isOff };
