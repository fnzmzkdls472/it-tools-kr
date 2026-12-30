// 휴대폰 근무표에 적은 근무를 급여대장의 달력으로 옮기는 셈. 근무표의 자료는 schedule/model.js 의 모양이다. 화면은 모른다
// 근무표를 적은 주는 근무표에 있는 대로 나온 것으로 보고, 아무도 적지 않은 주는 건드리지 않는다
// 달력에 손으로 고친 날(결근, 연차, 다른 시간)은 근무표보다 나중에 안 것이라 그대로 둔다. 옮긴 날에는 plan 이라고 표시해 두어서, 근무표를 고치고 다시 가져오면 그날만 바뀐다
import { moveDay, moveMonth } from '../core/day.js';
import { HOLIDAYS } from '../core/holidays.js';
import { leastWage } from '../../wage/month.js';
import { clean as cleanPlan, minutes, read, weekOf } from '../schedule/model.js';
import { FIRST, LAST, MANY, MAX, at, crowd, entryOf, isIn, join, lastDay, newId, newPerson, newTerms, reckon, setEntry, usualCut, working } from './model.js';

export const KEY = 'too-liz.schedule'; // 근무표가 저장되는 이름
export const NEW = 'new'; // 급여대장에 새로 적기

const DAY = 1440;
const add = list => list.reduce((a, b) => a + b, 0);
const same = (a, b) => a?.kind === b?.kind && a?.minutes === b?.minutes;
const plain = ({ name }) => name.replace(/\s/g, '');
const nth = day => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 은 월요일, 6 은 일요일
function works(plan, day, id) {
  const shift = read(plan, plan.days[day]?.[id]);
  return Boolean(shift && !shift.off);
}

// 이 휴대폰에 저장된 근무표나, 근무표에서 보관한 글을 읽는다. 근무표가 아니거나 적은 사람이 없으면 null
export function planOf(text) {
  try {
    const { app = KEY, data } = JSON.parse(text.slice(Math.max(0, text.indexOf('{'))));
    const plan = cleanPlan(Object(data));
    return app === KEY && plan.people.length ? plan : null;
  }
  catch {
    return null;
  }
}

// 근무를 적은 달들. 급여대장에 적을 수 있는 달만
export function monthsOf(plan) {
  return [...new Set(Object.keys(plan.days).filter(day => plan.people.some(({ id }) => works(plan, day, id))).map(day => day.slice(0, 7)))]
    .filter(month => month >= FIRST && month <= LAST)
    .sort();
}

// 밤 10시부터 다음 날 아침 6시까지에 걸친 분. 언제 쉬는지는 근무표에 없어서, 밤이 아닌 때에 먼저 쉰 것으로 본다
export function nightOf({ from, to, rest = 0 }) {
  const [start, stop] = [from, to].map((text) => {
    const [h, m] = text.split(':').map(Number);
    return h * 60 + m;
  });
  const end = stop > start ? stop : stop + DAY;
  const night = add([-1, 0, 1].map(k => Math.max(0, Math.min(end, k * DAY + 1800) - Math.max(start, k * DAY + 1320)))); // 22시는 1320분, 다음 날 6시는 1800분
  return Math.max(0, night - Math.max(0, rest - (end - start - night)));
}

