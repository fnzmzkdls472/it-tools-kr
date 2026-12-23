// 근무표의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다.
import { date, isDay, moveDay, parts } from '../core/day.js';

export const MAX = { shop: 20, name: 10, shift: 6, note: 150 };
export const MANY = { people: 30, shifts: 8 };
export const OFF = 'off';
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const OWN = /^(\d\d:\d\d)-(\d\d:\d\d)(?:\/(\d{1,3}))?$/; // 그날만 다른 시간. '10:00-14:30/30' 은 쉬는 시간이 30분이다
const DAY = 1440;

// people: { id, name, gone } 그만둔 사람은 지우지 않고 gone 으로 둔다. 그래야 지난 근무표에 그대로 남는다
// shifts: { id, name, from, to, rest(쉬는 시간, 분), color, old } 시간은 안 적어도 된다
//         old 가 비어 있지 않으면 이제 쓰지 않는 근무다. 시간을 고친 것이면 지금 근무의 id, 지운 것이면 'x'
// days: { '2026-12-28': { 사람 id: 값 } } 값은 근무 id 나 OFF 나 그날만 다른 시간이다. 비어 있으면 적지 않는다
// notes: { 그 주의 첫날: 그림 아래에 넣을 말 }, sent: { 그 주의 첫날: { day: 보낸 날, saved, mark: 보낼 때의 표 } }
export function empty() {
  return { shop: '', first: 1, hours: false, foot: true, people: [], shifts: [], days: {}, notes: {}, sent: {} };
}

let made = 0;
export const newId = () => [Date.now(), made++, Math.floor(Math.random() * 1e6)].map(n => n.toString(36)).join('-');

// ---- 주. first 는 한 주가 시작하는 요일(0 일요일, 1 월요일)
const dayOfWeek = day => new Date(`${day}T00:00:00Z`).getUTCDay();
export const weekOf = (day, first) => moveDay(day, -((dayOfWeek(day) - first + 7) % 7));
export const daysOf = from => Array.from({ length: 7 }, (_, i) => moveDay(from, i));

// 그 달의 며칠이 든 주인지로 부른다. '12월 28일~1월 3일', 같은 달이면 '1월 4일~10일'
export function weekName(from) {
  const [, m, d] = parts(from);
  const [, n, e] = parts(moveDay(from, 6));
  return `${m}월 ${d}일~${n === m ? '' : `${n}월 `}${e}일`;
}

// ---- 시간
export const isTime = text => TIME.test(text);
function at(text) {
  const [h, m] = text.split(':').map(Number);
  return h * 60 + m;
}

// 일하는 시간(분). 끝이 시작보다 이르면 다음 날에 끝난다. 쉬는 시간은 뺀다
export function minutes({ from, to, rest = 0 }) {
  return from && to ? Math.max(0, (at(to) - at(from) + DAY) % DAY - rest) : 0;
}

export function hoursText(n) {
  const [h, m] = [Math.floor(n / 60), n % 60];
  return [h && `${h}시간`, m && `${m}분`].filter(Boolean).join(' ') || '0시간';
}

// '9~15시', 분이 있으면 '9:30~15:00'. 밤 12시에 끝나는 것은 24시라고 적는다
export function timeText({ from = '', to = '' }) {
  if (!from || !to) {
    return '';
  }
  const both = [from, to].map((text, i) => {
    const [h, m] = text.split(':');
    return [i && text === '00:00' ? 24 : Number(h), m];
  });
  return both.every(([, m]) => m === '00')
    ? `${both[0][0]}~${both[1][0]}시`
    : both.map(([h, m]) => `${h}:${m}`).join('~');
}

export const ownCell = ({ from, to, rest }) => `${from}-${to}${rest ? `/${rest}` : ''}`;

// 칸에 적힌 값을 풀어 준다. { name, from, to, rest, color } 나 { off: true, name: '휴무' }. 빈 칸은 null
export function read(data, cell) {
  if (!cell) {
    return null;
  }
  if (cell === OFF) {
    return { off: true, name: '휴무' };
  }
  const [, from, to, rest] = cell.match(OWN) ?? [];
  return from ? { name: '', from, to, rest: Number(rest ?? 0) } : data.shifts.find(({ id }) => id === cell) ?? null;
}

