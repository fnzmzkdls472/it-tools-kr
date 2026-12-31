import { describe, expect, it } from 'vitest';
import page, { LESS, SHORT } from './probation-pay.mjs';

const text = page.blocks.map(x => x.html).join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('수습 급여 글', () => {
  it('90%의 금액은 손으로 셈한 것과 같다', () => {
    expect(LESS).toBe(9630); // 10,700 × 0.9
    expect(text).toContain('2,236,300원 의 90%인 2,012,670원'.replace(' 의', '의'));
    // 한 주 20시간: (20 + 4) × 365 ÷ 84 = 104.2857시간. 10,700원이면 1,115,858원, 9,630원이면 1,004,272원(올림)
    expect(SHORT[1]).toEqual({ hours: 20, all: 1115858, less: 1004272, short: 334758 });
    // 40시간: 209시간
    expect(SHORT[3]).toEqual({ hours: 40, all: 2236300, less: 2012670, short: 670890 });
    expect(page.title).toContain('9,630원');
  });
});
