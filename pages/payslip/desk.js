// 읽은 급여대장과 손님이 고른 것을 모아 사람마다 명세서 한 장에 적을 것을 만든다. 화면과 떨어져 있어서 그대로 시험할 수 있다
import { comma } from '../phone/core/money.js';
import { sayWork } from './count.js';
import { flat } from './labels.js';
import { countIn, countsFrom, isNear, isVague, pairOf, rateFrom, rateOf, rowsOf, sayWay, spotOf, variesAt, wayOf } from './ways.js';

const AS_IS = ['gross', 'cuts', 'net'];
export { sayWork };

// ---- 이름이 같은 사람
export function twinsOf(people) {
  const seen = new Map();
  people.forEach(x => seen.set(flat(x.name), [...seen.get(flat(x.name)) ?? [], x]));
  return new Set(Array.from(seen.values()).filter(x => x.length > 1).flat());
}
// 이름이 같은데 사번도 생년월일도 없어서 누구 것인지 모르는 사람
export function unclear(people, marks) {
  const twins = twinsOf(people);
  const tag = x => flat([x.id || x.birth, marks[x.i]].filter(Boolean).join(' ')); // 사번까지 같게 적힌 두 분은 손님이 적은 말로 가른다
  return people.filter(x => twins.has(x) && (!tag(x) || people.some(y => y !== x && flat(y.name) === flat(x.name) && tag(y) === tag(x))));
}

