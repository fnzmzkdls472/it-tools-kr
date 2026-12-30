// 그만두는 분의 퇴직금. 급여대장에 적은 것을 퇴직금 계산기의 계산(calc/severance-calc.js)에 넣는다. 화면은 모른다
import { moveDay, moveMonth } from '../core/day.js';
import { LEAST, isOld, quarter, severance, yearsOf } from '../../calc/severance-calc.js';
import { at, entryOf, isIn, paydayOf, reckon, settlement } from './model.js';
import { LAST } from './range.js';

const total = list => list.reduce((a, b) => a + b, 0);
const monthIn = day => day.slice(0, 7);
const up = n => Math.ceil(n - 1e-7);
const WEEKDAYS = [480, 480, 480, 480, 480, 0, 0]; // 요일을 정하지 않은 월급은 한 주 40시간으로 본다(wage/month.js 의 fullHours 와 같다)

// 한 분에게 적어 두는 것(model.js 의 quit). 적지 않은 것은 여기의 값이다
// paid 는 급여대장에 없는 달의 급여 { '2026-11-01': 금액 }(열쇠는 quarter 의 from), also 는 급여에 넣기로 고른 '더 준 돈'의 열쇠들, bonus 와 leave 는 지난 1년에 준 상여금과 연차수당, loose 는 실적에 따라 달라지는 상여금인지,
// small 은 2012년까지 직원이 5명이 안 됐는지, week 는 요일을 정하지 않은 분이 한 주에 일하는 시간(분)
// to 는 어디로 보낼지('irp' 나 'bank'), bank 는 IRP 계좌, sent 는 퇴직금을 보낸 { at 날, won 세금을 떼기 전 금액, irp IRP 계좌로 보냈는지, tax 와 local 뗀 세금 }
// settle 은 마지막 급여에 넣은 연말정산: false 안 넣음, true 셈한 대로(급여를 고치면 따라 바뀐다), { tax, local } 적은 금액(돌려줄 것은 0보다 작다)
// before 는 급여대장에 없는 올해의 급여 { won 세금이 붙는 것, tax 와 local 거기서 뗀 세금 }. 적은 것만 들어 있다
export const NOTHING = { paid: {}, also: [], bonus: 0, leave: 0, loose: false, small: false, week: 0, to: '', bank: '', sent: null, settle: false, before: {} };
export const quitOf = person => ({ ...NOTHING, ...person.quit });
export const dueOf = ({ last }) => moveDay(last, 14); // 퇴직금과 마지막 급여를 주는 날. severance() 의 until 과 같다

// 그 며칠의 급여. 이달에만 더 준 돈(plus)은 넣지 않는다. 급여대장에 없는 달이면 undefined
// 달의 앞부분을 빼야 하면 월급과 식대와 야간수당은 날수로 나눈다(야간수당은 달마다의 합계뿐이다)
// 나머지는 그 앞날까지만 다닌 것으로 한 번 더 셈해서 뺀다. 그래야 주휴수당이 그 일요일이 든 쪽에 들어간다
export function paidIn(data, person, { from, days, of }) {
  const month = monthIn(from);
  if (month < person.terms[0].from || month > LAST) {
    return undefined;
  }
  if (!isIn(person, month)) { // 아직 나오지 않던 달
    return 0;
  }
  const { way, items, pay, meal } = reckon(data, person, month);
  if (from.endsWith('-01')) {
    return pay + meal;
  }
  const even = (way === 'hour' ? 0 : items[0].won) + meal;
  const extra = (but) => {
    const now = reckon(data, person, month, { night: 0, ...but });
    return now.pay - (way === 'hour' ? 0 : now.items[0].won);
  };
  const all = extra();
  const night = pay - (way === 'hour' ? 0 : items[0].won) - all;
  return up((even + night) * days / of) + Math.max(0, all - extra({ last: moveDay(from, -1) }));
}

