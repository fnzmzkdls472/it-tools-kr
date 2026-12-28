// 계산방법. 일한 날이나 시간에 따라 달라지는 항목은 어떻게 셈했는지 명세서에 적어야 한다(근로기준법 시행령 제27조의2 제5호)
// 대장에 시간과 시급이 있으면 곱해 보고 금액이 맞을 때만 저절로 적는다. 맞지 않으면 짐작하지 않고 손님에게 묻는다
import { comma } from '../phone/core/money.js';
import { countText, timeText } from './count.js';
import { countOf, flat, labelOf, unitsOf } from './labels.js';

export const TIMES = [1.5, 1, 2, 0.5, 2.5]; // 곱하는 값
const BONUS = /상여|보너스|명절|떡값/;
const HOURS = 209; // 주 40시간인 월급의 통상임금 산정 기준시간 수
const VARIES = ['over', 'night', 'holiday', 'holidayOver', 'weekly', 'annual'];
const OTHER = /인센티브|성과|커미션|수수료|판매|실적|당직|숙직|강사료|강의료|건수|일비|출장|추가|소급/;
const number = n => comma(Number(n.toFixed(2)));
export function isNear(made, won) {
  const gap = Math.abs(made - won);
  // 십 원, 백 원, 천 원 아래를 올리거나 버린 것까지 같은 것으로 본다
  return gap <= 10 || (won % 100 === 0 && gap < 100 && gap / won < 0.004) || (won % 1000 === 0 && gap < 1000 && gap / won < 0.004);
}

// '알바 급여 시간' 은 '알바 급여' 의 시간이다
const isOwn = (count, label) => flat(count).replace(/\((?:시간|분|h|hr|일)\)$/i, '시간').replace(/(?:시간|시간수|시수|일수)$/, '') === flat(label);

// 이 항목이 일한 만큼 달라지는 것인지의 첫 짐작. 기본급은 시급이나 일급으로 주는 사람의 것만 달라진다.
// 시급의 209배이면 월급이고(기본급에 식대를 더해 209로 나누기도 한다), 통상시급은 월급에서 거꾸로 셈한 값이라서 일한 시간과 곱해 맞을 때만 시급으로 본다
export function variesAt({ key, label, won }, person, { work, rate: rates } = person) {
  if (work.some(x => isOwn(x.label, label) && !(key === 'base' && Math.abs(x.n - HOURS) <= 1))) { // '기본급 209시간' 은 월급이다
    return true;
  }
  if (key !== 'base') {
    return VARIES.includes(key) || OTHER.test(flat(label));
  }
  const counts = work.filter(x => ['hours', 'days'].includes(x.key));
  const fixed = rate => [won, ...monthly(person).filter(Boolean).map(x => x.whole)].some(x => Math.abs(x / rate - HOURS) <= 1);
  return counts.length > 0 && rates.some(rate => counts.some(x => isNear(x.n * rate.won, won)) || (!fixed(rate.won) && !/통상/.test(flat(rate.label))));
}

// '12시간 × 11,000원 × 1.5', '12시간 20분 × 12,002원 × 1.5'
export function sayWay({ n, unit = '시간', rate, by = 1, day }) {
  return [countText(n, unit), day && timeText(day), rate && `${number(rate)}원`, by !== 1 && by].filter(Boolean).join(' × ');
}

