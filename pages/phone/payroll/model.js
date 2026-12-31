// 휴대폰 급여대장의 자료와 한 달 셈. 화면은 모른다. 날마다의 시간과 뗄 돈은 알바 급여 계산기와 같은 것(wage/month.js, wage/rates.js)으로 셈한다
import { isDay, moveDay, moveMonth } from '../core/day.js';
import { newId } from '../core/id.js';
import { average, count, earn, earnMonthly, fullHours, hourly, leastWage, restOf } from '../../wage/month.js';
import { AGES, cuts } from '../../wage/rates.js';
import { FREE_MEAL } from '../../wage/words.js';
import { differ, tens, yearTax } from '../../calc/settle-calc.js';
import { FIRST, LAST, MANY } from './range.js';

export { FIRST, LAST, MANY, newId };

export const MAX = { name: 20, shop: 30, bank: 60, what: 20 };
const BIG = 1e8; // 한 칸의 돈은 1억 원보다 작아야 한다
const LONG = 744 * 60; // 한 달은 744시간까지
const INSURED = 3600; // 한 달 60시간. 국민연금과 건강보험에 드는 기준이다

export const WAYS = { hour: '시급', month: '월급', sum: '금액 직접' };
export const CUTS = { all: '4대보험과 세금', job: '고용보험과 세금', free: '프리랜서', none: '떼지 않음' };
export const LINES = { pension: '국민연금', health: '건강보험', care: '장기요양보험', job: '고용보험', tax: '소득세', local: '지방소득세' }; // 떼는 돈의 이름
const TAKES = { all: Object.keys(LINES), job: ['job', 'tax', 'local'], free: ['tax', 'local'], none: [] };
export const takesOf = kind => TAKES[kind]; // 그렇게 떼는 분에게 있을 수 있는 것

