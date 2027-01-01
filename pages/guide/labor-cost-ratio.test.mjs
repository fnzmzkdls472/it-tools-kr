import { describe, expect, it } from 'vitest';
import { sales } from './rent-to-sales-ratio.mjs';
import { need, room } from './labor-cost-ratio.mjs';

describe('인건비와 월세 비율 글', () => {
  it('손으로 셈한 것과 같다', () => {
    expect(room(3.3e7)).toBe(4290000); // 3,000만 원의 14.3%
    expect(need(593000)).toBe(1000000);
    expect(Math.round(sales(2e6, 10))).toBe(22000000);
  });
});