// 한 달에 209시간으로 나눈 시급. 어느 금액을 나누었는지 모르므로 몇 가지를 해 본다
function divide(person) {
  const base = person.earn.filter(x => x.key === 'base').reduce((sum, x) => sum + x.won, 0);
  const every = person.earn.filter(x => !VARIES.includes(x.key) && !OTHER.test(flat(x.label)));
  const [all, fixed] = [every, every.filter(x => !BONUS.test(flat(x.label)))].map(list => list.reduce((sum, x) => sum + x.won, 0));
  const food = person.earn.filter(x => ['food', 'car'].includes(x.key)).reduce((sum, x) => sum + x.won, 0);
  // 상여는 한 달치로 셈하지 않는 회사가 많아서 넣지 않은 것부터 해 보고, 매달 주는 상여를 넣은 것은 맨 나중에 해 본다. 자리는 사람마다 같아야 한다
  return [base, fixed, fixed - food, base + food, all].map(whole => (whole > 0 ? { rate: whole / HOURS, whole } : undefined));
}
const divided = new WeakMap(); // 항목마다 같은 셈을 되풀이하지 않게 사람마다 한 번만 셈한다
function monthly(person) {
  if (!divided.has(person)) {
    divided.set(person, divide(person));
  }
  return divided.get(person);
}

