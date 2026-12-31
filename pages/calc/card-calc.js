// 카드사가 떼는 수수료와, 카드로 받은 돈의 1.3%를 부가세에서 깎아 주는 것. 칸의 움직임은 card.js, 글은 card.mjs 에 있다
// 요율: 금융위원회 보도자료 '2026년 상반기 영세·중소가맹점 선정결과'(2026-02-12)의 표. 하반기(8월 14일부터)도 같은 요율이다. 반기마다 2월과 8월 중순에 새로 정하니 그때 다시 본다
// 공제: 부가가치세법 제46조 제1항(2026-12-22 고침. 2027년 말까지 1.3%, 한 해 1,000만 원), 시행령 제88조 제3항(직전 연도 공급가액 10억 원까지인 개인)
export const TIERS = [
  { key: 'a', name: '3억 원까지', card: 0.4, check: 0.15 },
  { key: 'b', name: '3억~5억 원', card: 1, check: 0.75 },
  { key: 'c', name: '5억~10억 원', card: 1.15, check: 0.9 },
  { key: 'd', name: '10억~30억 원', card: 1.45, check: 1.15 },
];
export const COMMON = 2.2; // 보도자료가 환급의 보기로 든 일반 가맹점의 요율
export const BACK = { rate: 1.3, most: 1e7 };

const part = (amount, rate) => Math.round(amount * rate / 100);

// card, check: 한 달에 신용카드와 체크카드로 받은 돈(부가세를 넣은 것). rate: 정해진 구간이 없는 가게의 요율 %
// back: 한 해에 부가세에서 깎아 주는 돈. 낼 부가세보다 많이 깎아 주지는 않는데, 낼 부가세는 여기서 알 수 없다
export function cardFee({ card, check, tier, rate = COMMON, person = true }) {
  const t = TIERS.find(x => x.key === tier) ?? { card: rate, check: rate };
  const [a, b] = [part(card, t.card), part(check, t.check)];
  const back = person ? Math.min(part((card + check) * 12, BACK.rate), BACK.most) : 0;
  return { a, b, month: a + b, year: (a + b) * 12, rates: t, back, sales: card + check };
}
