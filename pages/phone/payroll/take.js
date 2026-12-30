// 다른 도구에서 센 시간을 급여대장의 달력으로 옮기는 셈. 휴대폰 근무표(roster.js)와 출퇴근 기록(record.js)이 함께 쓴다. 화면은 모른다
// 그 도구의 사람과 급여대장의 사람을 짝지어 두고, 나온 시간을 달력에 고친 것으로 적는다. 옮긴 날에는 어디에서 왔는지(plan 이나 clock)를 표시해 두어서, 고치고 다시 가져오면 그날만 바뀐다
// 달력에 손으로 고친 날(결근, 연차, 다른 시간)은 나중에 안 것이라 그대로 둔다. 기록에서 옮긴 날도 근무표로는 바꾸지 않는다. 짜 둔 것보다 찍힌 것이 맞다
//
// source: { link 'plan' 근무표, 'clock' 출퇴근 기록, people 그 도구에 적힌 사람들, months 옮길 것이 있는 달들, of(달) → { duties, gaps, blank } }
//   gaps 는 아무것도 적히지 않아 나왔는지 모르는 날들, blank 는 그것을 화면에 묶어 보일 꼴이다
//   duties 는 그달에 나온 분들 { id, name, count 나온 날 수, sum 시간, since 와 sure 이달 중간에 처음 나온 분인지(startOf), gone 그만둔 것으로 보이는지, days: 날짜 → { minutes, night } }
//   minutes 는 나오지 않은 날이면 0, 시간을 모르면 NaN 이다. 기록에는 까닭 kind('gone' 결근, 'paid' 연차, 'off' 쉼)와 half(반차라고 적힌 날)가 더 있을 수 있다
import { moveMonth } from '../core/day.js';
import { HOLIDAYS } from '../core/holidays.js';
import { leastWage } from '../../wage/month.js';
import { MANY, MAX, at, crowd, entryOf, isIn, join, newId, newPerson, newTerms, reckon, setEntry, usualCut, working } from './model.js';

export const NEW = 'new'; // 급여대장에 새로 적기
export const CLOSE = 10; // 정한 시간과 이만큼(분) 안쪽으로 다르게 찍힌 날은 정한 대로 둘지 고를 수 있다

const add = list => list.reduce((a, b) => a + b, 0);
const plain = ({ name }) => name.replace(/\s/g, '');
const nth = day => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 은 월요일, 6 은 일요일

// 이달 중간에 처음 나온 분인지. start 는 처음 나온 날, days 는 이분의 이달 날들, before 는 start 앞에서 나왔는지 아는 날들, many 는 그 가운데 다른 분들이 나온 날 수, noted 는 start 앞에 연차나 휴무라고 적힌 날이 있는지(다니던 분이라는 뜻이다)
// 늘 나오는 요일이 빠지지 않았으면 묻지 않는다. 새해 첫날과 주말을 쉬고 4일부터 나온 분은 처음 나온 분이 아니다
// since: 그럴 수 있는 분이면 그날. sure 면 처음 나온 분으로 보고, 아니면 고르게만 한다
export function startOf(start, days, before, many, noted) {
  const list = [...days].filter(([day]) => day >= start && !HOLIDAYS[day]).map(([day, { minutes }]) => ({ k: nth(day), came: minutes !== 0 }));
  const came = [0, 1, 2, 3, 4, 5, 6].filter(k => list.some(x => x.k === k && x.came));
  const often = came.filter(k => list.filter(x => x.k === k && x.came).length * 2 > list.filter(x => x.k === k).length);
  const missed = before.filter(day => !HOLIDAYS[day] && (often.length ? often : came).includes(nth(day))).length;
  return { since: missed && many ? start : '', sure: missed > 1 && many > 2 && !noted };
}