// ---- 시간 칸과 항목의 짝
export const spotOf = (person, x) => `${person.table ?? 0}|${x.i ?? `${x.key}|${x.label}`}`; // 표마다의 칸을 부르는 이름
const nameIn = x => x.name ?? x.label; // 앞에 묶음 이름을 붙이기 앞의 이름
export const isVague = x => x.unit === undefined ? unitsOf(x).vague : Boolean(x.vague);
// 표마다 어떤 칸이 있는지: Map(표 → { work, earn, rate: Map(자리 → 칸) })
function tablesOf(people) {
  const tables = new Map();
  people.forEach((person) => {
    const one = tables.get(person.table) ?? { work: new Map(), earn: new Map(), rate: new Map() };
    ['work', 'earn', 'rate'].forEach(kind => person[kind].forEach(x => x.i !== undefined && one[kind].set(x.i, x)));
    tables.set(person.table, one);
  });
  return tables;
}
// 이름이 같은 시간 칸이 여럿이면('평일' 과 '휴일' 아래의 '연장시간') 이 항목에서 그 칸들을 무엇으로 볼지: Map(칸의 자리 → { key 뜻, own 이 항목의 것이 틀림없는지 }. 남의 것이면 null)
// 항목이 같은 윗제목 아래에 있으면 그것만 쓰고, 항목도 그만큼 되풀이되면 차례대로 짝짓는다
// 둘 다 아니면 윗제목까지 붙인 이름으로 본다. 근태의 '휴일 > 연장시간' 은 연장수당이 아니라 휴일연장수당의 시간이다
// 다른 칸의 시간으로도 금액이 맞아떨어지기도 해서(16시간 × 0.5 와 4시간 × 2) 남의 것은 해 보지도 않는다
function sensesOf({ work, earn }, item) {
  const order = list => list.sort((a, b) => a.i - b.i);
  const isFit = key => item.key === 'base' ? ['hours', 'days'].includes(key) : key === item.key;
  const siblings = order(Array.from(earn.values()).filter(x => x.key === item.key && (x.key !== 'other' || x.label === item.label))).map(x => x.i);
  const names = new Map();
  work.forEach(x => names.set(`${x.key}|${nameIn(x)}`, [...names.get(`${x.key}|${nameIn(x)}`) ?? [], x]));
  return new Map(Array.from(names.values()).filter(x => x.length > 1 || x[0].over).flatMap((twins) => {
    const near = twins.filter(x => x.over && (item.groups ?? []).some(y => flat(y) === flat(x.over)));
    const mine = near.length ? near : twins.length > 1 && siblings.length === twins.length ? [order(twins)[siblings.indexOf(item.i)]] : [];
    if (mine.length) {
      return twins.map(x => [x.i, mine.includes(x) ? { key: x.key, own: isFit(x.key) } : null]);
    }
    const kin = twins.filter(x => isKin(x.label, item.label)); // '1주 연장수당' 과 '1주 연장시간'
    return twins.map(x => [x.i, kin.length && !kin.includes(x) ? null : { key: kin.length && isFit(x.key) ? x.key : labelOf(x.label)?.key ?? x.key }]);
  }));
}
// '평일' 과 '주말' 아래마다 '시급 | 시간 | 급여' 가 따로 적힌 대장에서, 급여마다 같은 묶음 아래의 시간과 시급: Map(급여의 자리 → { work, rate 그 칸들의 자리 })
// 묶음에 급여가 하나뿐일 때만. '연장시간' 처럼 제 이름이 있는 시간은 급여의 것이 아니다
function blocksOf({ work, earn, rate }) {
  const isBase = x => x.key === 'base';
  const isCount = x => ['hours', 'days'].includes(x.key) || (x.groups ?? []).some(y => flat(y) === flat(nameIn(x)));
  const under = (map, name, isIt = Boolean) => Array.from(map.values()).filter(x => isIt(x) && (x.groups ?? []).some(y => flat(y) === name)).map(x => x.i);
  return new Map(Array.from(earn.values()).filter(isBase).flatMap(({ i, groups }) => {
    const name = (groups ?? []).map(flat).reverse().find(x => under(work, x, isCount).length);
    return name && under(earn, name, isBase).length === 1 ? [[i, { work: under(work, name, isCount), rate: under(rate, name) }]] : [];
  }));
}
// 그 가운데 이 항목에 쓸 것. own 같은 묶음의 시간, taken 다른 급여와 짝이 지어진 시간(곱해서 맞을 때만 쓴다)
function shareOf(blocks, item) {
  const mine = blocks.get(item.i);
  const [works, rates] = ['work', 'rate'].map(kind => new Set(Array.from(blocks.values()).flatMap(x => x[kind])));
  const isBase = item.key === 'base';
  const some = (list, isIt) => list.some(isIt) ? list.filter(isIt) : list;
  return {
    work: list => mine
      ? list.filter(x => mine.work.includes(x.i)).map(x => ({ ...x, key: x.key === 'days' ? 'days' : 'hours', own: true }))
      : isBase ? list.filter(x => !works.has(x.i)) : works.size ? list.map(x => works.has(x.i) ? { ...x, taken: true } : x) : list,
    rate: list => mine?.rate.length ? list.filter(x => mine.rate.includes(x.i)) : isBase ? some(list, x => !rates.has(x.i)) : list,
  };
}
// 항목이 적힌 줄들: [{ person, item, won, work 와 rate 이 항목에 쓸 수 있는 시간과 시급, lane 이름이 같은 항목이 여럿일 때 몇 번째 칸인지 }]
export function rowsOf(people) {
  const tables = tablesOf(people);
  const known = new Map();
  return people.flatMap(person => person.earn.map((item) => {
    if (item.i === undefined) {
      return { person, item, won: item.won, work: person.work, rate: person.rate, lane: 0 };
    }
    const spot = spotOf(person, item);
    if (!known.has(spot)) {
      const one = tables.get(person.table);
      one.blocks = one.blocks ?? blocksOf(one);
      known.set(spot, { senses: sensesOf(one, item), share: shareOf(one.blocks, item), lane: Array.from(one.earn.values()).filter(x => x.label === item.label && x.i < item.i).length });
    }
    const { senses, share, lane } = known.get(spot);
    const work = senses.size ? person.work.filter(x => senses.get(x.i) !== null).map(x => ({ ...x, ...senses.get(x.i) })) : person.work;
    return { person, item, won: item.won, work: share.work(work), rate: share.rate(person.rate), lane };
  }));
}
// 이름이 같은 칸이 한 분에게 둘 남았으면 어느 것인지 모른다
function pick(work, isIt) {
  const some = work.filter(isIt);
  return some.length === 1 ? some[0] : undefined;
}