// 그달에 근무가 있는 분들. days 는 날짜 → { minutes, night } 이고, 쉬는 날은 0, 시간을 적지 않은 근무는 NaN 이다
// 달을 걸친 첫 주는 앞달의 날도 넣는다. 아무도 적지 않은 주의 날은 days 에 없고, 따로 gaps 로 준다. blank 는 그 주들의 첫날이다
// since: 다른 분들의 근무만 있다가 이달 중간에 처음 나온 분이면 그날
export function dutiesOf(plan, month) {
  const [first, last] = [`${month}-01`, lastDay(month)];
  const days = [];
  for (let day = weekOf(first, 1); day <= last; day = moveDay(day, 1)) {
    days.push(day);
  }
  const all = Object.keys(plan.days).sort();
  const written = new Set(all.map(day => weekOf(day, plan.first)));
  const isWritten = day => written.has(weekOf(day, plan.first));
  const duties = plan.people.map(({ id, name, gone }) => {
    const list = new Map(days.filter(isWritten).map((day) => {
      const shift = read(plan, plan.days[day]?.[id]);
      const timed = works(plan, day, id) && shift.from;
      return [day, { minutes: works(plan, day, id) ? (timed && minutes(shift)) || Number.NaN : 0, night: timed ? nightOf(shift) : 0 }];
    }));
    const some = [...list].filter(([day, x]) => day >= first && x.minutes !== 0).map(([, x]) => x.minutes);
    const start = all.find(day => works(plan, day, id)) ?? '';
    return { id, name, gone, days: list, count: some.length, sum: add(some.filter(Boolean)), since: start > first && start <= last && all[0] < weekOf(start, plan.first) ? start : '' };
  });
  const gaps = days.filter(day => !isWritten(day));
  return { duties: duties.filter(x => x.count), gaps, blank: [...new Set(gaps.filter(day => day >= first).map(day => weekOf(day, plan.first)))] };
}

// 근무표의 번호 → 급여대장의 번호. 전에 짝지은 분이 먼저이고, 다음은 이름이 같은 분, 그다음은 성을 빼고 적은 이름(민수와 김민수)이다
// 그렇게 볼 수 있는 분이 양쪽에 한 분씩일 때만 짝짓는다. 못 찾으면 ''
export function pair({ people }, plan, duties, month) {
  const pairs = new Map(duties.map(duty => [duty.id, people.find(one => one.plan === duty.id)?.id ?? '']));
  const isFree = one => plain(one) && !plan.people.some(({ id }) => id === one.plan) && ![...pairs.values()].includes(one.id); // 다른 분과 짝지어 둔 분은 이름이 같아도 뺀다
  const tail = (a, b) => a !== b && Math.min(a.length, b.length) > 1 && (a.endsWith(b) || b.endsWith(a));
  for (const alike of [(a, b) => a === b, tail]) {
    const [left, free] = [duties.filter(duty => !pairs.get(duty.id)), people.filter(isFree)];
    const found = left.map((duty) => {
      const all = free.filter(one => alike(plain(one), plain(duty)));
      const now = all.filter(one => isIn(one, month));
      return [duty.id, now.length ? now : all];
    });
    found.filter(([, some]) => some.length === 1 && found.filter(([, others]) => others.includes(some[0])).length === 1).forEach(([id, [one]]) => pairs.set(id, one.id));
  }
  return pairs;
}

// 한 분의 달력을 근무표에 맞춘다. 그달에 다니지 않은 분이면 다닌 것으로 고친다. over: 손으로 고친 날도 근무표대로 바꿀지
// kept: 손으로 고쳐 두어서 그대로 둔 날 { day, mark }, out: 다니지 않은 때라 넣지 않은 날, lacks: 시간을 몰라 넣지 못한 날, usual: 시간을 몰라 정한 대로 둔 날
// night: 밤에 일한 분, changed: 그달에서 달라진 날 수, moved: 달을 걸친 첫 주까지 보아 달라진 것이 있는지
export function fit(data, person, month, { days }, over = false) {
  const was = isIn(person, month) ? person : { ...person, ...join(person, month) };
  const early = !isIn(was, moveMonth(month, -1)); // 앞달에는 없던 분이다. 달을 걸친 첫 주의 앞달 날들도 넣어야 그 주의 주휴수당을 맞게 센다
  const [marks, own] = [{ ...was.marks }, { ...was.own }];
  const found = { kept: [], out: [], lacks: [], usual: [], night: 0, changed: 0, moved: false };
  for (const { day, here, mine, work } of reckon(data, was, month, { marks: {} }).sums.weeks.flatMap(x => x.days)) {
    const duty = days.get(day);
    if (!duty || !(mine || (early && day < month))) {
      continue;
    }
    const note = (key, one = day) => mine && found[key].push(one);
    const unknown = Number.isNaN(duty.minutes);
    const old = marks[day];
    const shown = old ? old.minutes ?? 0 : work; // 지금 달력에 있는 시간
    if (!here) {
      duty.minutes !== 0 && note('out');
      continue;
    }
    if ((old ? !old.plan : own[day]) && (!over || unknown)) {
      const alike = unknown ? shown > 0 : duty.minutes === shown && !['gone', 'paid'].includes(old?.kind);
      !alike && note('kept', { day, mark: old });
      found.night += mine ? Math.min(duty.night, shown) : 0;
      continue;
    }
    if (unknown) {
      note(work ? 'usual' : 'lacks');
    }
    if (unknown && !work) {
      continue;
    }
    const next = unknown || duty.minutes === work ? undefined : duty.minutes ? { kind: 'work', minutes: duty.minutes, plan: true } : { kind: 'off', plan: true };
    delete own[day];
    found.night += mine ? duty.night : 0;
    if (!same(old, next)) {
      found.changed += mine ? 1 : 0;
      found.moved = true;
      next ? marks[day] = next : delete marks[day];
    }
  }
  return { ...found, person: { ...was, marks, own } };
}

