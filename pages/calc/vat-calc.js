// 이번에 낼 부가세를 어림한다. 화면은 모르고, 원 단위 정수로만 계산한다. 받는 금액에는 모두 부가세가 들어 있다(식재료만 없다)
// 근거: 부가가치세법 제30조, 제37조부터 제39조, 제42조, 제46조, 제49조, 제63조, 제67조, 제69조, 시행령 제84조, 제88조, 제111조, 국고금 관리법 제47조
import { comma } from '../phone/core/money.js';

// 이번 신고의 때. 칸 이름과 글이 모두 여기서 가져간다. 다음 신고 때는 여기를 바꾸고, 아래 비율이 그대로인지 본다
export const TERM = {
  year: 2026, // 이 해에 판 것의 몫이다
  due: '2027-01-25', // 신고하고 내는 마지막 날
  half: '2026년 7월부터 12월까지', // 일반과세자가 신고하는 기간
  whole: '2026년 1월부터 12월까지', // 간이과세자가 신고하는 기간
  notice: '10월', // 일반과세자에게 예정고지서가 온 달
};

export const LIMIT = 1e10; // 100억 원부터는 계산하지 않는다
export const FREE = 48e6; // 간이과세자는 1년 매출이 이보다 적으면 내지 않는다
export const CARD_MOST = 1e7; // 카드와 현금영수증 몫은 한 해에 이만큼까지 뺀다

// 음식점 식재료. [부가세를 뺀 6개월 매출이 이 금액까지면, 그 매출의 몇 %까지 넣는지, 식재료 값의 몇 분의 몇을 빼는지]
const FOOD = [[1e8, 75, 9, 109], [2e8, 70, 9, 109], [Number.POSITIVE_INFINITY, 60, 8, 108]];

// 간이과세자의 하는 일. rate 는 업종별 부가가치율(%)이고, 여기에 부가세 10%를 한 번 더 곱한다
export const JOBS = [
  { rate: 15, name: '음식점, 소매점', all: '음식점업, 소매업, 고물 수집과 판매업' },
  { rate: 20, name: '제조, 농어업, 택배', all: '제조업, 농업과 임업과 어업, 택배와 퀵서비스' },
  { rate: 25, name: '숙박업', all: '숙박업' },
  { rate: 30, name: '미용실, 수리점, 공사, 운수', all: '미용실, 세탁소, 수리점, 사진관 같은 그 밖의 서비스업, 건설업, 운수업과 창고업, 정보통신업' },
  { rate: 40, name: '부동산, 전문 서비스, 대여', all: '부동산임대업과 부동산 관련 서비스업, 전문·과학·기술 서비스업, 사업시설관리와 사업지원·임대 서비스업, 금융과 보험 관련 서비스업' },
];

// n 의 down 분의 up. 1원이 안 되는 끝수는 버린다. 먼저 곱하고 나중에 나눈다
const part = (n, up, down) => Math.floor(n * up / down);
const cards = card => part(card, 13, 1000);

// 돌려주는 값은 모두 빼는 차례대로다. tax 는 이번 기간의 세금(산 것이 더 많으면 0보다 작다), due 는 낼 돈(0보다 작으면 남는다)
// 일반과세자. notice 는 예정고지서의 금액, food 는 부가세 없이 산 식재료다
export function general({ sales, card = 0, cost = 0, notice = 0, food = 0 }) {
  const out = part(sales, 10, 110);
  const paid = part(cost, 10, 110);
  const net = sales - out;
  const [, most, up, down] = FOOD.find(([until]) => net <= until);
  const allowed = Math.min(food, part(net, most, 100));
  const meal = part(allowed, up, down);
  const tax = out - paid - meal;
  const card13 = Math.max(0, Math.min(cards(card), CARD_MOST, tax)); // 이번 기간의 세금까지만 뺀다(법 제46조 제2항)
  return { out, paid, meal, tax, card: card13, notice, due: tax - card13 - notice, foodCut: allowed < food, cardCut: card13 < cards(card) };
}

// 간이과세자. rate 는 JOBS 의 것, opened 는 2026년에 문을 연 달(그 전이면 0), paid 는 7월에 나온 부가세다
// 7월에 일반과세자에서 바뀌었으면 opened 는 7이다. 그때는 상반기 몫으로 낸 것이라 paid 를 빼지 않는다
export function simple({ rate, sales, card = 0, cost = 0, opened = 0, paid = 0 }) {
  const months = opened ? 13 - opened : 12; // 하루만 열었어도 한 달로 친다(법 제69조 제3항)
  const free = sales * 12 < FREE * months;
  const out = free ? 0 : part(sales, rate, 1000);
  const bought = Math.min(part(cost, 5, 1000), out); // 빼는 돈은 세금까지만이다(법 제63조 제6항)
  const card13 = Math.min(cards(card), CARD_MOST, out - bought);
  const july = free || opened >= 7 ? 0 : paid;
  const tax = out - bought;
  return { free, year: part(sales, 12, months), out, paid: bought, tax, card: card13, notice: july, due: tax - card13 - july, cardCut: !free && card13 < cards(card) };
}

// 낼 돈은 맨 마지막에 한 번만 10원 미만을 버린다. 0보다 작아도 0 쪽으로 버린다
export const cut = n => Math.trunc(n / 10) * 10 + 0;

// 66,000,000 을 '6,600만 원' 으로, 1,234,500 을 '123만 4,500원' 으로
export function said(n) {
  const big = [[Math.floor(n / 1e8), '억'], [Math.floor(n % 1e8 / 1e4), '만']].filter(([x]) => x).map(([x, unit]) => comma(x) + unit);
  const rest = n % 1e4;
  return rest || !big.length ? `${[...big, comma(rest)].join(' ')}원` : `${big.join(' ')} 원`;
}

// 어림한 금액을 말로. 10만 원부터는 만 원, 그 아래는 천 원 단위로 반올림한다
export function about(n) {
  const unit = n < 1e5 ? 1e3 : 1e4;
  return n < 1000 ? '1,000원 미만' : `약 ${said(Math.round(n / unit) * unit)}`;
}