// ---- 한 주의 표
export const isUsed = shift => !shift.old;
export const working = data => data.people.filter(({ gone }) => !gone);
const cellOf = (data, day, id) => data.days[day]?.[id] ?? '';

// rows: 사람마다 { person, cells: 칸 일곱, minutes: 모두 몇 분, count: 며칠 }. 그만둔 사람은 그 주에 적은 것이 있을 때만 나온다
// shifts: 지금 쓰는 근무와 그 주에 쓴 옛 근무. 근무마다 counts 에 날마다 몇 명인지가 있다
// own: 그날만 다른 시간으로 적은 칸이 있는지, some: 하나라도 적었는지
export function week(data, from) {
  const days = daysOf(from);
  const rows = data.people
    .map(person => ({ person, cells: days.map(day => cellOf(data, day, person.id)) }))
    .filter(({ person, cells }) => !person.gone || cells.some(Boolean))
    .map((row) => {
      const shifts = row.cells.map(cell => read(data, cell)).filter(shift => shift && !shift.off);
      return { ...row, minutes: shifts.reduce((sum, shift) => sum + minutes(shift), 0), count: shifts.length };
    });
  const all = rows.flatMap(({ cells }) => cells).filter(Boolean);
  // 시간을 고친 근무는 지난주에 옛 근무로 남아 있다. 그 주에는 옛 근무만, 지금 근무의 자리에 보여 준다
  const order = new Map(data.shifts.map(({ id }, i) => [id, i]));
  const place = ({ id, old }) => order.get(old) ?? order.get(id);
  const replaced = data.shifts.filter(({ id }) => all.includes(id)).map(({ old }) => old);
  const shifts = data.shifts
    .filter(shift => all.includes(shift.id) || (isUsed(shift) && !replaced.includes(shift.id)))
    .sort((a, b) => place(a) - place(b))
    .map(shift => ({ ...shift, counts: days.map((_, i) => rows.filter(({ cells }) => cells[i] === shift.id).length) }));
  return { from, days, rows, shifts, own: all.some(cell => OWN.test(cell)), some: all.length > 0 };
}

// 보낸 뒤에 고쳤는지 보려고, 그 주의 표에 보이는 것을 글 하나로 적는다
export function markOf(data, from) {
  const seen = (cell) => {
    const shift = read(data, cell);
    return shift ? `${shift.name} ${timeText(shift)}`.trim() : '';
  };
  return JSON.stringify([week(data, from).rows.map(({ person, cells }) => [person.name, ...cells.map(seen)]), data.notes[from] ?? '']);
}

// 앞서 적은 주 가운데 가장 가까운 주의 첫날. 없으면 ''
export function lastWeek(data, from) {
  const day = Object.keys(data.days).filter(day => day < from && Object.values(data.days[day]).some(Boolean)).sort().pop();
  return day ? weekOf(day, data.first) : '';
}

// 사람마다 그동안 일한 시간과 날. from 부터 to 까지
export function total(data, from, to) {
  const sums = new Map(data.people.map(person => [person.id, { person, minutes: 0, count: 0, blank: 0 }]));
  for (const [day, cells] of Object.entries(data.days)) {
    for (const [id, cell] of day >= from && day <= to ? Object.entries(cells) : []) {
      const [sum, shift] = [sums.get(id), read(data, cell)];
      if (sum && shift && !shift.off) {
        sum.count++;
        sum.minutes += minutes(shift);
        sum.blank += shift.from ? 0 : 1; // 시간을 적지 않은 근무
      }
    }
  }
  return [...sums.values()].filter(({ person, count }) => !person.gone || count > 0);
}

export const monthDays = month => [`${month}-01`, date(...parts(month).map((n, i) => n + i), 0)];

// ---- 고치기. data 를 바로 고친다
export function put(data, day, id, cell) {
  const { [id]: _, ...rest } = data.days[day] ?? {};
  const next = cell ? { ...rest, [id]: cell } : rest;
  if (Object.keys(next).length) {
    data.days[day] = next;
  }
  else {
    delete data.days[day];
  }
}

// 앞의 주를 그대로 옮겨 적는다. 그 뒤에 시간을 고친 근무는 고친 것으로 들어가고, 지운 근무와 그만둔 사람은 뺀다
export function copyWeek(data, from, to) {
  daysOf(from).forEach((day, i) => {
    for (const { id } of working(data)) {
      const cell = cellOf(data, day, id);
      const shift = data.shifts.find(one => one.id === cell);
      const now = shift?.old ? data.shifts.find(one => one.id === shift.old && isUsed(one))?.id : cell;
      put(data, moveDay(to, i), id, now ?? '');
    }
  });
}