// 그 도구의 번호 → 급여대장의 번호. 전에 짝지은 분이 먼저이고, 다음은 이름이 같은 분, 그다음은 성을 빼고 적은 이름(민수와 김민수)이다
// 그렇게 볼 수 있는 분이 양쪽에 한 분씩일 때만 짝짓는다. 못 찾으면 ''
export function pair({ people }, source, duties, month) {
  const { link } = source;
  const pairs = new Map(duties.map(duty => [duty.id, people.find(one => one[link] === duty.id)?.id ?? '']));
  const isFree = one => plain(one) && !source.people.some(({ id }) => id === one[link]) && ![...pairs.values()].includes(one.id); // 다른 분과 짝지어 둔 분은 이름이 같아도 뺀다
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

// 달력에 적을 것. 근무표는 정한 것과 다른 날만 적는다. 정한 요일이나 시간을 고치면 근무표에서 다시 가져오면 된다
const planned = ({ work }, { minutes }) => (Number.isNaN(minutes) || minutes === work ? undefined : minutes ? { kind: 'work', minutes, plan: true } : { kind: 'off', plan: true });

// 기록은 그 창을 닫으면 사라지므로, 기록에 든 날은 정한 대로 나왔어도 모두 적는다. 그래야 나중에 정한 요일을 고쳐도 나오지 않은 날이 나온 날로 바뀌지 않는다
// why: 나오기로 한 날인데 기록이 없으면 무엇으로 볼지('off', 'gone', 'paid', 정한 대로 일한 'work'). even: 정한 시간과 조금 다르게 찍힌 날은 정한 시간으로 적을지
function clocked({ agreed, red, work }, { minutes, night, kind }, { why, even }) {
  if (minutes === 0) { // 쉬어도 돈을 주는 빨간 날은 그대로 둔다
    const what = agreed ? kind ?? why : 'off';
    return red ? undefined : { kind: what, ...(what === 'work' && { minutes: agreed }), clock: true };
  }
  const sum = Number.isNaN(minutes) || (even && work && Math.abs(minutes - work) <= CLOSE) ? work : minutes;
  return { kind: 'work', minutes: sum, clock: true, ...(night > 0 && { night: Math.min(night, sum) }) };
}

// 한 분의 달력을 맞춘다. 그달에 다니지 않은 분이면 다닌 것으로 고친다. over: 손으로 고친 날도 바꿀지. why 와 even 을 주지 않으면 전에 옮길 때 고른 것을 따른다
// kept: 손으로 고쳐 두어서 그대로 둔 날 { day, mark }, stamped: 기록에서 옮긴 날이라 근무표로 바꾸지 않은 날, out: 다니지 않은 때라 넣지 않은 날
// lacks: 시간을 몰라 넣지 못한 날, usual: 시간을 몰라 정한 대로 둔 날, half: 반차라고 적힌 날, empty: 나오기로 했는데 기록이 없는 날, close: 정한 시간과 조금 다르게 찍힌 날 { day, more 더 찍힌 분 }
// night: 밤에 일한 분, changed: 그달의 달력에서 달라지는 날 수, moved: 달을 걸친 첫 주까지 보아 새로 적을 것이 있는지
export function fit(data, person, month, { days }, { link = 'plan', over = false, why, even } = {}) {
  const isClock = link === 'clock';
  const was = isIn(person, month) ? person : { ...person, ...join(person, month) };
  const early = !isIn(was, moveMonth(month, -1)); // 앞달에는 없던 분이다. 달을 걸친 첫 주의 앞달 날들도 넣어야 그 주의 주휴수당을 맞게 센다
  const [marks, own] = [{ ...was.marks }, { ...was.own }];
  const list = reckon(data, was, month, { marks: {} }).sums.weeks.flatMap(x => x.days).filter(x => days.has(x.day) && (x.mine || (early && x.day < month)));
  const isHand = day => (marks[day] ? !marks[day].plan && !marks[day].clock : Boolean(own[day]));

  const open = isClock ? list.filter(x => x.here && (over || !isHand(x.day))) : [];
  const empty = open.filter(x => x.agreed && !x.red && days.get(x.day).minutes === 0 && !days.get(x.day).kind);
  const close = open.filter(x => x.work && x.work !== days.get(x.day).minutes && Math.abs(x.work - days.get(x.day).minutes) <= CLOSE);
  const chosen = (some, kind) => some.some(({ day, work }) => marks[day]?.clock && marks[day].kind === kind && (kind !== 'work' || marks[day].minutes === work));
  const how = { why: why ?? ['gone', 'paid', 'work'].find(kind => chosen(empty, kind)) ?? 'off', even: even ?? chosen(close, 'work') };

  const same = (a, b) => a?.kind === b?.kind && a?.minutes === b?.minutes && (!isClock || (a?.clock === b?.clock && a?.night === b?.night));
  const look = ({ agreed, red, work }, mark) => (mark ? { work: mark.minutes }[mark.kind] ?? (agreed ? mark.kind : 0) : red ? 'paid' : work); // 달력 칸에 보이는 것
  const found = { kept: [], stamped: [], out: [], lacks: [], usual: [], half: [], night: 0, changed: 0, moved: false };
  for (const x of list) {
    const { day, here, mine, work } = x;
    const duty = days.get(day);
    const note = (key, one = day) => mine && found[key].push(one);
    const unknown = Number.isNaN(duty.minutes);
    const old = marks[day];
    const shown = old ? old.minutes ?? 0 : work; // 지금 달력에 있는 시간
    if (!here) {
      duty.minutes !== 0 && note('out');
      continue;
    }
    if (isHand(day) && (!over || unknown)) {
      const alike = unknown ? shown > 0 : duty.minutes === shown && (isClock ? !old || !duty.kind || duty.kind === old.kind : !['gone', 'paid'].includes(old?.kind));
      !alike && note('kept', { day, mark: old });
      found.night += mine ? Math.min(duty.night, shown) : 0;
      continue;
    }
    if (old?.clock && !isClock && !over) {
      note('stamped');
      found.night += mine ? old.night ?? 0 : 0;
      continue;
    }
    if (unknown) {
      note(work ? 'usual' : 'lacks');
    }
    if (unknown && !work) {
      continue;
    }
    duty.half && note('half');
    const next = isClock ? clocked(x, duty, how) : planned(x, duty);
    delete own[day];
    found.night += !mine ? 0 : isClock ? next?.night ?? 0 : duty.night;
    found.changed += mine && look(x, old) !== look(x, next) ? 1 : 0;
    if (!same(old, next)) {
      found.moved = true;
      next ? marks[day] = next : delete marks[day];
    }
  }
  // 앞서 다른 기록에서 옮겨 둔 날의 밤 시간도 함께 센다. 보름씩 나누어 가져오는 곳도 있다
  found.night += add(Object.entries(marks).filter(([day, x]) => x.night && day.startsWith(month) && !days.has(day)).map(([, x]) => x.night));
  const mine = some => some.filter(x => x.mine);
  return { ...found, ...how, empty: mine(empty).map(x => x.day), close: mine(close).map(({ day, work }) => ({ day, more: days.get(day).minutes - work })), person: { ...was, marks, own } };
}

// 요일마다 나온 시간들(안 나온 날은 0)에서 정한 시간 often 을 짐작한다. misses 는 짐작과 다른 날의 수
const HABITS = {
  plan(byDay) {
    const many = (all, x) => all.filter(y => y === x).length;
    const often = byDay.map(all => all.reduce((best, x) => (many(all, x) > many(all, best) ? x : best), 0));
    return { often, misses: add(byDay.map((all, k) => all.length - many(all, often[k]))) };
  },
  clock(byDay) { // 찍힌 시간은 날마다 몇 분씩 다르다. 절반 넘게 나온 요일이면 가운데 시간을 30분 단위로 본다
    const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
    const came = byDay.map(all => all.filter(x => x > 0));
    const whole = middle(came.flat());
    const neat = x => Math.max(30, Math.round((x - 10) / 30) * 30); // 보통 조금 일찍 찍고 조금 늦게 찍는다
    const often = byDay.map((all, k) => (came[k].length && all.filter(x => x !== 0).length * 2 > all.length ? neat(Math.abs(middle(came[k]) - whole) <= 15 ? whole : middle(came[k])) : 0));
    return { often, misses: add(byDay.map((all, k) => all.filter(x => (often[k] ? x === 0 || Math.abs(x - middle(came[k])) > 30 : x !== 0)).length)) };
  },
};

// 그 도구에만 있는 분을 새로 적는다. 두 주 넘게 적혀 있고 거의 같은 요일에 같은 시간 나왔으면 그것을 약속으로 적는다(빨간 날은 보지 않는다)
// 아니면 요일을 정하지 않은 분으로 적는다. 어느 쪽이든 그달의 시간은 옮긴 것과 똑같다. first: 처음 나온 날
export function hire({ id, name, days }, month, first = '', link = 'plan') {
  const list = [...days].filter(([day]) => day >= first).map(([day, { minutes }]) => ({ day, minutes, n: nth(day) }));
  const seen = list.filter(({ day }) => !HOLIDAYS[day]);
  const byDay = Array.from({ length: 7 }, (_, k) => seen.filter(({ n }) => n === k).map(x => x.minutes));
  const { often, misses } = HABITS[link](byDay);
  const steady = list.length >= 14 && add(often) > 0 && misses * 5 <= seen.filter(({ minutes }) => minutes !== 0).length;
  const hours = often.map(x => (steady ? x : 0));
  const inMonth = list.filter(({ day }) => day >= month);
  const cut = usualCut(steady ? hours : [add(inMonth.map(x => x.minutes || 0)) * 7 / inMonth.length]); // 요일을 정하지 않았으면 한 주 평균으로 본다
  return newPerson({ name: name.slice(0, MAX.name), [link]: id, first, terms: [{ ...newTerms(month), hours, cut }] });
}

// 그 도구와 급여대장을 나란히 본다. 그 도구의 번호마다: picks 급여대장의 번호나 NEW 나 ''(가져오지 않음), ways 새로 적는 분이 시급('hour')인지 월급('month')인지, pays 그 금액
// firsts 는 since 를 처음 나온 날로 적을지(고르지 않으면 sure 인 분만), overs 는 손으로 고친 날도 바꿀지, whys 는 나오기로 했는데 기록이 없는 날을 무엇으로 볼지
// usual: gaps 에 새로 적는 분이 같은 요일에 나왔다고 볼지, 안 나왔다고 볼지. even: 정한 시간과 조금 다르게 찍힌 날을 정한 대로 둘지
// ids 는 새로 적는 분의 번호이고, 화면을 다시 그려도 같은 분이도록 부른 쪽이 갖고 있는다
// most: 한 달에 몇 분까지 적을 수 있는지. 고르지 않은 분이 넘치면 가져오지 않는 것으로 두고 full 을 붙인다
// rows 의 to 가 undefined 면 누구에게 넣을지 정하지 못한 분이다. gap: 새로 적는 분이고 usual 에 따라 급여가 달라지는지
// early: 달을 걸친 첫 주에서 나왔는지 모르는 앞달의 날들. 새로 적는 분은 이때 정한 요일에 나온 것으로 본다. 쉰 것으로 보면 전부터 다닌 분의 첫 주 주휴수당이 말없이 빠진다
// idle: 근무표에 이름은 있는데 그달 근무가 하나도 없는 분. 기록이면 급여대장에는 있는데 기록에 없는 분
export function compare(data, source, month, { picks = {}, ways = {}, pays = {}, firsts = {}, overs = {}, whys = {}, usual = false, even, ids = {}, most = MANY.people } = {}) {
  const { link, people } = source;
  const isClock = link === 'clock';
  const { duties, gaps, blank } = source.of(month);
  const pairs = pair(data, source, duties, month);
  const guess = id => (data.aside.includes(id) ? '' : pairs.get(id));
  const held = new Set(duties.map(({ id }) => picks[id] ?? guess(id)));
  const known = one => people.some(x => x.id === one[link] || plain(x) === plain(one)); // 그 도구에도 이름이 있는 분
  const left = working(data, month).some(one => !held.has(one.id) && !known(one)); // 짝이 없는 분이 남아 있으면, 모르는 이름이 그분일 수 있다
  const { five } = at(data.rules, month);
  const early = gaps.filter(day => day < month);
  const [taken, came] = [new Set(), []];

  const rowOf = (duty) => {
    const to = picks[duty.id] ?? (guess(duty.id) || (data.aside.includes(duty.id) ? '' : left ? undefined : NEW));
    const old = data.people.find(one => one.id === to && !taken.has(one.id)); // 두 분을 한 분에게 넣으면 앞의 것이 사라진다
    if (!old && to !== NEW) {
      return { duty, to: to === '' ? '' : undefined };
    }
    old && taken.add(old.id);
    if (old && at(old.terms, month).way === 'sum') {
      return { duty, to, old, fixed: true, person: { ...old, [link]: duty.id } }; // 금액을 직접 적는 분에게는 달력이 없다
    }
    const first = !old && (firsts[duty.id] ?? duty.sure) ? duty.since : '';
    const made = old ?? hire(duty, month, first, link);
    const way = ways[duty.id] ?? 'hour';
    const base = old ?? { ...made, id: ids[duty.id] ??= newId(), terms: [{ ...made.terms[0], way, pay: pays[duty.id] ?? (way === 'hour' ? leastWage(month) : 0) }] }; // 월급은 짐작하지 않는다
    const days = old || usual ? duty.days : new Map([...duty.days, ...gaps.filter(day => day >= month).map(day => [day, { minutes: 0, night: 0, kind: 'off' }])]);
    const { person, night: dark, moved, ...found } = fit(data, base, month, { days }, { link, over: overs[duty.id], why: whys[duty.id], even });
    const fresh = !old || !isIn(old, month); // 그달에 새로 들어가는 분
    if (fresh && !(duty.id in picks) && crowd(data, ...came, person) > most) {
      return { duty, to: '', full: true };
    }
    fresh && came.push(person);
    const { hours } = base.terms[0];
    const entry = entryOf(data, base.id, month);
    const typed = entry.night !== entry.planned && !overs[duty.id]; // 밤에 일한 시간을 손으로 적어 두었다
    const counts = (five || isClock) && !typed; // 기록은 다시 가져올 수 없을 때가 많아서, 5명 미만이라 쓰지 않더라도 적어 둔다
    const night = counts ? dark : entry.night;
    const now = reckon(data, person, month, { night });
    return {
      duty,
      to,
      old,
      ...found,
      fresh,
      first,
      gap: !old && gaps.some(day => day >= month && day >= first && hours[nth(day)] > 0),
      early: !old && !first && !now.packed && early.some(day => hours[nth(day)] > 0 || !add(hours)),
      person: { ...person, [link]: duty.id },
      entry,
      night,
      dark: five && typed && dark !== night ? dark : undefined, // 옮길 것으로는 이만큼인데 손으로 적은 것을 그대로 두었다
      put: counts && (night !== entry.night || night !== entry.planned),
      before: fresh ? null : reckon(data, old, month),
      now,
      differs: fresh || moved || night !== entry.night,
    };
  };
  const isPicked = ({ id }) => id in picks;
  const done = new Map([...duties.filter(isPicked), ...duties.filter(x => !isPicked(x))].map(duty => [duty.id, rowOf(duty)])); // 직접 고른 것이 먼저다
  const rows = duties.map(({ id }) => done.get(id));

  const away = isClock ? () => rows.every(x => x.to !== undefined) : known; // 누구인지 고르지 않은 분이 있으면 아직 모른다
  const idle = working(data, month).filter(one => duties.length && !taken.has(one.id) && away(one) && reckon(data, one, month).sums.work > 0);
  return { link, rows, blank, idle, early };
}

// 고른 대로 자료에 적는다. 짝과, 가져오지 않기로 한 분도 적어 두어서 다음 달에는 묻지 않는다
export function putAll(data, { link, rows }, month) {
  const some = rows.filter(x => x.person);
  const next = new Map(some.map(({ person }) => [person.id, person]));
  const chosen = new Set(rows.filter(x => x.to !== undefined && !x.full).map(({ duty }) => duty.id));
  const known = new Set(data.people.map(({ id }) => id));
  data.people = [
    ...data.people.map(one => next.get(one.id) ?? (chosen.has(one[link]) ? { ...one, [link]: '' } : one)), // 다른 분과 다시 짝지었으면 앞의 짝은 푼다
    ...some.map(({ person }) => person).filter(({ id }) => !known.has(id)),
  ];
  data.aside = [...data.aside.filter(id => !chosen.has(id)), ...rows.filter(x => x.to === '' && !x.full).map(({ duty }) => duty.id)];
  some.filter(x => x.put).forEach(({ person: { id }, night }) => setEntry(data, id, month, { night, planned: night }));
}
