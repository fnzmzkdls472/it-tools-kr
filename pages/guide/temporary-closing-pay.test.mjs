import { describe, expect, it } from 'vitest';
import { ROWS, rest } from './temporary-closing-pay.mjs';

describe('휴업수당 글', () => {
  it('평균임금과 통상임금 가운데 많은 것의 70%이고, 통상임금을 넘지 않는다', () => {
    expect(rest(2090000, 10000, 8)).toBe(56000); // 평균 68,152원보다 통상 80,000원이 많다
    expect(rest(4600000, 10000, 8)).toBe(80000); // 평균 150,000원의 70%는 105,000원이라 통상임금까지
    expect(ROWS.map(x => x[1])).toEqual([29960, 59920, 66986, 80383]);
  });
});
