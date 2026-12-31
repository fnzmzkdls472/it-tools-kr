import { describe, expect, it } from 'vitest';
import { WAGE } from '../wage/pay.mjs';
import { pay, save } from './part-time-severance.mjs';

describe('알바 퇴직금 조건 글', () => {
  it('꼭 1년이면 하루치의 서른 배이고, 달마다 모을 돈은 그 12분의 1이다', () => {
    expect(pay(20, '2027-12-31')).toBe(WAGE * 4 * 30);
    expect(save(40)).toBe(Math.round(WAGE * 8 * 30 / 12));
    // 1년 반은 365 + 182일(2028년은 윤년)
    expect(pay(15, '2028-06-30')).toBe(Math.ceil(WAGE * 3 * 30 * 547 / 365));
  });
});
