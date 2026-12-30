// 재료 한 줄과 메뉴 하나에 적은 글자를 읽어 셈한다. 식은 cost.js 에 있다. 읽지 못한 것은 0 으로 넘기지 않고 무엇이 빠졌는지 알린다
import { readAmount } from '../calc/shared.js';
import { comma } from '../phone/core/money.js';
import { UNITS, WAYS, costOf, each, sell } from './cost.js';

export const LIMIT = 1e8; // 산 값과 판매가는 1억 원보다 적게
export const MOST = 1e6; // 산 양과 쓰는 양

// 사람들이 양 뒤에 붙여 적는 말. 낱개로 세는 것은 모두 '개'다
const NAMES = Object.fromEntries([
  ['kg', 'kg 킬로 키로 킬로그램 키로그램'],
  ['g', 'g 그램 그람'],
  ['L', 'l 리터'],
  ['ml', 'ml 밀리 미리 밀리리터 cc'],
  ['개', '개 장 매 봉 봉지 병 캔 팩 포 모 단 마리 알 구 줄 쪽 ea'],
].flatMap(([unit, words]) => words.split(' ').map(word => [word, unit])));

const NUMBER = /^(?:\d{1,3}(?:,\d{3})+(?:\.\d{0,3})?|\d+(?:\.\d{0,3})?|\.\d{1,3})$/;

// '1,500' '1.5' '10kg' '1/2' '반 개' → { n, unit }. 빈칸이면 n 은 0, 못 읽으면 NaN 이다. 단위를 함께 적지 않았으면 unit 이 없다
export function quantity(text) {
  const s = text.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const [, number, name] = s.match(/^(반|[\d.,/]*)(.*)$/);
  const unit = NAMES[name];
  const [, up, down] = number.match(/^(\d+)\/(\d+)$/) ?? [];
  const n = number === '반' ? 0.5 : down ? up / down : NUMBER.test(number) ? Number(number.replace(/,/g, '')) : s ? Number.NaN : 0;
  return { n: Number.isFinite(n) && (unit || !name) ? n : Number.NaN, unit };
}

// 쓰는 양. 산 단위에 맞춰 g, ml, 개로 읽는다. '0.15kg' 은 150 이고, 낱개로 산 것을 g 으로 적으면 못 읽는다
export function useOf(text, unit) {
  const { n, unit: own = UNITS[unit][0] } = quantity(text);
  const [base, times] = UNITS[own];
  return base === UNITS[unit][0] ? Math.round(n * times * 1e6) / 1e6 : Number.NaN;
}

// '7.8' '7.8%' → 7.8
export function percent(text) {
  const s = text.normalize('NFKC').replace(/\s+/g, '').replace(/(?:%|퍼센트|프로)$/, '');
  return s ? NUMBER.test(s) ? Number(s.replace(/,/g, '')) : Number.NaN : 0;
}

const amountOf = text => (text.trim() ? readAmount(text) : undefined); // 적지 않은 것과 0 을 적은 것은 다르다

export const blank = ({ name, paid, amount, use, waste }) => ![name, paid, amount, use, waste].some(x => x.trim());

// 재료 한 줄: { name, known 메뉴 하나에 드는 돈을 바로 적었는지, paid, amount, unit, use, waste, taxed 산 값에 부가세가 들었는지, out 포장과 배달에만 쓰는지 }
// 돌려주는 것: { won 이 메뉴에 드는 돈, unit 쓰는 단위, one 하나의 값, amount, use, waste, paid } 나 { lack: 무엇을 적어야 하는지 }
export function look(x, tax) {
  const paid = amountOf(x.paid);
  if (!(paid < LIMIT)) {
    return { lack: x.known ? '드는 돈을 적어 주세요' : '산 값을 적어 주세요' };
  }
  if (x.known) {
    return { won: paid, paid };
  }
  const { n: amount, unit = x.unit } = quantity(x.amount);
  if (!(amount > 0 && amount < MOST)) {
    return { lack: '산 양을 적어 주세요' };
  }
  const waste = percent(x.waste);
  if (!(waste < 100)) {
    return { lack: '버리는 몫은 0부터 99까지 적어 주세요' };
  }
  const use = useOf(x.use, unit);
  if (!(use < MOST) || !x.use.trim()) {
    return { lack: '쓰는 양을 적어 주세요', one: each({ paid, amount, unit, waste, taxed: x.taxed }, tax), unit: UNITS[unit][0] };
  }
  const one = each({ paid, amount, unit, waste, taxed: x.taxed }, tax);
  return { won: one * use, one, unit: UNITS[unit][0], bought: unit, paid, amount, use, waste };
}

// 단위를 잘못 고르면 천 배로 틀린다. 그럴 만한 줄이면 물어본다
export function doubt({ won, one, unit, bought, amount }, price) {
  return bought !== unit && amount >= 100
    ? `산 양이 ${comma(amount)}${bought}이면 아주 많습니다. 단위가 맞나요?`
    : unit !== '개' && one >= 1000
      ? `1${unit} 값이 아주 비쌉니다. 산 양과 단위가 맞나요?`
      : price > 0 && won > price ? '재료 하나가 판매가보다 비쌉니다. 쓰는 양이 맞나요?' : '';
}

// 메뉴 하나. on 은 고른 파는 방법, price 는 { hall, take, ride } 의 금액(적지 않았으면 undefined), shop 은 cost.js 의 sell 이 받는 모양이다
// 포장과 배달의 값을 적지 않았으면 매장 값으로 본다
export function reckon({ lines, on, price, shop }) {
  const seen = lines.map(x => look(x, shop.tax));
  const good = lines.map((x, i) => ({ won: seen[i].won, out: x.out })).filter(x => x.won !== undefined);
  const lacks = lines.filter((x, i) => seen[i].lack && !blank(x)).length;
  const ways = WAYS.filter(way => on.includes(way)).map((way) => {
    const cost = costOf(good, way);
    const asked = price[way] ?? price.hall;
    return { way, cost, asked, sold: asked > 0 ? sell(asked, cost, way, shop) : undefined };
  });
  return { seen, ways, lacks, some: good.length > 0, shop };
}

// 다음 메뉴에서 다시 쓰게 재료를 남겨 둔다. 쓰는 양은 메뉴마다 달라서 빼고, 같은 이름은 새로 적은 것으로 바꾼다
export function keepGoods(old, lines, tax) {
  const fresh = lines.filter(x => !x.sample && x.name.trim() && look({ ...x, use: '1' }, tax).won !== undefined)
    .map(({ name, known, paid, amount, unit, waste, taxed, out }) => ({ name: name.trim(), known, paid, amount, unit, waste, taxed, out }));
  const seen = new Set();
  return [...fresh, ...old].filter(({ name }) => !seen.has(name) && seen.add(name)).slice(0, 300);
}
