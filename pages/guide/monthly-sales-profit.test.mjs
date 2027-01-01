import { describe, expect, it } from 'vitest';
import { GOAL, LESS, SHOP, mean } from './monthly-sales-profit.mjs';

describe('월매출과 남는 돈 글', () => {
  it('손으로 셈한 것과 같다', () => {
    expect(Math.round(mean(3.3e7).left)).toBe(2610000); // 3,000만 원의 8.7%
    expect(Math.round(mean(3.3e7).both)).toBe(7590000); // 25.3%
    // 27,272,727 - 10,900,000 - 2,200,000 - 9,400,000
    expect(SHOP.left).toBe(4772727);
    expect(LESS.left).toBe(3355455); // 24,545,455 - 9,810,000 - 1,980,000 - 9,400,000
    expect(Math.round(GOAL / 1e4)).toBe(3048); // (9,400,000 + 5,000,000) ÷ 0.51967 × 1.1
  });
});
