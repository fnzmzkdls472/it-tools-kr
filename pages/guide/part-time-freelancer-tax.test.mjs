import { describe, expect, it } from 'vitest';
import { COST } from './part-time-freelancer-tax.mjs';

describe('알바 3.3% 글', () => {
  it('보험료의 합은 손으로 셈한 것과 비슷하다', () => {
    expect(COST.pay).toBe(1115858); // 한 주 20시간
    // 사장님 몫은 급여의 11%쯤, 직원 몫은 10%쯤이다(국민연금 4.75, 건강 3.6 안팎, 고용 0.9와 1.15, 산재 0.86)
    expect(COST.boss / COST.pay).toBeCloseTo(0.112, 2);
    expect(COST.cut / COST.pay).toBeCloseTo(0.1027, 2);
    expect(COST.year).toBe((COST.boss + COST.cut) * 12);
  });
});