const total = list => list.reduce((a, b) => a + b, 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// shop 가게 이름, foot 그림 맨 아래의 작은 글씨, payday { next 다음 달에 주는지, day 며칠(31은 말일) }, open 셋째 분부터 쓰게 연 날
// rules: 몇 월부터의 가게 규칙 { from, five 5명 이상인지, split 엿새 나오는 분의 주휴를 몇으로 나눌지 }
// aside: 근무표나 출퇴근 기록에 있지만 급여대장에는 가져오지 않기로 한 분들의 번호(take.js)
// people: { id, name, first 처음 나온 날, last 마지막 날, bank 은행과 계좌, plan 과 clock 근무표와 출퇴근 기록에서 짝지은 분의 번호, marks 와 gives 달력에 고친 것(month.js 의 count), terms 몇 월부터의 약속들(newTerms 의 모양), quit 그만두는 분의 퇴직금과 연말정산에 쓸 것(leaving.js 의 NOTHING 과 다른 것만) }
//   달력에 고친 것은 달마다 나누지 않고 한곳에 둔다. 달을 걸치는 주는 두 달의 셈에 모두 쓰인다
//   근무표에서 옮긴 것에는 plan 이, 출퇴근 기록에서 옮긴 것에는 clock 과 밤에 일한 분 night 가 붙어 있다. 기록에서 옮긴 것은 정한 요일이 아닌 날에 나오지 않은 것(off)까지 적혀 있다
//   own: { '2027-01-05': true } 고친 것을 지워 정한 대로 돌려놓은 날. 다시 가져와도 그대로 둔다
// months: { '2027-01': { payday 그달만 다르게 정한 급여 주는 날, who: { 직원 id: BLANK 와 다른 것만 } } }
// half: 원천세를 반년마다 내는지. reported: 신고한 것으로 적은 { 할 일의 key(filing.js): { at 날, won 과 tax 그때 신고한 금액 } }
// asked: 남은 환급세액을 다음으로 넘기지 않고 돌려받겠다고 신청한 { 할 일의 key: true }
export const empty = () => ({ shop: '', foot: true, open: '', payday: { next: true, day: 10 }, rules: [{ from: FIRST, five: false, split: 6 }], aside: [], people: [], months: {}, half: false, reported: {}, asked: {} });

// 한 분과 정한 것. pay 는 시급이나 월급, hours 는 월요일부터 일요일까지 정한 시간(분), packed 는 시급에 주휴수당이 들어 있는지
// cut 은 무엇을 떼는지, off 는 들지 않은 보험, age 는 나이로 빠지는 보험(wage/rates.js 의 AGES), told 는 공단에 신고한 한 달 급여(0 이면 셈한 평균), meal 은 달마다 주는 식대
export const newPerson = values => ({ id: newId(), name: '', first: '', last: '', bank: '', plan: '', clock: '', marks: {}, gives: {}, own: {}, terms: [], quit: {}, ...values });
export const newTerms = month => ({ from: month, way: 'hour', pay: leastWage(month), hours: [0, 0, 0, 0, 0, 0, 0], packed: false, cut: 'all', off: [], age: 0, told: 0, family: 1, kids: 0, meal: 0 });

// 한 분의 한 달에만 있는 것. night 는 밤에 일한 분, planned 는 근무표나 출퇴근 기록에서 옮긴 것(night 와 다르면 손으로 고친 것이다), sum 은 금액을 직접 적는 분의 급여
// more 와 less 는 이달에만 더 주거나 뺄 돈 [{ what, won }], fix 는 고지서 금액으로 고친 것 { pension: 금액 }
// sent 는 명세서를, paid 는 돈을 보낸 { at 날, won 그때의 실수령액 }. 명세서를 보내지 않고 휴대폰에 저장만 했으면 saved 가 붙는다
// yearly 는 2월 급여에만 있는 지난해 연말정산. 적은 것만 들어 있다: on 급여에 넣었는지, own 홈택스나 세무사가 셈한 금액을 적는지, won 지난해에 준 급여 가운데 세금이 붙는 것, free 붙지 않는 것,
//   taken 과 takenLocal 지난해에 뗀 세금(여기서 셈할 때), tax 와 local 적은 금액(own 일 때. 돌려줄 것은 0보다 작다)
const BLANK = { night: 0, planned: 0, sum: 0, more: [], less: [], fix: {}, yearly: {}, sent: null, paid: null };

// ---- 몇 월부터의 것 가운데 그달에 쓰는 것
export const at = (list, month) => list.reduce((found, one) => (one.from <= month ? one : found), list[0]);
export const entryOf = (data, id, month) => ({ ...BLANK, ...data.months[month]?.who[id] });
export const lastDay = month => moveDay(`${moveMonth(month, 1)}-01`, -1);

// 그달에 하루라도 다닌 분인지. 처음 나온 날을 적지 않았으면 처음 적어 넣은 달부터다
export const isIn = ({ first, last, terms }, month) => terms[0].from <= month && first <= lastDay(month) && (!last || last >= `${month}-01`);
export const working = (data, month) => data.people.filter(person => isIn(person, month));
// '직원 적기'를 눌렀다가 아무것도 적지 않고 나온 것
export const isBlank = ({ name, bank, marks, terms: [one, ...more] }) => !name && !bank && same(marks, {}) && !more.length && same(one, newTerms(one.from));

// 몇 월부터의 것을 고친다. back 이면 그달에 쓰던 것을 그대로 고친다(잘못 적었을 때). 아니면 그달부터의 것을 새로 적어서 지난달은 바뀌지 않는다
export function since(list, month, change, back = false) {
  const now = at(list, month);
  if (Object.keys(change).every(key => same(change[key], now[key]))) {
    return list;
  }
  if (back || now.from >= month) {
    return list.map(one => (one === now ? { ...one, ...change } : one));
  }
  return [...list, { ...now, ...change, from: month }].sort((a, b) => (a.from < b.from ? -1 : 1));
}

// 그달에도 다닌 분으로 고친다. 처음 적어 넣은 달보다 앞의 달이면 그달부터의 약속을 하나 더 적어서, 뒤의 달에 적어 둔 약속은 그대로 둔다
export function join({ first, last, terms }, month) {
  return {
    first: first > lastDay(month) ? '' : first,
    last: last && last < `${month}-01` ? '' : last,
    terms: terms[0].from > month ? [{ ...terms[0], from: month }, ...terms] : terms,
  };
}
// 처음 나온 날이나 마지막 날을 고친다. 처음 나온 날이 적어 넣은 달보다 앞이면 그달부터 다닌 분이 된다
export function edges(person, change) {
  const next = { first: person.first, last: person.last, ...change };
  const month = next.first.slice(0, 7);
  return month && month < person.terms[0].from ? { ...next, terms: join(person, month < FIRST ? FIRST : month).terms } : next;
}

// ---- 급여 주는 날. 31일로 적으면 말일이다
export function paydayOf({ payday: { next, day }, months }, month) {
  const to = next ? moveMonth(month, 1) : month;
  const [want, end] = [`${to}-${String(day).padStart(2, '0')}`, lastDay(to)];
  return months[month]?.payday || (want > end ? end : want);
}

// ---- 한 분의 한 달. but 에는 다르게 해 볼 것(달력에 고친 것, 처음 나온 날, 고지서 금액)을 적는다. 그때는 연말정산을 넣지 않는다
// 돌려주는 모양은 wage/words.js 와 wage/calendar.js 가 받는 것이다
export function reckon(data, person, month, but = {}) {
  const { first, last, marks, gives } = { ...person, ...but };
  const { way, pay: wage, hours, packed: inside, cut: kind, off, age, told: said, family, kids, meal: monthly } = at(person.terms, month);
  const { five, split } = at(data.rules, month);
  const { night: dark, sum, more: plus, less: minus, fix: typed } = { ...entryOf(data, person.id, month), ...but };
  const salary = way === 'month';
  const packed = salary || inside; // 월급에는 주휴수당이 들어 있다
  const who = { hours: way === 'sum' ? hours.map(() => 0) : hours, five, split, first, last, salary };
  const sums = count(month, who, way === 'sum' ? {} : marks, gives);
  const night = five ? Math.min(dark, sums.work) : 0;

  const [from, to] = [`${month}-01`, lastDay(month)];
  const end = Number(to.slice(8));
  const there = Math.max(0, Number((last && last < to ? last : to).slice(8)) - Number((first > from ? first : from).slice(8)) + 1); // 그달에 다닌 날 수
  const full = fullHours({ hours, five });
  const items = way === 'sum'
    ? [{ key: 'base', name: '급여', won: sum, way: '' }]
    : salary
      ? earnMonthly(sums, { wage, meal: monthly, full, five, night, there, end })
      : earn(sums, { wage, five, packed, night });
  const meal = Math.ceil(monthly * there / end - 1e-7);
  const pay = total(items.map(x => x.won));
  const gross = pay + meal + total(plus.map(x => x.won));
  const taxed = gross - Math.min(meal, FREE_MEAL);
  const usual = way === 'hour' ? average(who, { wage, packed }) || taxed : salary ? wage : taxed;
  const told = said || usual;
  const late = first > from; // 1일 뒤에 처음 나온 달에는 국민연금과 건강보험을 떼지 않는다
  const payday = paydayOf(data, month);
  const rate = payday < '2027-01-01' ? 3 : 2; // 프리랜서의 세율은 돈을 주는 날로 갈린다
  const year = Number(month.slice(0, 4));
  const out = cuts({ year, month, kind, off: late ? [...off, 'pension', 'health'] : off, age, told, paid: taxed, total: gross, family, kids, percent: rate });
  const fix = Object.fromEntries(Object.entries(typed).filter(([key]) => takesOf(kind).includes(key))); // 떼지 않기로 바꾼 것은 전에 적은 금액도 쓰지 않는다
  const gap = key => (key in fix ? fix[key] - out[key] : 0);
  const [boss, all] = [['pension', 'health', 'care'], Object.keys(LINES)].map(keys => total(keys.map(gap)));
  Object.assign(out, fix, { sum: out.sum + all, boss: out.boss + boss });
  const plain = !Object.keys(but).length;
  const settle = plain ? settled(data, person, month) : null;
  const yearly = plain ? addedYear(data, person, month) : null;
  return {
    month,
    year,
    way,
    wage,
    five,
    packed,
    who,
    sums,
    night,
    items,
    meal,
    monthly,
    part: there < end ? [there, end] : undefined,
    plus,
    minus,
    pay,
    gross,
    taxed,
    usual,
    told,
    kind,
    late,
    rate,
    age,
    family,
    out,
    fix,
    settle,
    yearly,
    payday,
    full,
    one: hourly({ wage, meal: monthly, full }),
    net: gross - out.sum - (settle?.sum ?? 0) - (yearly?.sum ?? 0) - total(minus.map(x => x.won)),
  };
}

// ---- 그만둔 해의 1월부터 마지막 달까지 직원으로 급여를 받은 달들 [{ month, now }]. 프리랜서로 받은 달은 뺀다
// lack 은 그해의 급여 가운데 급여대장에 없는 달들 [처음, 끝]. 모두 있으면 null
export function yearOf(data, person) {
  const { first, last, terms: [{ from: since }] } = person;
  const start = `${last.slice(0, 4)}-01`;
  const list = [];
  for (let month = start < FIRST ? FIRST : start; month <= last.slice(0, 7); month = moveMonth(month, 1)) {
    const now = isIn(person, month) && reckon(data, person, month, { settle: false });
    if (now && now.gross > 0 && now.kind !== 'free') {
      list.push({ month, now });
    }
  }
  const [from, to] = [[start, first.slice(0, 7)].sort()[1], [since, FIRST].sort()[1]]; // 그해에 처음 나온 달, 급여대장에 처음 적은 달
  return { list, lack: from < to ? [from, moveMonth(to, -1)] : null };
}

// ---- 그만두는 달의 연말정산. 그해의 급여로 한 해의 세금을 다시 셈해서 그동안 뗀 것과 견준다(calc/settle-calc.js)
// why 는 셈하지 못하는 까닭이고 '' 이면 셈했다. 'away' 급여대장에 없는 달에 그만둠, 'free' 프리랜서, 'none' 아무것도 떼지 않는 분, 'lack' 급여대장에 없는 급여를 적지 않음, 'pay' 받은 급여가 없음
// tax 와 local 은 더 뗄 세금이고 0보다 작으면 돌려줄 세금이다. gross 는 그해에 준 것 모두(식대까지), taken 은 그동안 뗀 것, year 는 yearTax() 가 준 것, list 와 lack 은 yearOf() 가 준 것
export function settlement(data, person) {
  const month = person.last.slice(0, 7);
  if (month < FIRST || month > LAST || !isIn(person, month)) {
    return { why: 'away' };
  }
  const { list, lack } = yearOf(data, person);
  const { cut } = at(person.terms, month);
  const { won, tax = 0, local = tens(tax / 10) } = (lack && person.quit?.before) || {}; // 급여대장에 없는 급여와 거기서 뗀 세금
  const sum = (pick, more = 0) => total(list.map(({ now }) => pick(now))) + more;
  const pay = sum(now => now.taxed, won);
  const taken = { tax: sum(now => now.out.tax, tax), local: sum(now => now.out.local, local) };
  const year = yearTax(pay);
  return {
    why: ['free', 'none'].includes(cut) ? cut : lack && won === undefined ? 'lack' : pay ? '' : 'pay',
    list,
    lack,
    gross: sum(now => now.gross, won),
    taken,
    year,
    ...differ(year.due, taken),
  };
}
// 마지막 급여에 넣기로 한 것 { tax, local, sum, gross, own 셈한 금액이 아니라 적은 금액인지, lack 급여대장에 없는 급여가 있는지 }. 넣지 않았거나 셈하지 못하면 null
function settled(data, person, month) {
  const way = person.quit?.settle;
  if (!way || !person.last.startsWith(month)) {
    return null;
  }
  const { why, gross, lack, ...found } = settlement(data, person);
  const own = way !== true;
  if (own ? ['away', 'free', 'none'].includes(why) : why) {
    return null;
  }
  const { tax, local } = own ? way : found;
  return { tax, local, sum: tax + local, gross, own, lack: Boolean(lack) };
}

// ---- 2월 급여를 줄 때 하는 지난해 연말정산(소득세법 제134조, 제137조). 급여대장에는 지난해 급여가 없어서 적은 것으로 셈한다
// why 는 셈하지 못하는 까닭이고 '' 이면 셈했다. 'away' 2월이 아니거나 지난해에 다니지 않음, 'free' 와 'none' 은 settlement() 와 같다, 'won' 지난해 급여를 적지 않음, 'tax' 셈한 금액을 적지 않음
// 여기서 셈하면 본인 공제와 표준세액공제만 넣는다. tax 와 local 은 더 뗄 세금이고 0보다 작으면 돌려줄 세금이다. gross 는 지난해에 준 것 모두, whole 은 yearTax() 가 준 것
export function lastYear(data, person, month) {
  const last = String(Number(month.slice(0, 4)) - 1);
  if (!month.endsWith('-02') || !isIn(person, month) || person.first.slice(0, 4) > last) {
    return { why: 'away', last };
  }
  const { cut } = at(person.terms, month);
  const { own = false, won = 0, free = 0, taken: old = 0, takenLocal = tens(old / 10), tax, local } = entryOf(data, person.id, month).yearly;
  const why = ['free', 'none'].includes(cut) ? cut : !won ? 'won' : own && tax === undefined && local === undefined ? 'tax' : '';
  const taken = { tax: old, local: takenLocal };
  const whole = yearTax(won);
  return { why, last, own, gross: won + free, taken, whole, ...(own ? { tax: tax ?? 0, local: local ?? tens((tax ?? 0) / 10) } : differ(whole.due, taken)) };
}
// 2월 급여에 넣은 것 { tax, local, sum, gross, own }. 넣지 않았거나 셈하지 못하면 null
function addedYear(data, person, month) {
  if (!month.endsWith('-02') || !entryOf(data, person.id, month).yearly.on) {
    return null;
  }
  const { why, tax, local, gross, own } = lastYear(data, person, month);
  return why ? null : { tax, local, sum: tax + local, gross, own };
}

// 그달에 다닌 분들의 셈과 합계. rest 는 더 보낼 돈이다. 보낸 뒤에 급여가 줄었으면 0보다 작다
export function monthOf(data, month) {
  const rows = working(data, month).map((person) => {
    const [now, entry] = [reckon(data, person, month), entryOf(data, person.id, month)];
    return { person, now, entry, rest: now.net - (entry.paid?.won ?? 0) };
  });
  const sum = (list, pick) => total(list.map(pick));
  const left = rows.filter(x => x.rest > 0);
  const kinds = [['근로소득', rows.filter(({ now }) => now.kind !== 'free')], ['사업소득(프리랜서)', rows.filter(({ now }) => now.kind === 'free')]];
  return {
    rows,
    payday: paydayOf(data, month),
    gross: sum(rows, x => x.now.gross),
    cuts: sum(rows, x => x.now.gross - x.now.net),
    net: sum(rows, x => x.now.net),
    boss: sum(rows, x => x.now.out.boss),
    own: sum(rows, ({ now: { out } }) => out.pension + out.health + out.care + out.job), // 4대보험의 직원 몫
    kinds: kinds.filter(([, list]) => list.length).map(([name, list]) => ({ name, many: list.length, gross: sum(list, x => x.now.gross), meal: sum(list, x => x.now.gross - x.now.taxed), tax: sum(list, x => x.now.out.tax), local: sum(list, x => x.now.out.local) })),
    left: { many: left.length, won: sum(left, x => x.rest) },
  };
}

// 처음 열 달. 15일까지는 지난달 급여를 주는 때가 많다. 지난달에 다닌 분이 없으면 이번 달이다
export function monthFor(data, day) {
  const now = [FIRST, day.slice(0, 7), LAST].sort()[1]; // 쓸 수 있는 달 밖이면 가까운 끝이다
  const before = moveMonth(now, -1);
  return day.startsWith(now) && day.slice(8) <= '15' && before >= FIRST && working(data, before).length ? before : now;
}

// 무엇을 뗄지 고르기 전에 골라 둘 것. 한 달에 60시간이 안 되면 보통 국민연금과 건강보험에는 들지 않는다
export const usualCut = hours => (total(hours) > 0 && total(hours) * 365 / 84 < INSURED ? 'job' : 'all');

// 이분들까지 넣으면 어느 달에 몇 분이 되는지. 이분들이 있는 달 가운데 가장 많은 달의 것
export function crowd(data, ...some) {
  const all = [...data.people.filter(one => !some.some(({ id }) => id === one.id)), ...some];
  let most = 0;
  for (let month = FIRST; month <= LAST; month = moveMonth(month, 1)) {
    most = Math.max(most, some.some(one => isIn(one, month)) ? all.filter(one => isIn(one, month)).length : 0);
  }
  return most;
}

// ---- 최저임금보다 적은 분에게 올려 줄 시급이나 월급. 적지 않으면 0. 시급에 주휴수당이 들어 있으면 그만큼 높아야 한다
export function raise({ year, way, wage, packed, monthly, full, who: { hours, split } }) {
  const least = leastWage(`${year}-01`);
  const all = total(hours);
  const rest = way === 'hour' && packed && all >= 900 ? restOf(all, hours.filter(Boolean).length, split) : 0;
  const need = {
    hour: rest ? Math.ceil(least * (all + rest) / all - 1e-7) : least,
    month: least * full - monthly, // 달마다 주는 식대도 최저임금에 들어간다(최저임금법 제6조 제4항)
    sum: 0,
  }[way];
  return wage < need ? need : 0;
}

// ---- 한 분의 한 달에 적는다. 달력에 고친 것은 여기가 아니라 사람에 적는다. 아무것도 적지 않은 것과 같아지면 자리를 지운다
export function setEntry(data, id, month, change) {
  const box = data.months[month] ?? { payday: '', who: {} };
  const next = { ...entryOf(data, id, month), ...change };
  const some = Object.keys(BLANK).filter(key => !same(next[key], BLANK[key]));
  const { [id]: _, ...rest } = box.who;
  data.months = { ...data.months, [month]: { ...box, who: some.length ? { ...rest, [id]: Object.fromEntries(some.map(key => [key, next[key]])) } : rest } };
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 못 읽는 것은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const amount = (x, most = BIG) => (Number.isFinite(x) && x > 0 && x < most ? Math.round(x) : 0);
  const sum = x => (Number.isSafeInteger(x) ? x : 0); // 여러 분을 더한 금액. 돌려받을 세금은 0보다 작다
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const pairs = x => Object.entries(Object(x));
  const isMonth = x => /^2\d{3}-(?:0[1-9]|1[0-2])$/.test(x);
  const day = x => (isDay(x) ? x : '');
  const rising = some => [...new Map(some.map(one => [one.from, one])).values()].sort((a, b) => (a.from < b.from ? -1 : 1)); // 앞의 달부터, 한 달에 하나만
  const terms = x => ({
    from: isMonth(x.from) ? x.from : FIRST,
    way: x.way in WAYS ? x.way : 'hour',
    pay: amount(x.pay),
    hours: Array.from({ length: 7 }, (_, i) => amount(Object(x.hours)[i], 1441)),
    packed: x.packed === true,
    cut: x.cut in CUTS ? x.cut : 'all',
    off: ['pension', 'health', 'job'].filter(key => Array.isArray(x.off) && x.off.includes(key)),
    age: AGES.includes(x.age) ? x.age : 0,
    told: amount(x.told),
    family: Math.min(11, Math.max(1, amount(x.family))),
    kids: Math.min(10, amount(x.kids)),
    meal: amount(x.meal),
  });
  const mark = (x) => {
    const { kind, minutes, night, plan, clock } = Object(x);
    const more = plan === true ? { plan } : clock === true && { clock, ...(kind === 'work' && amount(night, 1441) > 0 && { night: amount(night, 1441) }) };
    return kind === 'work' ? amount(minutes, 1441) > 0 && { kind, minutes: amount(minutes, 1441), ...more } : ['gone', 'off', 'paid'].includes(kind) && { kind, ...more };
  };
  const done = x => (isDay(Object(x).at) ? { at: x.at, won: Number.isFinite(x.won) ? Math.round(x.won) : 0, ...(x.saved === true && { saved: true }) } : null);
  const extra = x => list(x).map(one => ({ what: text(one.what, MAX.what), won: amount(one.won) })).filter(one => one.what || one.won).slice(0, MANY.extra);
  const yearly = (x) => {
    const some = (keys, least) => keys.map(key => [key, x[key]]).filter(([, one]) => Number.isFinite(one) && one >= least && one < 1e9).map(([key, one]) => [key, Math.round(one)]);
    return Object.fromEntries([...['on', 'own'].filter(key => x[key] === true).map(key => [key, true]), ...some(['won', 'free', 'taken', 'takenLocal'], 0), ...some(['tax', 'local'], -1e9)]);
  };
  const entry = (x) => {
    const all = {
      night: amount(x.night, LONG + 1),
      planned: amount(x.planned, LONG + 1),
      sum: amount(x.sum),
      more: extra(x.more),
      less: extra(x.less),
      fix: Object.fromEntries(pairs(x.fix).filter(([key, one]) => key in LINES && Number.isFinite(one) && one >= 0 && one < BIG).map(([key, one]) => [key, Math.round(one)])),
      yearly: yearly(Object(x.yearly)),
      sent: done(x.sent),
      paid: done(x.paid),
    };
    return Object.fromEntries(Object.entries(all).filter(([key, one]) => !same(one, BLANK[key])));
  };
  const quit = ({ paid, also, bonus, leave, loose, small, week, to, bank, sent, settle, before }) => {
    const big = x => amount(x, 1e10);
    const { at: when, won, irp, tax, local } = Object(sent);
    const found = (x, keys, least) => Object.fromEntries(keys.map(key => [key, Object(x)[key]]).filter(([, one]) => Number.isFinite(one) && one >= least && one < 1e9).map(([key, one]) => [key, Math.round(one)]));
    const own = found(settle, ['tax', 'local'], -1e9);
    const all = {
      paid: Object.fromEntries(pairs(paid).filter(([key, one]) => isDay(key) && Number.isFinite(one) && one >= 0 && one < BIG).map(([key, one]) => [key, Math.round(one)])),
      also: (Array.isArray(also) ? also : []).filter(x => typeof x === 'string' && /^2\d{3}-\d\d\|/.test(x) && x.length <= MAX.what + 24).slice(-4 * MANY.extra),
      bonus: amount(bonus),
      leave: amount(leave),
      loose: loose === true,
      small: small === true,
      week: amount(week, 10081),
      to: ['irp', 'bank'].includes(to) ? to : '',
      bank: text(bank, MAX.bank),
      sent: isDay(when) && { at: when, won: big(won), irp: irp === true, tax: big(tax), local: big(local) },
      settle: settle === true || ('tax' in own && 'local' in own && own),
      before: found(before, ['won', 'tax', 'local'], 0),
    };
    return Object.fromEntries(Object.entries(all).filter(([, one]) => (typeof one === 'object' ? Object.keys(one).length > 0 : one)));
  };
  const rules = rising(list(raw.rules).filter(x => isMonth(x.from)).map(x => ({ from: x.from, five: x.five === true, split: x.split === 5 ? 5 : 6 })));
  const people = list(raw.people).map(x => ({
    id: typeof x.id === 'string' && x.id ? x.id : newId(),
    name: text(x.name, MAX.name),
    first: day(x.first),
    last: day(x.last),
    bank: text(x.bank, MAX.bank),
    plan: text(x.plan, 40),
    clock: text(x.clock, 40),
    marks: Object.fromEntries(pairs(x.marks).map(([key, one]) => [key, mark(one)]).filter(([key, one]) => isDay(key) && one)),
    gives: Object.fromEntries(pairs(x.gives).filter(([key, one]) => isDay(key) && typeof one === 'boolean')),
    own: Object.fromEntries(pairs(x.own).filter(([key, one]) => isDay(key) && one === true)),
    terms: rising(list(x.terms).map(terms)),
    quit: quit(Object(x.quit)),
  })).filter(x => x.terms.length && !isBlank(x));
  const known = new Set(people.map(x => x.id));
  const { next, day: nth } = Object(raw.payday);
  return {
    shop: text(raw.shop, MAX.shop),
    foot: raw.foot !== false,
    open: day(raw.open),
    payday: { next: next !== false, day: Math.min(31, amount(nth)) || 10 },
    rules: rules.length ? rules : empty().rules,
    aside: (Array.isArray(raw.aside) ? raw.aside : []).map(x => text(x, 40)).filter(Boolean).slice(0, 60),
    people,
    months: Object.fromEntries(pairs(raw.months).filter(([key, one]) => isMonth(key) && one && typeof one === 'object').map(([key, one]) => [key, {
      payday: day(one.payday),
      who: Object.fromEntries(pairs(one.who).filter(([id, x]) => known.has(id) && x && typeof x === 'object').map(([id, x]) => [id, entry(x)])),
    }])),
    half: raw.half === true,
    reported: Object.fromEntries(pairs(raw.reported).filter(([key, one]) => /^(?:tax|local|slip|free|came|gone):./.test(key) && isDay(Object(one).at)).map(([key, { at, won, tax }]) => [key, { at, won: Math.max(0, sum(won)), tax: sum(tax) }])),
    asked: Object.fromEntries(pairs(raw.asked).filter(([key, one]) => /^(?:tax|local):./.test(key) && one === true)),
  };
}
