import { describe, expect, it } from 'vitest';
import { HALL, LATTE, SOLD, TAKE, cups } from './americano-cost.mjs';

describe('아메리카노 원가 글', () => {
  it('손으로 셈한 것과 같다', () => {
    // 25,000 ÷ 1.1 ÷ 950 × 20 = 478.5, 컵 120 ÷ 1.1 = 109.1, 우유 2,500 ÷ 950 × 200 = 526.3
    expect([HALL, TAKE, LATTE]).toEqual([478, 588, 1114]);
    // 4,000 - 364 - 588 - 20 = 3,028
    expect(SOLD[3]).toMatchObject({ price: 4000, vat: 364, fee: 20, left: 3028 });
    expect(cups(3028)).toBe(77); // 6,000,000 ÷ 3,028 ÷ 26 = 76.2
  });
});
