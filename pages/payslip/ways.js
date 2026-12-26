// 계산방법. 일한 날이나 시간에 따라 달라지는 항목은 어떻게 셈했는지 명세서에 적어야 한다(근로기준법 시행령 제27조의2 제5호)
// 대장에 시간과 시급이 있으면 곱해 보고 금액이 맞을 때만 저절로 적는다. 맞지 않으면 짐작하지 않고 손님에게 묻는다
import { comma } from '../phone/core/money.js';
import { countOf, flat } from './labels.js';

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
const isOwn = (count, label) => flat(count).replace(/\((?:시간|h|hr|일)\)$/i, '시간').replace(/(?:시간|시간수|시수|일수)$/, '') === flat(label);

// 이 항목이 일한 만큼 달라지는 것인지의 첫 짐작. 기본급은 시급이나 일급으로 주는 사람의 것만 달라진다.
// 시급의 209배이면 월급이고(기본급에 식대를 더해 209로 나누기도 한다), 통상시급은 월급에서 거꾸로 셈한 값이라서 일한 시간과 곱해 맞을 때만 시급으로 본다
export function variesAt({ key, label, won }, person) {
  if (person.work.some(x => isOwn(x.label, label))) {
    return true;
  }
  if (key !== 'base') {
    return VARIES.includes(key) || OTHER.test(flat(label));
  }
  const counts = person.work.filter(x => ['hours', 'days'].includes(x.key));
  const fixed = rate => [won, ...monthly(person).filter(Boolean).map(x => x.whole)].some(x => Math.abs(x / rate - HOURS) <= 1);
  return counts.length > 0 && person.rate.some(rate => counts.some(x => isNear(x.n * rate.won, won)) || (!fixed(rate.won) && !/통상/.test(flat(rate.label))));
}

// '12시간 × 11,000원 × 1.5'
export function sayWay({ n, unit = '시간', rate, by = 1, day }) {
  return [`${number(n)}${unit}`, day && `${number(day)}시간`, rate && `${number(rate)}원`, by !== 1 && by].filter(Boolean).join(' × ');
}

// 한 달에 209시간으로 나눈 시급. 어느 금액을 나누었는지 모르므로 몇 가지를 해 본다
function monthly(person) {
  const base = person.earn.filter(x => x.key === 'base').reduce((sum, x) => sum + x.won, 0);
  const every = person.earn.filter(x => !VARIES.includes(x.key) && !OTHER.test(flat(x.label)));
  const [all, fixed] = [every, every.filter(x => !BONUS.test(flat(x.label)))].map(list => list.reduce((sum, x) => sum + x.won, 0));
  const food = person.earn.filter(x => ['food', 'car'].includes(x.key)).reduce((sum, x) => sum + x.won, 0);
  // 상여는 한 달치로 셈하지 않는 회사가 많아서 넣지 않은 것부터 해 보고, 매달 주는 상여를 넣은 것은 맨 나중에 해 본다. 자리는 사람마다 같아야 한다
  return [base, fixed, fixed - food, base + food, all].map(whole => (whole > 0 ? { rate: whole / HOURS, whole } : undefined));
}