// 근무표에만 있는 분을 새로 적는다. 두 주 넘게 적었고 거의 같은 요일에 같은 시간 나왔으면 그것을 약속으로 적는다(빨간 날은 보지 않는다)
// 아니면 요일을 정하지 않은 분으로 적는다. 어느 쪽이든 그달의 시간은 근무표와 똑같다. first: 처음 나온 날
export function hire({ id, name, days }, month, first = '') {
  const list = [...days].filter(([day]) => day >= first).map(([day, { minutes }]) => ({ day, minutes, n: nth(day) }));
  const seen = list.filter(({ day }) => !HOLIDAYS[day]);
  const byDay = Array.from({ length: 7 }, (_, k) => seen.filter(({ n }) => n === k).map(x => x.minutes));
  const many = (all, x) => all.filter(y => y === x).length;
  const often = byDay.map(all => all.reduce((best, x) => (many(all, x) > many(all, best) ? x : best), 0));
  const misses = add(byDay.map((all, k) => all.length - many(all, often[k])));
  const steady = list.length >= 14 && add(often) > 0 && misses * 5 <= seen.filter(({ minutes }) => minutes !== 0).length;
  const hours = often.map(x => (steady ? x : 0));
  const inMonth = list.filter(({ day }) => day >= month);
  const cut = usualCut(steady ? hours : [add(inMonth.map(x => x.minutes || 0)) * 7 / inMonth.length]); // 요일을 정하지 않았으면 한 주 평균으로 본다
  return newPerson({ name: name.slice(0, MAX.name), plan: id, first, terms: [{ ...newTerms(month), hours, cut }] });
}

