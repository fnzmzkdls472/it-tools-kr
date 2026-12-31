import { describe, expect, it } from 'vitest';
import { monthly, notice, until } from './dismissal-notice-pay.mjs';

describe('해고예고수당 글', () => {
  it('알린 다음 날부터 30일째이고, 하루치 통상임금의 서른 배다', () => {
    expect(['2027-01-10', '2027-01-31', '2028-02-01'].map(until)).toEqual(['2027-02-09', '2027-03-02', '2028-03-02']);
    expect([notice(20, 10000), notice(8, 10000), notice(48, 10000)]).toEqual([1200000, 480000, 2400000]);
    expect(monthly(2090000)).toBe(2400000); // 한 시간 10,000원
  });
});
