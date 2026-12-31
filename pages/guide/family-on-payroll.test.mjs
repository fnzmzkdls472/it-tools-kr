import { describe, expect, it } from 'vitest';
import { OUT, saved } from './family-on-payroll.mjs';

describe('가족 급여 글', () => {
  it('새로 나가는 돈과 줄어드는 세금', () => {
    // 200만 원: 국민연금 9.5%와 건강보험 8% 남짓을 둘이 나눠 내고, 소득세가 붙는다
    expect(OUT).toBeGreaterThan(4e6);
    expect(OUT).toBeLessThan(4.7e6);
    // 사장님 몫 보험료 b 를 넣어 (2,400만 + b - 150만) × 15% × 1.1
    expect(saved(15)).toBeGreaterThan(22.5e6 * 0.165);
    expect(saved(24) / saved(15)).toBeCloseTo(1.6, 5);
  });
});
