// 이번에 낼 부가세를 어림한다. 화면은 모르고, 원 단위 정수로만 계산한다. 받는 금액에는 모두 부가세가 들어 있다(식재료만 없다)
// 근거: 부가가치세법 제30조, 제37조부터 제39조, 제42조, 제46조, 제49조, 제63조, 제67조, 제69조, 시행령 제84조, 제88조, 제111조, 국고금 관리법 제47조,
// 직접 전자신고할 때 빼 주는 돈은 조세특례제한법 제104조의8 제2항, 시행령 제104조의5 제4항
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
export const SELF = 5000; // 사장님이 홈택스나 손택스에서 직접 신고하면 더 빼 주는 돈. 2026년 2월 27일에 1만 원에서 바뀌었고, 신고서에 인쇄된 글에는 아직 1만 원으로 적혀 있다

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

// 받은 곳마다 나누어 적은 매출을 모은다. 금액에는 모두 부가세가 들어 있다
// till 은 홈택스에 나온 신용카드 매출, slip 은 현금영수증, invoice 는 세금계산서를 끊은 것, left 는 영수증 없이 받은 것
// apps 는 [{ card, etc }]. card 는 앱에서 카드로 결제된 것이라 홈택스의 카드 매출에 없고, etc 는 쿠폰과 포인트처럼 영수증이 없는 것이다
export function gather({ till, slip, invoice, left, apps }) {
  const sum = key => apps.reduce((all, app) => all + app[key], 0);
  const credit = till + sum('card');
  const card = credit + slip;
  return { credit, slip, invoice, card, sales: card + invoice + sum('etc') + left };
}

// 직접 신고할 때 빼 주는 돈(off)까지 넣은 마지막 셈. 위의 어림에는 넣지 않고 신고서에 적을 칸에만 넣는다
// 카드 몫은 off 를 뺀 나머지까지만 뺀다(부가가치세법 제46조 제2항). 간이과세자의 off 는 남은 세금까지만이고, 일반과세자는 팔거나 산 것이 있어야 한다
// 정해진 날까지 하는 신고에만 있다. 기한이 지났으면(late) 넣지 않는다
export function filed({ sales, cost = 0, food = 0, rate, late = false }, sum) {
  const off = late ? 0 : rate ? Math.min(SELF, sum.tax) : sales + cost + food > 0 ? SELF : 0;
  const card = Math.min(sum.card, Math.max(0, sum.tax - off));
  return { off, card, due: sum.tax - off - card - sum.notice };
}

// 부가세가 든 금액들을 [부가세를 뺀 금액, 부가세]로 나눈다. 따로 버린 끝수는 맨 뒤의 금액에 더해서, 부가세를 모두 더하면 all 이 되게 한다
function shares(amounts, all) {
  const taxes = amounts.map(x => part(x, 10, 110));
  const last = amounts.reduce((at, x, i) => (x ? i : at), 0);
  taxes[last] = all - taxes.reduce((sum, x, i) => (i === last ? sum : sum + x), 0);
  return amounts.map((x, i) => [x - taxes[i], taxes[i]]);
}

// 신고서에 적을 칸. [번호, 칸 이름, 금액, 세액]. 그 칸에 금액이나 세액을 적지 않으면 null 이다. 값이 없는 칸은 빼고, (44)부터 (46)은 (15)의, (57)은 (19)의 속이라 바로 아래에 둔다
// 번호와 이름은 부가가치세법 시행규칙 별지 제21호서식(일반과세자)과 제44호서식(간이과세자), 2026년 3월 20일 개정본의 것이다. 서식이 바뀌면 여기를 고친다
// 일반과세자의 금액은 부가세를 뺀 것이다. 받는 금액에는 부가세가 들어 있다
// invoice 는 세금계산서를 끊어 준 매출, paper 는 산 것 가운데 카드나 현금영수증으로 산 것이다. 오래 쓰는 것(냉장고, 공사비)은 세금계산서를 받은 것이 asset, 카드로 산 것이 assetPaper 다
// noCredit 은 카드로 받았어도 카드 몫을 빼지 못하는 가게다. own 은 filed 의 것
export function generalBoxes(n, sum, own = filed(n, sum)) {
  const { sales, card = 0, cost = 0, notice = 0, food = 0, invoice = 0, paper = 0, asset = 0, assetPaper = 0, noCredit = false } = n;
  const rest = sales - invoice - card;
  const goods = cost - paper - asset;
  const [bill, slip, other] = shares([invoice, card, rest], sum.out);
  const [small, bigSmall, big, plain] = shares([paper - assetPaper, assetPaper, asset, goods], sum.paid);
  return [
    invoice && [1, '과세 세금계산서 발급분', ...bill],
    card && [3, '과세 신용카드·현금영수증 발행분', ...slip],
    rest && [4, '과세 기타(정규영수증 외 매출분)', ...other],
    [9, '매출 합계', sales - sum.out, sum.out],
    goods && [10, '세금계산서 수취분 일반매입', ...plain],
    asset && [12, '세금계산서 수취분 고정자산 매입', ...big],
    (paper || food) && [15, '그 밖의 공제매입세액', small[0] + bigSmall[0] + food, small[1] + bigSmall[1] + sum.meal],
    paper > assetPaper && [44, '신용카드매출전표등 수령명세서 제출분 일반매입', ...small],
    assetPaper && [45, '신용카드매출전표등 수령명세서 제출분 고정자산매입', ...bigSmall],
    food && [46, '의제매입세액', food, sum.meal],
    own.off && [19, '그 밖의 경감·공제세액', null, own.off],
    own.off && [57, '전자신고 세액공제', null, own.off],
    card && !noCredit && [20, '신용카드매출전표등 발행공제 등', card, own.card],
    notice && [24, '예정고지세액', null, notice],
    [30, own.due < 0 ? '환급받을 세액' : '납부할 세액', null, Math.abs(own.due)],
  ].filter(Boolean);
}

// 간이과세자의 금액은 부가세가 든 것이다. 매출이 적어 내지 않는 가게(free)는 세액이 신고할 때 정해지니 금액만 준다
export function simpleBoxes(n, sum, own = filed(n, sum)) {
  const { rate, sales, card = 0, cost = 0, noCredit = false } = n;
  const at = JOBS.findIndex(job => job.rate === rate);
  const tax = x => (sum.free ? null : x);
  return [
    [5 + at, `매출 (부가가치율 ${rate}%)`, sales, tax(sum.out)],
    cost && [15, '매입세금계산서등 수취세액공제', cost, tax(sum.paid)],
    own.off && [19, '전자신고 세액공제', null, own.off],
    card && !noCredit && [22, '신용카드매출전표등 발행세액공제', card, tax(own.card)],
    sum.notice && [26, '예정부과(신고) 세액', null, sum.notice],
    !sum.free && [29, own.due < 0 ? '환급받을 세액' : '차감 납부할 세액', null, Math.abs(own.due)],
  ].filter(Boolean);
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
