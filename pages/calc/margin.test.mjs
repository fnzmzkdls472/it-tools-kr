// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { margin, priceOf } from './margin-calc.js';
import { page } from './margin.mjs';
import { openPage } from './open.js';

describe('마진', () => {
  it('산 값과 판 값에 부가세가 모두 들어 있으면 (판매가 - 원가) ÷ 판매가와 같다', () => {
    const p = margin({ paid: 7000, price: 10000 });
    expect(p.rate).toBeCloseTo(0.3, 10);
    expect(p.on).toBeCloseTo(3 / 7, 10);
    expect([p.left, p.vat, p.spent]).toEqual([2727, 909, 6364]);
  });
  it('산 값에 부가세가 없거나, 간이과세자이거나, 내지 않으면', () => {
    expect(margin({ paid: 7000, price: 10000, taxed: false }).left).toBe(2091); // 9,090.9 - 7,000
    expect(margin({ paid: 7000, price: 10000, tax: 'easy' }).left).toBe(2850); // 10,000 - 150 - 7,000
    expect(margin({ paid: 7000, price: 10000, tax: 'none', fee: 5, ship: 1000 }).left).toBe(1500);
  });
  it('찾은 판매가로 다시 셈하면 바라는 마진율이고, 한 단위 아래면 모자란다', () => {
    for (const tax of ['plain', 'easy', 'none']) {
      for (const [paid, want, fee, ship] of [[7000, 30, 0, 0], [12345, 22.5, 6.6, 3000], [980, 50, 10, 0]]) {
        const all = { paid, fee, ship, tax };
        const price = priceOf({ ...all, want });
        expect(margin({ ...all, price }).rate).toBeGreaterThanOrEqual(want / 100 - 1e-9);
        expect(margin({ ...all, price: price - 10 }).rate).toBeLessThan(want / 100);
      }
    }
    expect(priceOf({ paid: 7000, want: 30 })).toBe(10000);
    expect(priceOf({ paid: 7000, want: 95, fee: 5 })).toBe(null);
  });
});

describe('마진 계산 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = () => openPage(html, '/calc/margin', '2027-01-05');

  it('마진율을 보고, 판매가를 찾는다', () => {
    const p = open();
    expect([p.say('l-top'), p.say('o-top'), p.say('o-next'), p.seen('example'), p.seen('want-field')]).toEqual(['하나 팔면 남는 돈', '2,727원', '30%', true, false]);
    p.write('paid', '10000');
    p.write('price', '13000');
    expect([p.say('o-next'), p.seen('example')]).toEqual(['23.1%', false]);
    const way = p.window.document.querySelectorAll('input[name=way]')[1];
    way.checked = true;
    p.fire(way, 'change');
    expect([p.say('l-top'), p.say('o-top'), p.seen('price-field')]).toEqual(['받을 판매가', '14,290원', false]);
    p.write('want', '95%');
    p.write('fee', '5');
    expect([p.seen('out'), p.say('wrong')]).toEqual([false, '바라는 마진율과 수수료를 더하면 100%가 넘습니다. 하나를 낮춰 주세요.']);
    expect(p.noise).toEqual([]);
  });
  it('손해면 그렇다고 한다', () => {
    const p = open();
    p.write('price', '6000');
    expect([p.say('o-top'), p.say('why')]).toEqual(['-909원', '팔수록 손해입니다. 판매가를 올리거나 사 오는 값을 낮춰야 합니다.']);
  });
});