// ---- 달라지는 항목과 계산방법
const TIMED = ['over', 'night', 'holiday', 'holidayOver', 'weekly', 'annual', 'base'];
const ONCE = ['base', 'weekly', 'annual', 'other', 'food', 'car']; // 보통은 곱하는 값 없이 시간에 시급만 곱하는 항목
function sorted(list, by) {
  const out = new Map();
  list.forEach(x => out.has(by(x)) ? out.get(by(x)).push(x) : out.set(by(x), [x]));
  return out;
}
// choices: { items: { 항목 이름: { varies, how: 'hours' | 'text', by, unit, text } }, typed: { '항목|사람 번호': 시간이나 글 } }
// 돌려주는 값: [{ label, key, varies, how: 'auto' | 'hours' | 'text', by, unit 시간인지 날인지(모르면 빈 글), text, rows, lacks 아직 못 적은 사람,
//   maybe 월급을 209시간으로 나누어 셈해 보니 맞는 곱하는 값. 대장에 없는 시급이라서 손님이 고르기 전에는 적지 않는다, units 곱해 보고 알게 된 칸의 단위 }]
// rows: [{ person, won, way 적을 글(비면 아직), n, rate, guess 금액을 나누어 셈한 시간인지, basis }]
//   basis: 시급이 어디서 온 것인지. 'rate' 대장에 적힌 시급이나 일급, 'month' 월급을 209시간으로 나누어 셈한 것, 'won' 금액을 시간으로 나누어 셈한 것
export function itemsOf(people, { items = {}, typed = {} } = {}) {
  const units = new Map();
  const list = Array.from(sorted(rowsOf(people), x => x.item.label), ([label, all]) => {
    const mine = items[label] ?? {};
    const { key } = all[0].item;
    const paid = all.filter(x => x.won > 0);
    const guess = new Set(all.filter(x => variesAt(x.item, x.person)));
    const rows = paid.filter(x => key !== 'base' || mine.varies || guess.has(x));
    const lanes = Array.from(sorted(rows, x => x.lane).values());
    // 이름이 같은 항목이 한 분에게 둘 있어도 칸마다 따로 찾는다. seek: 줄들 → Map(사람 → 찾은 것)
    const each = seek => new Map(lanes.flatMap((some) => {
      const got = seek(some);
      return some.filter(x => got.has(x.person)).map(x => [x, got.get(x.person)]);
    }));
    const found = each(wayOf);
    found.forEach(({ from, unit }, { person }) => isVague(from) && units.set(spotOf(person, from), unit));
    return { label, key, mine, all, paid, guess, rows, each, found };
  });
  // 손님이 '날' 이라고 골라 준 항목의 시간 칸도 날이다
  list.filter(x => x.mine.unit).forEach(({ key, mine, rows }) => rows.forEach(({ person, work }) => work.filter(x => x.key === key && isVague(x) && !units.has(spotOf(person, x))).forEach(x => units.set(spotOf(person, x), mine.unit))));
  return list.map(({ label, key, mine, all, paid, guess, rows, each, found }) => {
    const isWritten = x => ['hour', 'day'].includes(found.get(x)?.kind); // 대장에 적힌 시급이나 일급을 곱한 금액이다
    const sure = key !== 'base' && paid.length > 0 && paid.every(isWritten);
    const varies = mine.varies ?? (guess.size > 0 || sure);
    const pair = found.size || (key === 'base' && !varies) ? new Map() : each(pairOf);
    const auto = !mine.how && rows.length > 0 && rows.every(x => isWritten(x) || pair.has(x));
    const [inHours, inDays, inSome] = ['시간', '일', ''].map(x => countIn(people, { key, label }, x, units));
    const how = auto ? 'auto' : mine.how ?? (TIMED.includes(key) || rows.some(x => inHours(x) ?? inDays(x)) ? 'hours' : 'text');
    const has = what => rows.some(x => x.person.rate.some(y => y.key === what));
    const byDay = !rows.some(inHours) && ((key !== 'base' && rows.some(inDays)) || (has('day') && !has('hour')));
    const vague = how === 'hours' && !mine.unit && !rows.some(x => inHours(x) ?? inDays(x)) && rows.some(inSome);
    const measure = mine.unit ?? (vague ? '' : byDay ? '일' : '시간');
    // 대장의 숫자로 드러난 것이 아니면 곱하는 값은 손님이 고른다
    const first = Array.from(found.values())[0];
    const told = mine.by ?? (first?.kind === 'month' ? undefined : first?.by) ?? (ONCE.includes(key) ? 1 : undefined);
    const tried = how === 'hours' && told && measure ? each(some => countsFrom(some, told, measure, label)) : new Map();
    // 시간도 시급도 대장에 없어서 월급으로 셈해 본 것은, 손님이 곱하는 값을 골랐을 때만 쓴다
    const isTried = mine.by === undefined && Array.from(tried.values()).some(x => x.month);
    const [by, counts] = isTried ? [undefined, new Map()] : [told, tried];
    const maybe = isTried ? told : mine.by === undefined && first?.kind === 'month' ? first.by : undefined;
    const lines = rows.map((row) => {
      const { person, won } = row;
      const own = typed[`${label}|${person.i}|${how === 'text' ? 'text' : 'n'}`];
      const got = found.get(row);
      if (auto && pair.has(row)) {
        return { person, won, way: pair.get(row), sure: true, basis: 'rate' };
      }
      if (how === 'text') {
        return { person, won, way: (own ?? mine.text ?? '').trim() };
      }
      if (own === null) { // 적힌 시간을 지웠다
        return { person, won, way: '' };
      }
      const isUnsure = got?.kind === 'month' && (!mine.by || rateOf(person, '시간', label)); // 셈해 본 시급은 손님이 곱하는 값을 골랐고, 대장에 그분의 시급이 없을 때만 쓴다
      if (got && own === undefined && (auto || by === got.by) && !isUnsure) { // 대장의 시간과 시급을 곱하면 금액이 되는 사람
        return { person, won, n: got.n, rate: got.rate, way: sayWay(got), ...(isWritten(row) ? { sure: true, basis: 'rate' } : { basis: 'month' }) };
      }
      const given = own ?? { 일: inDays, 시간: inHours }[measure]?.(row) ?? (vague ? inSome(row) : undefined);
      if (vague) { // 시간인지 날인지 모르는 채로 '1시간 × 88,000원' 이라고 적지 않는다
        return { person, won, n: given, way: '' };
      }
      const count = given === undefined ? counts.get(row) : undefined; // 적힌 시간이 없으면 금액을 시급으로 나눈 것
      const n = given ?? count?.n;
      const rated = count === undefined && n && by ? rateOf(person, measure, label) : undefined;
      const isTold = Boolean(rated) && isNear(n * rated * by, won);
      if (rated && !isTold && own === undefined) { // 대장에 적힌 시급으로는 이 금액이 나오지 않는다. 단가를 지어내지 않고 묻는다
        return { person, won, n, way: '', gap: { rate: rated, made: Math.round(n * rated * by) } };
      }
      const written = count?.rate ?? (isTold ? rated : undefined);
      const rate = written ?? (n && by ? rateFrom(won, n, by) : undefined);
      // 손님이 적은 시간으로 나눈 시급이 대장의 시급과 다르면 알린다
      return { person, won, n, rate, guess: Boolean(count), way: rate ? sayWay({ n, unit: measure, rate, by, day: count?.day }) : '', ...(rate ? { basis: written ? 'rate' : count?.month ? 'month' : 'won' } : {}), ...(rated && !isTold ? { other: rated } : {}) };
    });
    const off = mine.varies === false && (guess.size > 0 || sure); // 달라지는 항목으로 보이는데 꺼 둔 것
    // 기본급과 식대는 달마다 같은 분이 많다. 글로 한 분이라도 적었으면, 비워 둔 분은 달마다 같은 것으로 본다. 시간으로 적을 때는 시급 알바이니 그대로 알린다
    const spare = Boolean(mine.varies) && how === 'text' && ['base', 'food', 'car'].includes(key) && lines.some(x => x.way) ? lines.filter(x => !x.way && !x.gap).length : 0;
    return { label, key, varies, off, how, by, unit: measure, text: mine.text ?? '', rows: varies ? lines : [], count: all.length, spare, lacks: varies ? lines.filter(x => !x.way).length - spare : 0, units, ...(maybe ? { maybe } : {}), ...(vague ? { vague } : {}) };
  });
}