// 사람마다 이 항목의 금액을 만드는 시간 × 시급 × 곱하는 값을 찾는다. people: 같은 표의 사람들
// 돌려주는 값: Map(사람 → { n, unit, rate, by, day, whole }). 모두에게 같은 방법이 맞을 때만
export function findWay(people, label) {
  const own = people.map(person => [person, person.earn.find(x => x.label === label)]).filter(x => x[1]?.won > 0);
  if (!own.length) {
    return new Map();
  }
  const { key } = own[0][1];
  // 이름이 이어지는 칸이 있으면 그 칸만 해 본다. '중등 강의료' 의 금액이 '초등 시수' 로 우연히 맞아떨어지기도 한다
  const kin = (list) => {
    const mine = list.filter(x => isOwn(x.split('|')[1], label));
    const some = mine.length ? mine : list.filter(x => isKin(x.split('|')[1], label));
    return some.length ? some : list;
  };
  const counts = kin(Array.from(new Set(own.flatMap(([p]) => p.work.filter(x => x.key !== 'used').map(x => `${x.key}|${x.label}`)))));
  const rates = kin(Array.from(new Set(own.flatMap(([p]) => p.rate.map(x => `${x.key}|${x.label}`))))).map(x => [x.split('|')[0], x]);
  const fits = count => count.startsWith(`${key}|`) || isOwn(count.split('|')[1], label) ? 0 : key === 'base' && /^(?:hours|days)\|/.test(count) ? 0 : 2;
  const tries = [];
  counts.filter(x => fits(x) < 2 || (!['over', 'night', 'holiday', 'holidayOver', 'weekly', 'annual', 'late'].includes(x.split('|')[0]) && key === 'other')).forEach((count) => {
    const n = p => p.work.find(x => `${x.key}|${x.label}` === count)?.n;
    const unit = countOf({ key: count.split('|')[0], label: count.split('|')[1] }) || '시간';
    const daily = ['일', '공수'].includes(unit);
    [...rates, ...[0, 1, 2, 3, 4].map(x => ['month', x])].forEach(([kind, which]) => {
      const each = kind === 'day' && /단가/.test(which); // '단가' 는 시간마다일 수도, 하루마다일 수도 있다
      const of = kind === 'month' ? p => monthly(p)[which] : p => p.rate.filter(x => `${x.key}|${x.label}` === which).map(x => ({ rate: x.won }))[0];
      const bys = kind === 'day' ? [1, 1.5, 2, 0.5] : ['base', 'weekly', 'annual'].includes(key) ? [1] : key === 'other' ? [1, 1.5, 2] : TIMES;
      const days = daily && kind !== 'day' ? [8] : kind === 'day' && !daily && !each ? [] : [undefined];
      bys.forEach(by => days.forEach(day => tries.push({ n, unit, of, by, day, kind })));
    });
  });
  const seen = ({ n, unit, of, by, day, kind }, [person, item]) => {
    const [count, one] = [n(person), of(person)];
    const made = count && one ? count * (day ?? 1) * one.rate * by : Number.NaN;
    // 월급에서 셈한 시급은 여러 가지로 해 보는 것이라서, 한 분에게만 준 돈은 우연히 비슷해지기 쉽다. 그때는 거의 같아야 한다
    if (!(kind === 'month' && own.length < 2 ? Math.abs(made - item.won) <= 10 : isNear(made, item.won))) {
      return undefined;
    }
    return { n: count, unit, rate: one.rate, by, kind, ...(day ? { day } : {}), ...(one.whole ? { whole: one.whole } : {}) };
  };
  let best = [];
  for (const one of tries) {
    const got = own.map(x => seen(one, x));
    const good = got.filter(Boolean).length;
    if (good > best.filter(Boolean).length) {
      best = got;
    }
    if (good === own.length) {
      break;
    }
  }
  // 두 사람이 넘으면 거의 모두에게 맞아야 믿는다
  const good = best.filter(Boolean).length;
  return new Map(good && good * 10 >= own.length * 7 ? own.map(([person], i) => [person, best[i]]).filter(x => x[1]) : []);
}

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
export function findPair(people, label) {
  const own = people.map(person => ({ won: person.earn.find(x => x.label === label)?.won ?? 0, nums: new Map([...person.extra, ...person.work, ...person.rate.map(x => ({ label: x.label, n: x.won }))].map(x => [x.label, x.n])) })).filter(x => x.won > 0);
  const paid = people.filter(person => person.earn.some(x => x.label === label && x.won > 0));
  const names = Array.from(new Set(own.flatMap(x => Array.from(x.nums.keys()))));
  const pairs = names.flatMap(a => names.filter(b => b !== a && (RATIO.test(b) ? !RATIO.test(a) : /단가|당|시급|일급/.test(b) && UNITS.some(([test]) => test.test(a)))).map(b => [a, b]));
  const ratio = (b, n) => (RATIO.test(b) && n > 1 ? n / 100 : n);
  const good = pairs.sort((x, y) => y.filter(z => isKin(z, label)).length - x.filter(z => isKin(z, label)).length)
    .find(([a, b]) => own.every(({ won, nums }) => nums.has(a) && nums.has(b) && isNear(nums.get(a) * ratio(b, nums.get(b)), won)));
  if (!good || (own.length < 2 && !good.some(x => isKin(x, label)))) {
    return new Map();
  }
  const [a, b] = good;
  return new Map(own.map(({ nums }, i) => [paid[i], RATIO.test(b)
    ? `${a} ${number(nums.get(a))}원 × ${number(ratio(b, nums.get(b)) * 100)}%`
    : `${number(nums.get(a))}${UNITS.find(([test]) => test.test(a))[1]} × ${number(nums.get(b))}원`]));
}

// 이 사람의 시급(이나 일급). 과목마다 단가가 따로 있으면 이름이 이어지는 것만 쓴다
export function rateOf(person, unit, label) {
  const some = person.rate.filter(x => x.key === (unit === '일' ? 'day' : 'hour'));
  return (some.length > 1 ? some.find(x => isKin(x.label, label)) : some[0])?.won;
}

// 시급이나 일급을 아는데 몇 시간인지는 적혀 있지 않은 대장: 금액을 나누어 시간이나 날수를 거꾸로 셈한다. 딱 떨어질 때만 쓴다
// 시급 칸이 없으면 월급을 209시간으로 나누어 해 보는데, 이때는 모두에게 같은 방법이 맞아야 한다
// rows: [{ person, won }]. 돌려주는 값: Map(사람 → { n, rate, day })
export function countsFrom(rows, by, unit, label = '') {
  const fits = (won, rate, steps) => {
    const n = won / (rate * by);
    return steps.map(step => Math.round(n / step) * step).find(x => x >= 0.5 && x <= 400 && Math.abs(x * rate * by - won) <= Math.max(10, x * by / 2));
  };
  const day = unit === '일' ? 8 : 1;
  const found = new Map();
  rows.forEach(({ person, won }) => {
    const daily = unit === '일' ? rateOf(person, '일', label) : undefined;
    const hourly = rateOf(person, '시간', label);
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
      return new Map(rows.map(({ person }, i) => [person, { n: some[i] }]));
    }
  }
  return found;
}
