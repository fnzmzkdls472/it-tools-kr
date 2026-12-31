// 배달앱 주문 한 건에서 떼이는 돈. 칸의 움직임은 app.js, 글은 app.mjs 에 있다
// 구간의 요율과 배달비: 배민외식업광장 '배민배달의 이해'(ceo.baemin.com/guide/12699, 2025년 2월 26일부터 2028년 2월 25일까지), 쿠팡이츠는 같은 구간이라는 보도(2025년 2월, 2026년 10월)
// 셈은 농림축산식품부 설명자료(2025년 5월 7일)의 보기와 맞춰 본다: 20,000원 → 중개 1,560 + 결제 600 + 배달비 3,400 + 부가세 556 = 6,116원
import { VAT, near } from '../menu/cost.js';

export const PAY = 3; // 결제 수수료 %. 작은 가게는 1.5% 까지 내려간다
export const TIERS = [ // [이름, 중개 이용료 %, 배달비 가장 적을 때, 가장 많을 때]
  ['상위 35%나 새 가게', 7.8, 2400, 3400],
  ['35~50%', 6.8, 2100, 3100],
  ['50~80%', 6.8, 1900, 2900],
  ['80~100%', 2, 1900, 2900],
];

// price: 음식값, off: 가게가 내는 할인, before: 할인하기 전 금액으로 수수료를 셈하는 앱인지, cost: 재료비, tax: 가게의 부가세(plain, easy, none)
// { cut, pay, fee, vat: 수수료에 붙는 부가세, taken: 앱이 떼는 돈, bank: 통장에 들어올 돈, share: 음식값에서 떼이는 몫, own: 음식값의 부가세, back: 돌려받는 부가세, left: 남는 돈 }
export function order({ price, off = 0, before = false, cut, pay = PAY, fee, cost = 0, tax = 'plain' }) {
  const base = before ? price : price - off;
  const [a, b] = [near(base * cut / 100), near(base * pay / 100)];
  const vat = near((a + b + fee) / 10);
  const taken = a + b + fee + vat;
  const sold = price - off;
  const own = near(sold * VAT[tax]);
  const back = tax === 'plain' ? vat : 0;
  return { cut: a, pay: b, fee, vat, taken, bank: sold - taken, share: taken / price, own, back, left: sold - taken - own + back - cost };
}