// ---- 한 장
// head: { month, kind, payday, firm, note, foot, example }. person 이 맞지 않거나 합계가 없으면 항목을 더한 값을 적는다
// 명세서에 찍는 합계. 대장에 적힌 것이 맞으면 그것을 쓰고, 없거나 맞지 않으면 항목을 더한 값을 쓴다
export function totalOf({ listed, made, state, ...person }) {
  const over = side => person[side].filter(x => x.beyond).reduce((sum, x) => sum + x.won, 0);
  const more = { gross: over('earn'), cuts: over('cut'), net: 0 };
  return Object.fromEntries(AS_IS.map(x => [x, ['off', 'bare'].includes(state) || listed[x] === null ? made[x] : listed[x] + more[x]]));
}
export function slipOf(person, head, items, marks = {}) {
  const facts = [['성명', person.name], ['생년월일', person.birth], ['사번', person.id], ['부서', person.dept], ['직급', person.rank], ['구별', marks[person.i] ?? '']];
  return {
    ...head,
    facts: facts.filter(x => x[1]),
    earn: person.earn.map(x => [x.label, x.won]),
    cut: person.cut.map(x => [x.label, x.won]),
    ...totalOf(person),
    work: [...person.work.map(x => sayWork(x, items[0]?.units.get(spotOf(person, x)))), ...person.rate.map(x => `${x.label} ${comma(x.won)}원`)],
    ways: items.filter(x => x.varies).flatMap(({ label, rows }) => rows.filter(x => x.person === person && x.way).map(x => [label, x.way, x.won])),
  };
}

// 이 사람의 명세서에 아직 비어 있는 것
export function lacksOf(person, head, items) {
  return [
    !head.firm && '회사 이름',
    !head.month && '몇 월분',
    !head.payday && '지급일',
    ...items.filter(x => x.varies && x.rows.some(y => y.person === person && !y.way && (!x.spare || y.gap))).map(x => `${x.label} 계산방법`),
  ].filter(Boolean);
}

// 파일 이름에 쓸 말. 이름이 같은 사람은 사번이나 생년월일을 붙인다
export function callOf(person, twins, marks = {}) {
  const more = twins.has(person) ? [person.id || person.birth, marks[person.i]].filter(Boolean).join(' ') : '';
  return more ? `${person.name} ${more}` : person.name;
}