// 돌려주는 것: why 는 계산하지 못하는 까닭('' 이면 계산했다), who 는 계산에 넣은 것, list 는 석 달의 급여, 나머지는 severance() 가 준 것
//   why: 'free' 프리랜서, 'sum' 금액을 직접 적음, 'pay' 급여를 적지 않음, 'week' 한 주 시간을 모름, 'short' 한 주 15시간이 안 됨, 'first' 처음 나온 날을 모름, 'early' 1년이 안 됨
//   list 의 ours 는 급여대장에 적은 급여, own 은 급여대장에 없어서 여기에 적은 것, plain 은 정한 대로 준 금액, won 은 평균임금에 넣은 금액
//   list 의 more 는 그달에 더 준 돈 [{ what, won, key, on 넣기로 골랐는지, part 넣을 금액 }]. 선물인지 일한 몫인지 알 수 없어서 고른 것만 넣는다
//   mixed 는 한 주 15시간이 안 되던 때가 있었는지, ask 는 한 주 시간을 물어야 하는지, pace 는 급여대장에 적은 시간으로 본 한 주 평균(분)
export function leaving(data, person) {
  const { first, last, terms } = person;
  const saved = quitOf(person);
  const month = monthIn(last);
  const now = at(terms, month);
  const { five, split } = at(data.rules, month);
  const wageOf = ({ way, pay, meal, packed }) => (way === 'month' ? { way, wage: pay + meal, fixed: 0, packed: false } : { way, wage: pay, fixed: meal, packed });
  const hoursOf = ({ way, hours }) => (total(hours) ? hours : way === 'month' ? WEEKDAYS : WEEKDAYS.map(x => (x ? saved.week / 5 : 0)));
  const who = {
    first,
    last,
    ...wageOf(now),
    hours: hoursOf(now),
    split,
    five,
    bonus: saved.bonus,
    loose: saved.bonus > 0 && saved.loose,
    leave: saved.leave,
    small: Boolean(first) && isOld(first) && saved.small,
  };
  const week = total(who.hours);
  const pieces = quarter(last).map((x) => {
    const ours = paidIn(data, person, x);
    const which = monthIn(x.from);
    const within = ours !== undefined && isIn(person, which);
    const more = (within ? entryOf(data, person.id, which).more : []).filter(one => one.won > 0).map((one) => {
      const key = `${which}|${one.what}|${one.won}`; // 금액을 고치면 다시 고르게 한다
      return { ...one, key, on: saved.also.includes(key), part: x.from.endsWith('-01') ? one.won : up(one.won * x.days / x.of) };
    });
    return { ...x, ours, own: saved.paid[x.from], more, work: within ? reckon(data, person, which).sums.work : 0 };
  });
  const known = pieces.filter(x => x.work > 0);
  const common = {
    saved,
    who,
    first,
    last,
    five,
    years: first && first <= last ? yearsOf(first, last) : 1,
    ask: now.way === 'hour' && now.cut !== 'free' && !total(now.hours),
    pace: known.length > 0 ? total(known.map(x => x.work)) / total(known.map(x => (monthIn(x.from) === month ? x.days : x.of))) * 7 : 0,
  };
  const why = [
    [now.cut === 'free', 'free'],
    [now.way === 'sum', 'sum'],
    [!now.pay, 'pay'],
    [!week, 'week'],
    [week < LEAST * 60, 'short'],
    [!first || first > last, 'first'],
  ].find(([is]) => is)?.[1] ?? '';
  if (why) {
    return { ...common, why };
  }

  // 급여대장에 없는 달은 적은 금액을 쓰고, 적지 않았으면 급여대장에 처음 적은 약속대로 주었다고 본다
  const old = terms[0];
  const before = old.way === 'sum' || !old.pay ? who : { ...who, ...wageOf(old), hours: hoursOf(old) };
  const plain = severance({ ...before, hours: total(before.hours) ? before.hours : who.hours }).list.map(x => x.plain);
  const list = pieces.map((x, i) => ({ ...x, plain: plain[i], won: (x.ours ?? x.own ?? plain[i]) + total(x.more.filter(one => one.on).map(one => one.part)) }));
  const r = severance({ ...who, paid: Object.fromEntries(list.map(x => [x.from, x.won])) });
  return {
    ...common,
    ...r,
    list,
    why: last < r.turn ? 'early' : '',
    mixed: terms.some(({ way, hours }) => way !== 'sum' && total(hours) > 0 && total(hours) < LEAST * 60),
  };
}

// 그만두는 달과 그 앞의 달 가운데, 마지막 날까지는 급여를 주지 않는 달들. 마지막 달은 늘 들어 있다
export function lastPays(data, person) {
  const month = monthIn(person.last);
  return [moveMonth(month, -1), month].filter(x => isIn(person, x) && x <= LAST && (x === month || paydayOf(data, x) > person.last)).map((x) => {
    const [now, { paid }] = [reckon(data, person, x), entryOf(data, person.id, x)];
    return { month: x, payday: now.payday, net: now.net, rest: now.net - (paid?.won ?? 0), paid, late: now.payday > dueOf(person) };
  });
}

// 마지막 급여에 연말정산을 넣어야 하는데 아직 넣지 않았는지
export function unsettled(data, person) {
  return ['', 'lack'].includes(settlement(data, person).why) && !reckon(data, person, monthIn(person.last)).settle;
}