// 이 항목과 짝이 되는, 대장에 적힌 시간(이나 날수). 그런 칸이 여럿이면(초등 시수, 중등 시수) 이름이 이어지는 것만 쓴다
// units: 곱해 보거나 손님이 골라서 알게 된 단위. measure 가 빈 글이면 시간인지 날인지 모르는 칸을 찾는다
export function countIn(rows, { key, label }, measure, units) {
  const keys = key === 'base' ? ['hours', 'days'] : [key];
  const isIt = (person, x) => !x.taken && keys.includes(x.key) && (measure === '일' ? ['일', '공수'] : [measure]).includes(units.get(spotOf(person, x)) ?? countOf(x));
  const names = Array.from(new Set(rows.flatMap(({ person, work }) => work.filter(x => !x.own && isIt(person, x)).map(nameIn))));
  const name = names.length > 1 || key === 'other' ? names.find(x => isOwn(x, label)) ?? names.find(x => isKin(x, label)) : names[0];
  return ({ person, work }) => (pick(work, x => x.own && isIt(person, x)) ?? pick(work, x => !x.own && isIt(person, x) && nameIn(x) === name))?.n;
}

// ---- 곱해 보기
// 사람마다 이 항목의 금액을 만드는 시간 × 시급 × 곱하는 값을 찾는다. rows: 같은 항목이 적힌 줄들. 한 분이 한 줄이다
// 돌려주는 값: Map(사람 → { n, unit, rate, by, day, kind, from 시간이 적힌 칸 }). 모두에게 같은 방법이 맞을 때만
// kind: 'hour' 와 'day' 는 대장에 적힌 시급과 일급, 'month' 는 월급을 209시간으로 나누어 우리가 셈해 본 시급이다
export function wayOf(rows) {
  const own = rows.filter(x => x.won > 0);
  if (!own.length) {
    return new Map();
  }
  const { key, label } = own[0].item;
  // 이름이 이어지는 칸이 있으면 그 칸만 해 본다. '중등 강의료' 의 금액이 '초등 시수' 로 우연히 맞아떨어지기도 한다
  const kin = (list) => {
    const mine = list.filter(x => isOwn(x.split('|')[1], label));
    const some = mine.length ? mine : list.filter(x => isKin(x.split('|')[1], label));
    return some.length ? some : list;
  };
  const namesOf = isIt => Array.from(new Set(own.flatMap(({ work }) => work.filter(isIt).map(x => `${x.key}|${nameIn(x)}`))));
  const sure = namesOf(x => x.own); // 같은 묶음이나 차례로 짝이 정해진 시간
  const counts = sure.length ? sure : kin(namesOf(x => x.key !== 'used'));
  const rates = kin(Array.from(new Set(own.flatMap(({ rate }) => rate.map(x => `${x.key}|${x.label}`))))).map(x => [x.split('|')[0], x]);
  const fits = count => count.startsWith(`${key}|`) || isOwn(count.split('|')[1], label) ? 0 : key === 'base' && /^(?:hours|days)\|/.test(count) ? 0 : 2;
  const months = key === 'base' ? [] : [0, 1, 2, 3, 4]; // 기본급을 기본급의 209분의 1로 나누면 누구나 209시간이 된다
  const tries = [];
  counts.filter(x => fits(x) < 2 || (!['over', 'night', 'holiday', 'holidayOver', 'weekly', 'annual', 'late'].includes(x.split('|')[0]) && key === 'other')).forEach((count) => {
    const at = work => pick(work, x => `${x.key}|${nameIn(x)}` === count);
    const both = own.some(({ work }) => work.some(x => `${x.key}|${nameIn(x)}` === count && isVague(x)));
    [...rates, ...months.map(x => ['month', x])].forEach(([kind, which]) => {
      const each = kind === 'day' && /단가/.test(which); // '단가' 는 시간마다일 수도, 하루마다일 수도 있다
      const of = kind === 'month' ? ({ person }) => [monthly(person)[which]].filter(Boolean) : ({ rate }) => rate.filter(x => `${x.key}|${x.label}` === which).map(x => ({ rate: x.won }));
      const bys = kind === 'day' ? [1, 1.5, 2, 0.5] : ['base', 'weekly', 'annual'].includes(key) ? [1] : key === 'other' ? [1, 1.5, 2] : TIMES;
      // '휴일' 이라고만 적힌 칸은 시간과 날을 둘 다 곱해 본다
      bys.forEach(by => (both ? ['시간', '일'] : ['']).forEach(as => tries.push({ at, as, of, by, kind, each })));
    });
  });
  const seen = ({ at, as, of, by, kind, each }, row) => {
    const { won, work } = row;
    const from = at(work);
    if (!from) {
      return undefined;
    }
    const unit = (isVague(from) ? as : countOf(from)) || '시간';
    const daily = ['일', '공수'].includes(unit);
    const day = daily && kind !== 'day' ? 8 : undefined;
    // 월급에서 셈한 시급은 여러 가지로 해 보는 것이라서, 한 분에게만 준 돈은 우연히 비슷해지기 쉽다. 그때는 거의 같아야 한다
    const isMade = made => kind === 'month' && own.length < 2 ? Math.abs(made - won) <= 10 : isNear(made, won);
    const one = kind === 'day' && !daily && !each ? undefined : of(row).find(x => isMade(from.n * (day ?? 1) * x.rate * by));
    return one && { n: from.n, unit, rate: one.rate, by, kind, from, ...(day ? { day } : {}), ...(one.whole ? { whole: one.whole } : {}) };
  };
  // 두 사람이 넘으면 거의 모두에게 맞아야 믿는다
  const pickBest = (list) => {
    let best = { good: 0, got: [] };
    for (const one of list) {
      const got = own.map(x => seen(one, x));
      const good = got.filter(Boolean).length;
      best = good > best.good ? { good, got } : best;
      if (good === own.length) {
        break;
      }
    }
    return best.good && best.good * 10 >= own.length * 7 ? own.map(({ person }, i) => [person, best.got[i]]).filter(x => x[1]) : [];
  };
  // 대장에 적힌 시급으로 거의 모두 맞으면 그것을 쓴다. 맞지 않는 분은 셈해 본 시급으로 맞추지 않고 다르다고 알린다
  const written = pickBest(tries.filter(x => x.kind !== 'month'));
  return new Map(written.length ? written : pickBest(tries.filter(x => x.kind === 'month')));
}
const only = (people, label) => people.map(person => ({ person, item: person.earn.find(x => x.label === label), work: person.work, rate: person.rate })).filter(x => x.item).map(x => ({ ...x, won: x.item.won }));
export const findWay = (people, label) => wayOf(only(people, label));

