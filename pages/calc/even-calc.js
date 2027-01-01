// 한 달에 남는 돈과 본전이 되는 매출. 칸의 움직임은 even.js, 글은 even.mjs 에 있다
// 매출을 따라 늘고 주는 것(재료비, 수수료)과 달마다 똑같이 나가는 것(인건비, 월세, 그 밖)으로 나눈다. 본전 매출 = 똑같이 나가는 돈 ÷ (1 - 매출을 따라가는 몫)
// AVERAGE: 농림축산식품부 '2025년 외식업체 경영실태조사'(2026-03-29)의 몫(%). guide/restaurant-food-cost.mjs 의 MEAN 과 같은지 시험이 본다
export const AVERAGE = { food: 40.7, staff: 14.3, rent: 7.7, etc: 11.9 };
export const DAYS = 26;

const near = Math.round;

// sales 와 나가는 돈은 원. taxed: 매출에 부가세 10%가 들어 있는지. 나가는 돈은 돌려받는 부가세를 뺀 것이다
export function month({ sales, food = 0, fee = 0, staff = 0, rent = 0, etc = 0, taxed = true, days = DAYS, each = 0 }) {
  const by = taxed ? 1.1 : 1;
  const base = sales / by;
  const moving = (food + fee) / base;
  const fixed = staff + rent + etc;
  const left = near(base - food - fee - fixed);
  const even = moving < 1 ? Math.ceil(fixed / (1 - moving) * by - 1e-6) : null; // 받는 돈(부가세를 넣은 것)으로. 팔수록 손해면 null
  return { base: near(base), vat: near(sales - base), left, rate: left / base, moving, fixed, even, day: even && Math.ceil(even / days), heads: even && each ? Math.ceil(even / days / each) : 0 };
}

// 한 달에 goal 원을 남기려면 팔아야 할 돈
export const salesFor = (goal, { fixed, moving }, taxed = true) => (moving < 1 ? Math.ceil((fixed + goal) / (1 - moving) * (taxed ? 1.1 : 1) - 1e-6) : null);