// 근무표와 급여대장을 나란히 본다. 근무표의 번호마다: picks 급여대장의 번호나 NEW 나 ''(가져오지 않음), pays 새로 적는 분의 시급
// firsts 는 since 를 처음 나온 날로 적을지, overs 는 손으로 고친 날도 바꿀지. usual: 아무도 적지 않은 주에 새로 적는 분이 같은 요일에 나왔다고 볼지, 안 나왔다고 볼지. ids 는 새로 적는 분의 번호이고, 화면을 다시 그려도 같은 분이도록 부른 쪽이 갖고 있는다
// most: 한 달에 몇 분까지 적을 수 있는지. 고르지 않은 분이 넘치면 가져오지 않는 것으로 두고 full 을 붙인다
// rows 의 to 가 undefined 면 누구에게 넣을지 정하지 못한 분이다. gap: 새로 적는 분이고 usual 에 따라 급여가 달라지는지. idle: 근무표에 이름은 있는데 그달 근무가 하나도 없는 분
export function compare(data, plan, month, { picks = {}, pays = {}, firsts = {}, overs = {}, usual = false, ids = {}, most = MANY.people } = {}) {
  const { duties, gaps, blank } = dutiesOf(plan, month);
  const pairs = pair(data, plan, duties, month);
  const guess = id => (data.aside.includes(id) ? '' : pairs.get(id));
  const held = new Set(duties.map(({ id }) => picks[id] ?? guess(id)));
  const known = one => plan.people.some(x => x.id === one.plan || plain(x) === plain(one)); // 근무표에도 이름이 있는 분
  const left = working(data, month).some(one => !held.has(one.id) && !known(one)); // 짝이 없는 분이 남아 있으면, 모르는 이름이 그분일 수 있다
  const { five } = at(data.rules, month);
  const [taken, came] = [new Set(), []];

  const rowOf = (duty) => {
    const to = picks[duty.id] ?? (guess(duty.id) || (data.aside.includes(duty.id) ? '' : left ? undefined : NEW));
    const old = data.people.find(one => one.id === to && !taken.has(one.id)); // 두 분을 한 분에게 넣으면 앞의 것이 사라진다
    if (!old && to !== NEW) {
      return { duty, to: to === '' ? '' : undefined };
    }
    old && taken.add(old.id);
    if (old && at(old.terms, month).way === 'sum') {
      return { duty, to, old, fixed: true, person: { ...old, plan: duty.id } }; // 금액을 직접 적는 분에게는 달력이 없다
    }
    const first = !old && (firsts[duty.id] ?? true) ? duty.since : '';
    const made = old ?? hire(duty, month, first);
    const base = old ?? { ...made, id: ids[duty.id] ??= newId(), terms: [{ ...made.terms[0], pay: pays[duty.id] ?? leastWage(month) }] };
    const days = old || usual ? duty.days : new Map([...duty.days, ...gaps.map(day => [day, { minutes: 0, night: 0 }])]);
    const { person, night: dark, moved, ...found } = fit(data, base, month, { days }, overs[duty.id]);
    const fresh = !old || !isIn(old, month); // 그달에 새로 들어가는 분
    if (fresh && !(duty.id in picks) && crowd(data, ...came, person) > most) {
      return { duty, to: '', full: true };
    }
    fresh && came.push(person);
    const entry = entryOf(data, base.id, month);
    const typed = entry.night !== entry.planned && !overs[duty.id]; // 밤에 일한 시간을 손으로 적어 두었다
    const night = five && !typed ? dark : entry.night;
    return {
      duty,
      to,
      old,
      ...found,
      fresh,
      first,
      gap: !old && gaps.some(day => day >= month && day >= first && base.terms[0].hours[nth(day)] > 0),
      person: { ...person, plan: duty.id },
      entry,
      night,
      dark: five && typed && dark !== night ? dark : undefined, // 근무표로는 이만큼인데 손으로 적은 것을 그대로 두었다
      put: five && !typed && (night !== entry.night || night !== entry.planned),
      before: fresh ? null : reckon(data, old, month),
      now: reckon(data, person, month, { night }),
      differs: fresh || moved || night !== entry.night,
    };
  };
  const isPicked = ({ id }) => id in picks;
  const done = new Map([...duties.filter(isPicked), ...duties.filter(x => !isPicked(x))].map(duty => [duty.id, rowOf(duty)])); // 직접 고른 것이 먼저다
  const rows = duties.map(({ id }) => done.get(id));

  const idle = working(data, month).filter(one => duties.length && !taken.has(one.id) && known(one) && reckon(data, one, month).sums.work > 0);
  return { rows, blank, idle };
}

// 고른 대로 자료에 적는다. 짝과, 가져오지 않기로 한 분도 적어 두어서 다음 달에는 묻지 않는다
export function putAll(data, rows, month) {
  const some = rows.filter(x => x.person);
  const next = new Map(some.map(({ person }) => [person.id, person]));
  const chosen = new Set(rows.filter(x => x.to !== undefined && !x.full).map(({ duty }) => duty.id));
  const known = new Set(data.people.map(({ id }) => id));
  data.people = [
    ...data.people.map(one => next.get(one.id) ?? (chosen.has(one.plan) ? { ...one, plan: '' } : one)), // 다른 분과 다시 짝지었으면 앞의 짝은 푼다
    ...some.map(({ person }) => person).filter(({ id }) => !known.has(id)),
  ];
  data.aside = [...data.aside.filter(id => !chosen.has(id)), ...rows.filter(x => x.to === '' && !x.full).map(({ duty }) => duty.id)];
  some.filter(x => x.put).forEach(({ person: { id }, night }) => setEntry(data, id, month, { night, planned: night }));
}
