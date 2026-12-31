// @vitest-environment node
import { describe, expect, it } from 'vitest';
import guide, { stamp } from './collect-unpaid-invoice.mjs';

const text = guide.blocks.map(x => x.html).join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('외상값 받는 글', () => {
  it('지급명령의 인지대는 소송 인지의 10분의 1에서 10%를 깎고, 100원 아래를 버린다', () => {
    // 500만 원: 25,000 → 2,500 → 2,250 → 2,200. 1,000만 원: 45,000 + 5,000 → 5,000 → 4,500. 3,000만 원: 140,000 → 14,000 → 12,600
    expect([1e6, 5e6, 9999999, 1e7, 3e7].map(stamp)).toEqual([1000, 2200, 4400, 4500, 12600]);
  });
  it('표의 합계와 시효가 맞다', () => {
    expect(text).toContain('500만 원 2,200 67,680 69,880');
    expect(text).toContain('물건값 (도매, 납품, 소매) 3년');
    expect(text).toContain('밥값, 술값, 숙박료 1년');
  });
});
