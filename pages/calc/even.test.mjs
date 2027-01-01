// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { MEAN } from '../guide/restaurant-food-cost.mjs';
import { AVERAGE, month, salesFor } from './even-calc.js';
import { SHOP, page } from './even.mjs';
import { openPage } from './open.js';

describe('한 달 손익', () => {
  it('손으로 셈한 것과 같다', () => {
    // 22,000,000 ÷ 1.1 = 20,000,000. 나간 돈 800 + 60 + 300 + 180 + 140 = 1,480만. 남는 돈 520만
    // 따라가는 몫 860 ÷ 2,000 = 43%. 똑같이 나가는 돈 620만 ÷ 0.57 = 10,877,193 × 1.1 = 11,964,913
    const p = month(SHOP);
    expect(p).toMatchObject({ base: 20000000, vat: 2000000, left: 5200000, fixed: 6200000, even: 11964913, day: 460189 });
    expect(month({ ...SHOP, sales: p.even, food: SHOP.food * p.even / SHOP.sales, fee: SHOP.fee * p.even / SHOP.sales }).left).toBeCloseTo(0, -1);
    expect(salesFor(0, p)).toBe(p.even);
    expect(salesFor(5200000, p)).toBe(22000000);
  });
  it('팔수록 손해면 본전이 없다', () => {
    expect(month({ sales: 1100, food: 1200, rent: 10 })).toMatchObject({ even: null, left: -210 });
  });
  it('조사의 평균은 원가율 글과 같다', () => {
    expect([AVERAGE.food, AVERAGE.staff, AVERAGE.rent, AVERAGE.etc]).toEqual([MEAN[0], MEAN[1], MEAN[3], MEAN[4]]);
    expect(100 - Object.values(AVERAGE).reduce((a, b) => a + b)).toBeCloseTo(25.4, 5);
  });
});

describe('손익분기점 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = () => openPage(html, '/calc/break-even', '2027-01-05');

  it('예시로 시작하고, 매출을 적으면 적은 것만 센다', () => {
    const p = open();
    expect([p.say('l-top'), p.say('o-top'), p.say('o-even'), p.seen('example')]).toEqual(['한 달에 남는 돈', '5,200,000원', '11,964,913원', true]);
    p.write('sales', '3000');
    expect([p.seen('out'), p.say('sales-say')]).toEqual([false, '원으로 적어 주세요. 2,200만 원이면 22,000,000입니다.']);
    p.write('sales', '11000000');
    expect([p.say('o-top'), p.seen('example')]).toEqual(['10,000,000원', false]);
    expect(['food', 'staff', 'rent', 'etc', 'fee'].map(id => p.$(id).value)).toEqual(['', '', '', '', '']); // 적지 않은 칸에 예시를 남기지 않는다
    p.write('food', '4000000');
    p.write('staff', '5000000');
    p.write('rent', '2000000');
    p.write('each', '12000');
    // 1,000만 - 1,100만. 본전 700만 ÷ 0.6 × 1.1 = 12,833,334 → 하루 493,590 → 42명
    expect([p.say('l-top'), p.say('o-top'), p.say('why')]).toEqual(['한 달에 모자란 돈', '1,000,000원', '하루에 493,590원, 손님 42명이면 본전입니다(한 달 26일). 지금보다 1,833,334원 더 팔아야 합니다.']);
    expect(p.noise).toEqual([]);
  });
});