// 시간만 아는 경우: 금액을 시간과 곱하는 값으로 나누면 한 시간에 얼마로 셈했는지 나온다
export function rateFrom(won, n, by = 1) {
  const rate = won / (n * by);
  const whole = Math.round(rate);
  return isNear(whole * n * by, won) && Math.abs(whole * n * by - won) <= 10 ? whole : Number(rate.toFixed(2));
}

// 이름의 앞이 같은 칸. '중등 강의료' 와 '중등 시수', '연장수당' 과 '연장시간'
const root = x => flat(x).replace(/\(.*?\)/g, '').replace(/(?:근로|근무|강의|수업)?(?:수당|시간수|시간|시수|일수|횟수|건수|단가|시급|금액|료|비|급)$/, '');
export function isKin(a, b) {
  const [one, two] = [root(a), root(b)];
  return Boolean(one && two) && (one.startsWith(two) || two.startsWith(one));
}

// 시간과 시급으로 찾지 못한 항목은 대장의 다른 숫자 칸 둘을 곱해 본다: 총매출 × 인센율, 판매 건수 × 건당 금액
// 두 사람 넘게 모두 맞아야 믿는다. 돌려주는 값: Map(사람 → 적을 글)
const RATIO = /율|%|퍼센트/;
const UNITS = [[/시간|시수|\(h/i, '시간'], [/건/, '건'], [/회|횟수|번수/, '회'], [/공수/, '공수'], [/일수|날/, '일'], [/인원|명/, '명'], [/개수|수량/, '개']];
export function pairOf(rows) {
  const own = rows.filter(x => x.won > 0).map(({ person, won, work }) => ({ person, won, nums: new Map([...person.extra, ...work, ...person.rate.map(x => ({ label: x.label, n: x.won }))].map(x => [x.label, x.n])) }));
  const { label } = rows[0]?.item ?? {};
  const names = Array.from(new Set(own.flatMap(x => Array.from(x.nums.keys()))));
  const pairs = names.flatMap(a => names.filter(b => b !== a && (RATIO.test(b) ? !RATIO.test(a) : /단가|당|시급|일급/.test(b) && UNITS.some(([test]) => test.test(a)))).map(b => [a, b]));
  const ratio = (b, n) => (RATIO.test(b) && n > 1 ? n / 100 : n);
  const good = pairs.sort((x, y) => y.filter(z => isKin(z, label)).length - x.filter(z => isKin(z, label)).length)
    .find(([a, b]) => own.every(({ won, nums }) => nums.has(a) && nums.has(b) && isNear(nums.get(a) * ratio(b, nums.get(b)), won)));
  if (!good || (own.length < 2 && !good.some(x => isKin(x, label)))) {
    return new Map();
  }
  const [a, b] = good;
  return new Map(own.map(({ person, nums }) => [person, RATIO.test(b)
    ? `${a} ${number(nums.get(a))}원 × ${number(ratio(b, nums.get(b)) * 100)}%`
    : `${countText(nums.get(a), UNITS.find(([test]) => test.test(a))[1])} × ${number(nums.get(b))}원`]));
}
export const findPair = (people, label) => pairOf(only(people, label));

// 이 사람이나 이 줄의 시급(이나 일급). 과목마다 단가가 따로 있으면 이름이 이어지는 것만 쓴다
export function rateOf({ rate }, unit, label) {
  const some = rate.filter(x => x.key === (unit === '일' ? 'day' : 'hour'));
  return (some.length > 1 ? some.find(x => isKin(x.label, label)) : some[0])?.won;
}

// 시급이나 일급을 아는데 몇 시간인지는 적혀 있지 않은 대장: 금액을 나누어 시간이나 날수를 거꾸로 셈한다. 딱 떨어질 때만 쓴다
// 시급 칸이 없으면 월급을 209시간으로 나누어 해 보는데, 이때는 모두에게 같은 방법이 맞아야 하고 우리가 셈해 본 값(month)이라고 적어 둔다
// rows: [{ person, won }]. 돌려주는 값: Map(사람 → { n, rate, day, month })
export function countsFrom(rows, by, unit, label = '') {
  const fits = (won, rate, steps) => {
    const n = won / (rate * by);
    return steps.map(step => Math.round(n / step) * step).find(x => x >= 0.5 && x <= 400 && Math.abs(x * rate * by - won) <= Math.max(10, x * by / 2));
  };
  const day = unit === '일' ? 8 : 1;
  const found = new Map();
  rows.forEach(({ person, won, rate = person.rate }) => {
    const daily = unit === '일' ? rateOf({ rate }, '일', label) : undefined;
    const hourly = rateOf({ rate }, '시간', label);
    const n = daily ? fits(won, daily, [1, 0.5, 0.25]) : hourly ? fits(won, hourly * day, unit === '일' ? [1, 0.5] : [1, 0.5, 0.25, 0.1]) : undefined;
    n && found.set(person, { n: Number(n.toFixed(2)), rate: daily ?? hourly, ...(daily || day === 1 ? {} : { day }) });
  });
  if (found.size || rows.some(({ person }) => person.rate.length || person.earn.some(x => x.label === label && x.key === 'base'))) { // 기본급을 기본급의 209분의 1로 나누면 누구나 209시간이 된다
    return found;
  }
  for (const which of [0, 1, 2, 3, 4]) {
    const some = rows.map(({ person, won }) => {
      const rate = monthly(person)[which]?.rate;
      return rate && fits(won, rate * day, [1, 0.5]);
    });
    if (some.length && some.every(Boolean)) {
      return new Map(rows.map(({ person }, i) => [person, { n: some[i], month: true }]));
    }
  }
  return found;
}
