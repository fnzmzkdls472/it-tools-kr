import { describe, expect, it } from 'vitest';
import { MENUS, RIDE, SAME } from './popular-menu-cost.mjs';

describe('김밥, 떡볶이, 치킨 원가 글', () => {
  it('손으로 셈한 것과 같다', () => {
    // 270 + 100 + 125 + 188.2 + (350 + 40 + 60) ÷ 1.1 = 1,092.3
    // (800 + 360 + 250 + 250) ÷ 1.1 + 176.5 = 1,685.6
    // 5,500 + (525 + 750 + 900 + 600) ÷ 1.1 = 8,022.7
    expect(MENUS.map(x => x.cost)).toEqual([1092, 1686, 8023]);
    expect(MENUS.map(x => x.left)).toEqual([2524, 2834, 10059]);
    // 20,000 - 1,818 - 8,023 - 2,160 - 3,400
    expect(RIDE.left).toBe(4599);
    // 26,900 × (10/11 - 0.108) - 11,423 = 10,126. 100원 낮추면 10,046 이다
    expect(SAME).toBe(26900);
  });
});