// 그 주에 적은 칸과 알릴 말, 보낸 기록을 지운다
export function clearWeek(data, from) {
  daysOf(from).forEach(day => delete data.days[day]);
  delete data.notes[from];
  delete data.sent[from];
}

// 한 주가 시작하는 요일을 바꾼다. 적어 둔 말은 그 날이 든 주로 옮긴다
export function setFirst(data, first) {
  data.first = first;
  data.notes = Object.fromEntries(Object.entries(data.notes).map(([from, note]) => [weekOf(from, first), note]));
  data.sent = {};
}

// 새 근무의 색. 지금 쓰는 근무가 쓰지 않는 첫 번째 색
export function newColor(data) {
  const used = data.shifts.filter(isUsed).map(({ color }) => color);
  return Array.from({ length: MANY.shifts }, (_, i) => i).find(i => !used.includes(i)) ?? 0;
}

// 근무를 고친다. 시간이 달라졌으면 since 앞의 날에는 옛 시간이 남는다. 그래야 지난 시간 합계가 달라지지 않는다
export function editShift(data, id, next, since) {
  const shift = data.shifts.find(one => one.id === id);
  const past = Object.keys(data.days).filter(day => day < since && Object.values(data.days[day]).includes(id));
  if (past.length && ['from', 'to', 'rest'].some(key => shift[key] !== next[key])) {
    const old = { ...shift, id: newId(), old: id };
    data.shifts.push(old);
    for (const day of past) {
      data.days[day] = Object.fromEntries(Object.entries(data.days[day]).map(([who, cell]) => [who, cell === id ? old.id : cell]));
    }
  }
  Object.assign(shift, next);
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 못 읽는 것은 뺀다
// 그만둔 사람과 옛 근무는 근무표 어디에도 남아 있지 않으면 이름까지 지운다
export function clean(raw) {
  const text = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object' && typeof y.id === 'string') : []);
  const pairs = x => Object.entries(Object(x)).filter(([day]) => isDay(day));
  const people = list(raw.people).map(({ id, name, gone }) => ({ id, name: text(name, MAX.name).trim() || '이름 없음', gone: gone === true }));
  const shifts = list(raw.shifts).map(({ id, name, from, to, rest, color, old }) => {
    const both = isTime(from) && isTime(to);
    return {
      id,
      name: text(name, MAX.shift).trim() || '근무',
      from: both ? from : '',
      to: both ? to : '',
      rest: Number.isInteger(rest) && rest >= 0 && rest < 1000 ? rest : 0,
      color: Number.isInteger(color) && color >= 0 && color < MANY.shifts ? color : 0,
      old: text(old, 40),
    };
  });
  const who = new Set(people.map(({ id }) => id));
  const known = new Set(shifts.map(({ id }) => id));
  const isCell = cell => typeof cell === 'string' && (cell === OFF || known.has(cell) || (OWN.test(cell) && cell.split(/[-/]/).slice(0, 2).every(isTime)));
  const days = Object.fromEntries(pairs(raw.days)
    .map(([day, cells]) => [day, Object.fromEntries(Object.entries(Object(cells)).filter(([id, cell]) => who.has(id) && isCell(cell)))])
    .filter(([, cells]) => Object.keys(cells).length));
  const left = new Set(Object.values(days).flatMap(cells => Object.entries(cells).flat()));
  return {
    shop: text(raw.shop, MAX.shop),
    first: raw.first === 0 ? 0 : 1,
    hours: raw.hours === true,
    foot: raw.foot !== false,
    people: people.filter(({ id, gone }) => !gone || left.has(id)),
    shifts: shifts.filter(({ id, old }) => !old || left.has(id)),
    days,
    notes: Object.fromEntries(pairs(raw.notes).map(([day, note]) => [day, text(note, MAX.note)]).filter(([, note]) => note)),
    sent: Object.fromEntries(pairs(raw.sent).filter(([, one]) => isDay(one?.day)).map(([from, { day, saved, mark }]) => [from, { day, saved: saved === true, mark: text(mark, 20000) }])),
  };
}
