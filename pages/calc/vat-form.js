// 부가세 신고서에 적을 칸과 함께 내는 서류를 말로. 화면과 보낼 글이 같이 쓴다. 숫자는 vat-calc.js 가 낸다
import { won } from './shared.js';
import { generalBoxes, simpleBoxes } from './vat-calc.js';

// 매출을 나누어 적는 앱. 앞의 것은 칸의 id 에 쓴다. 이름은 앱마다의 줄 이름으로만 쓴다
export const APPS = [['baemin', '배달의민족'], ['coupang', '쿠팡이츠'], ['yogiyo', '요기요'], ['other', '그 밖의 앱, 온라인 장터']];

// 신고서와 홈택스가 나누어 둔 차례. [이름, 그 안의 칸]. 이름이 없으면 마지막 셈이다
const PARTS = {
  general: [['과세표준 및 매출세액', [1, 3, 4, 9]], ['매입세액', [10, 12, 15, 44, 45, 46]], ['경감·공제세액', [19, 57, 20]], ['', [24, 30]]],
  simple: [['과세표준 및 매출세액', [5, 6, 7, 8, 9]], ['공제세액', [15, 19, 22]], ['', [26, 29]]],
};
const INNER = [44, 45, 46, 57]; // 신고서 4쪽에 적는 칸. 그 합계가 (15)와 (19)로 간다

// [{ title, rows: [{ no, name, inner, amount, tax }] }]. 적을 것이 없는 묶음은 뺀다
export function boxes(n, sum, own) {
  const list = (n.rate ? simpleBoxes : generalBoxes)(n, sum, own);
  const found = PARTS[n.rate ? 'simple' : 'general'].map(([title, numbers]) => ({
    title,
    rows: list.filter(([no]) => numbers.includes(no)).map(([no, name, amount, tax]) => ({ no, name, inner: !n.rate && INNER.includes(no), amount, tax })),
  }));
  if (n.rate) { // 간이과세자는 매출을 받은 증빙마다 나누어 3쪽에도 적는다. 칸의 번호는 하는 일마다 달라서 이름만 적는다
    const { invoice = 0, card = 0, sales } = n;
    found.push({
      title: '3쪽의 매출 명세',
      rows: [['세금계산서를 끊은 것', invoice], ['신용카드와 현금영수증', card], ['그 밖', sales - invoice - card]]
        .filter(([, amount]) => amount).map(([name, amount]) => ({ no: 0, name, inner: false, amount, tax: null })),
    });
  }
  return found.filter(({ rows }) => rows.length);
}

// 보낼 글에 넣을 줄
export function boxLines(parts) {
  const sums = (amount, tax) => [amount !== null && `금액 ${won(amount)}`, tax !== null && `세액 ${won(tax)}`].filter(Boolean).join(', ');
  return parts.flatMap(({ title, rows }) => rows.map(({ no, name, amount, tax }) => `${no ? `(${no})` : `${title},`} ${name}: ${sums(amount, tax)}`));
}

// 서류의 합계가 신고서의 어느 칸과 같은지. a 와 b 는 두 칸에 금액이 있는지다
const same = (a, b, [one, both, other]) => `합계가 ${a && b ? both : a ? one : other} 같습니다.`;

// 신고서와 함께 내는 서류. [이름, 적을 것]. 일반과세자는 부가가치세법 시행령 제91조 제2항, 간이과세자는 시행규칙 제74조 제2항과 법 제67조 제3항
// 매출을 받은 곳마다 나누어 적었으면 credit(신용카드)과 slip(현금영수증)이 들어 있다
export function papers({ rate, sales, card = 0, credit, slip, cost = 0, food = 0, invoice = 0, paper = 0, asset = 0, assetPaper = 0 }) {
  const place = sales > 0 && ['사업장현황명세서', '음식점, 숙박업, 서비스업이면 냅니다.'];
  if (rate) {
    return [
      invoice && ['매출처별 세금계산서합계표', '세금계산서를 끊은 곳마다 적습니다.'],
      cost && ['매입처별 세금계산서합계표', '세금계산서를 받고 산 것이 있으면 냅니다.'],
      cost && ['신용카드매출전표등 수령명세서', '카드나 현금영수증으로 산 것이 있으면 냅니다.'],
      place,
    ].filter(Boolean);
  }
  const received = credit === undefined
    ? `모두 ${won(card)}입니다. 신용카드와 현금영수증으로 나누어 적으세요.`
    : `${[credit && `신용카드 ${won(credit)}`, slip && `현금영수증 ${won(slip)}`].filter(Boolean).join(', ')}입니다.`;
  return [
    card && ['신용카드매출전표등 발행금액 집계표', `${received} 부가세를 빼지 않은 금액입니다.`],
    invoice && ['매출처별 세금계산서합계표', '세금계산서를 끊은 곳마다 적습니다. 합계가 (1)과 같습니다.'],
    cost > paper && ['매입처별 세금계산서합계표', `세금계산서를 받은 곳마다 적습니다. ${same(cost - paper - asset, asset, ['(10)과', '(10)과 (12)를 더한 것과', '(12)와'])}`],
    paper && ['신용카드매출전표등 수령명세서', `카드와 현금영수증으로 산 것입니다. ${same(paper - assetPaper, assetPaper, ['(44)와', '(44)와 (45)를 더한 것과', '(45)와'])}`],
    food && ['의제매입세액 공제신고서', '부가세 없이 산 식재료입니다. (46)에 적을 금액이 여기서 나옵니다. 계산서나 카드로 산 명세도 함께 냅니다.'],
    (asset || assetPaper) && ['건물 등 감가상각자산 취득명세서', `오래 쓰는 것입니다. ${same(asset, assetPaper, ['(12)와', '(12)와 (45)를 더한 것과', '(45)와'])}`],
    place,
  ].filter(Boolean);
}

// 받은 곳마다 나누어 적은 매출을 글로 옮긴다. [이름, 금액]. 적지 않은 것은 뺀다
export function soldLines({ till, slip, apps, invoice, left }) {
  return [
    ['홈택스에 나온 신용카드', till],
    ['홈택스에 나온 현금영수증', slip],
    ...APPS.flatMap(([, name], i) => [[`${name} 카드`, apps[i].card], [`${name} 기타`, apps[i].etc]]),
    ['세금계산서를 끊은 것', invoice],
    ['영수증 없이 받은 것', left],
  ].filter(([, amount]) => amount);
}
