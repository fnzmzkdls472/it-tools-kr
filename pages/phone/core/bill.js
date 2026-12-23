// 품목과 받은 돈의 셈. 예약 주문서와 접수증이 함께 쓴다
import { round } from './money.js';

export const amount = ({ qty, price }) => (price === null ? null : round(qty * price));

// total 합계, left 남은 돈(더 받았으면 음수), priced 값을 하나라도 적었는지, missing 값을 적지 않은 품목이 있는지
// fee: 배달비처럼 품목이 아닌 돈
export function bill({ items, fee = 0, got }) {
  const prices = items.map(amount);
  const priced = fee > 0 || prices.some(won => won !== null);
  const total = prices.reduce((sum, won) => sum + (won ?? 0), fee);
  return { total, left: priced ? total - got : 0, priced, missing: prices.includes(null) };
}
