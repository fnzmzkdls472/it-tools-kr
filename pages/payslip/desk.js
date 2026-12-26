// 읽은 급여대장과 손님이 고른 것을 모아 사람마다 명세서 한 장에 적을 것을 만든다. 화면과 떨어져 있어서 그대로 시험할 수 있다
import { comma } from '../phone/core/money.js';
import { countOf, flat } from './labels.js';
import { countsFrom, findPair, findWay, isKin, isNear, rateFrom, rateOf, sayWay, variesAt } from './ways.js';

const AS_IS = ['gross', 'cuts', 'net'];
const number = n => comma(Number(n.toFixed(2)));

// 일한 날과 시간 한 토막. '연장근로시간 12' → '연장근로 12시간'
export function sayWork(x) {
  const one = countOf(x);
  const name = x.label.replace(/\((?:시간|일|h|hr|hrs|회|일수|시간수)\)/i, '').trim();
  const short = one === '시간' ? name.replace(/\s*(?:총)?(?:시간|시간수|시수)$/, '').trim() : name;
  return `${short || (one === '시간' ? '일한 시간' : '일한 날')} ${number(x.n)}${one}`;
}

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
// 이 항목과 짝이 되는, 대장에 적힌 시간(이나 날수)의 칸. 그런 칸이 여럿이면(초등 시수, 중등 시수) 이름이 이어지는 것만 쓴다
function countIn(people, { key, label }, measure) {
  const keys = key !== 'base' ? [key] : measure === '일' ? ['days'] : ['hours'];
  const isIt = x => keys.includes(x.key) && (countOf(x) === '시간') === (measure === '시간');
  const names = Array.from(new Set(people.flatMap(x => x.work.filter(isIt).map(y => y.label))));
  const name = names.length > 1 ? names.find(x => isKin(x, label)) : names[0];
  return person => person.work.find(x => isIt(x) && x.label === name)?.n;
}
// choices: { items: { 항목 이름: { varies, how: 'hours' | 'text', by, unit, text } }, typed: { '항목|사람 번호': 시간이나 글 } }
// 돌려주는 값: [{ label, key, varies, how: 'auto' | 'hours' | 'text', by, unit, text, rows: [{ person, won, way 적을 글(비면 아직), n, rate, guess 금액을 나누어 셈한 시간인지 }], lacks 아직 못 적은 사람 }]
export function itemsOf(people, { items = {}, typed = {} } = {}) {
  const labels = new Map();
  people.forEach(person => person.earn.forEach((x) => {
    labels.set(x.label, [...labels.get(x.label) ?? [], { person, won: x.won, item: x }]);
  }));
  return Array.from(labels, ([label, list]) => {
    const mine = items[label] ?? {};
    const { key } = list[0].item;
    const guess = list.filter(({ person, item }) => variesAt(item, person));
    const found = findWay(people, label);
    const paid = list.filter(x => x.won > 0);
    const sure = key !== 'base' && paid.length > 0 && paid.every(x => ['hour', 'day'].includes(found.get(x.person)?.kind)); // 시급이나 일급에 날수를 곱한 금액이다
    const varies = mine.varies ?? (guess.length > 0 || sure);
    const rows = paid.filter(x => key !== 'base' || mine.varies || guess.includes(x));
    const pair = found.size || (key === 'base' && !varies) ? new Map() : findPair(people, label);
    const auto = !mine.how && rows.length > 0 && rows.every(x => found.has(x.person) || pair.has(x.person));
    const [inHours, inDays] = ['시간', '일'].map(x => countIn(people, { key, label }, x));
    const how = auto ? 'auto' : mine.how ?? (TIMED.includes(key) || rows.some(x => inHours(x.person) ?? inDays(x.person)) ? 'hours' : 'text');
    const by = mine.by ?? found.values().next().value?.by ?? (['base', 'weekly', 'annual', 'other', 'food', 'car'].includes(key) ? 1 : undefined); // 대장의 숫자로 드러난 것이 아니면 곱하는 값은 손님이 고른다
    const has = what => rows.some(x => x.person.rate.some(y => y.key === what));
    const byDay = !rows.some(x => inHours(x.person)) && ((key !== 'base' && rows.some(x => inDays(x.person))) || (has('day') && !has('hour')));
    const measure = mine.unit ?? (byDay ? '일' : '시간');
    const counts = how === 'hours' && by ? countsFrom(rows, by, measure, label) : new Map();
    const lines = rows.map(({ person, won }) => {
      const own = typed[`${label}|${person.i}|${how === 'text' ? 'text' : 'n'}`];
      const got = found.get(person);
      if (auto && pair.has(person)) {
        return { person, won, way: pair.get(person), sure: true };
      }
      if (how === 'text') {
        return { person, won, way: (own ?? mine.text ?? '').trim() };
      }
      if (own === null) { // 적힌 시간을 지웠다
        return { person, won, way: '' };
      }
      if (got && own === undefined && (auto || by === got.by)) { // 대장의 시간과 시급을 곱하면 금액이 되는 사람
        return { person, won, n: got.n, rate: got.rate, way: sayWay(got), sure: true };
      }
      const given = own ?? (measure === '일' ? inDays : inHours)(person);
      const count = given === undefined ? counts.get(person) : undefined; // 적힌 시간이 없으면 금액을 시급으로 나눈 것
      const n = given ?? count?.n;
      const told = count === undefined && n && by ? rateOf(person, measure, label) : undefined;
      const isTold = Boolean(told) && isNear(n * told * by, won);
      if (told && !isTold && own === undefined) { // 대장에 적힌 시급으로는 이 금액이 나오지 않는다. 단가를 지어내지 않고 묻는다
        return { person, won, n, way: '', gap: { rate: told, made: Math.round(n * told * by) } };
      }
      const rate = count?.rate ?? (isTold ? told : undefined) ?? (n && by ? rateFrom(won, n, by) : undefined);
      // 손님이 적은 시간으로 나눈 시급이 대장의 시급과 다르면 알린다
      return { person, won, n, rate, guess: Boolean(count), way: rate ? sayWay({ n, unit: measure, rate, by, day: count?.day }) : '', ...(told && !isTold ? { other: told } : {}) };
    });
    const off = mine.varies === false && (guess.length > 0 || sure); // 달라지는 항목으로 보이는데 꺼 둔 것
    // 기본급과 식대는 달마다 같은 분이 많다. 글로 한 분이라도 적었으면, 비워 둔 분은 달마다 같은 것으로 본다. 시간으로 적을 때는 시급 알바이니 그대로 알린다
    const spare = Boolean(mine.varies) && how === 'text' && ['base', 'food', 'car'].includes(key) && lines.some(x => x.way) ? lines.filter(x => !x.way && !x.gap).length : 0;
    return { label, key, varies, off, how, by, unit: measure, text: mine.text ?? '', rows: varies ? lines : [], count: list.length, spare, lacks: varies ? lines.filter(x => !x.way).length - spare : 0 };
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
    work: [...person.work.map(sayWork), ...person.rate.map(x => `${x.label} ${comma(x.won)}원`)],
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
