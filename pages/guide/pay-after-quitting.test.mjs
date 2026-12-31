import { describe, expect, it } from 'vitest';
import { due, late } from './pay-after-quitting.mjs';

describe('그만둔 직원 급여 글', () => {
  it('마지막으로 일한 다음 날부터 14일째이고, 이자는 한 해 20%다', () => {
    expect(['2027-01-10', '2027-01-31', '2027-02-28'].map(due)).toEqual(['2027-01-24', '2027-02-14', '2027-03-14']);
    expect(late(3650000, 10)).toBe(20000); // 하루 2,000원
    expect(late(2236300, 30)).toBe(36761);
  });
});
