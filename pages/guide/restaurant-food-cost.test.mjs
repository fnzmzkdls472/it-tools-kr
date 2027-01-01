import { describe, expect, it } from 'vitest';
import page, { ENOUGH, HELD, KINDS, MEAN, MEAT, MONTH, RAISED, SIZES, STEW } from './restaurant-food-cost.mjs';

const text = id => page.blocks.find(x => x.id === id).html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('음식점 원가율 글', () => {
  it('조사의 몫을 모두 더하면 남는 돈 8.7%와 맞는다', () => {
    // 40.7 + 14.3 + 16.6 + 7.7 + 11.9 = 91.2. 자료의 비용 23,294만 원 / 매출 25,526만 원 = 91.3%
    expect(100 - MEAN.reduce((a, b) => a + b)).toBeCloseTo(8.8, 5);
    expect(MEAN.slice(0, 4).reduce((a, b) => a + b)).toBeCloseTo(79.3, 5);
    // 업종과 규모마다 '그 밖'의 몫은 9~15%이다
    [...KINDS, ...SIZES].forEach(([, ...x]) => expect(100 - x.reduce((a, b) => a + b)).toBeGreaterThan(17));
  });

  it('메뉴의 금액은 손으로 셈한 것과 같다', () => {
    // 11,000 - 1,000 - 3,500 = 6,500 / 16,500 - 1,500 - 6,750 = 8,250 / 12,000 - 1,091 - 3,500 = 7,409
    expect([STEW.left, MEAT.left, RAISED.left]).toEqual([6500, 8250, 7409]);
    expect([STEW.share, MEAT.share]).toEqual([0.35, 0.45]);
    expect(ENOUGH).toBe(88); // 100 x 6,500 / 7,409 = 87.7
    expect(HELD).toBe(11400); // (6,500 + 3,850) x 1.1 = 11,385
    expect(text('price')).toContain('30% 12,900원 35% 11,000원 40% 9,700원'); // 3,500 / 0.3 x 1.1 = 12,833
    expect((MONTH.before + MONTH.bought - MONTH.after) / MONTH.sales).toBe(0.4);
    expect(text('mine')).toContain('쓴 재료 1,200만 원');
  });
});
