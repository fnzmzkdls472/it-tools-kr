// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { sell } from '../menu/cost.js';
import { TIERS, order } from './app-calc.js';
import { SAME, page } from './app.mjs';
import { openPage } from './open.js';

describe('배달앱 주문 한 건', () => {
  it('농림축산식품부의 보기와 같다', () => {
    expect(order({ price: 20000, cut: 7.8, fee: 3400 })).toMatchObject({ cut: 1560, pay: 600, fee: 3400, vat: 556, taken: 6116, bank: 13884 });
  });
  it('할인은 빼고 셈하거나, 빼기 전 금액으로 셈한다', () => {
    // 보도에 나온 보기: 25,000원에서 3,000원을 깎으면 22,000원의 7.8% 는 1,716원, 3% 는 660원
    expect(order({ price: 25000, off: 3000, cut: 7.8, fee: 0 })).toMatchObject({ cut: 1716, pay: 660 });
    expect(order({ price: 25000, off: 3000, before: true, cut: 7.8, fee: 0 })).toMatchObject({ cut: 1950, pay: 750 });
  });
  it('남는 돈은 메뉴 원가 계산기와 같다', () => {
    for (const tax of ['plain', 'easy', 'none']) {
      for (const [, cut, , fee] of TIERS) {
        const here = order({ price: 20000, cut, fee, cost: 7000, tax }).left;
        expect(Math.abs(here - sell(20000, 7000, 'ride', { tax, cut, pay: 3, fee }).left)).toBeLessThanOrEqual(1);
      }
    }
  });
  it('매장과 같게 남기는 값', () => {
    // (20,000 / 1.1 + 3,400) / (1 / 1.1 - 0.108) = 26,940
    expect(SAME.map(x => x[1])).toEqual([21300, 27000, 38300]);
  });
});

describe('배달앱 수수료 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = () => openPage(html, '/calc/delivery-app-fee', '2027-01-05');

  it('처음에는 예시가 나오고, 적으면 바뀐다', () => {
    const p = open();
    expect([p.say('o-bank'), p.say('o-taken'), p.seen('example'), p.seen('left-box'), p.seen('cut-field'), p.seen('before-field')]).toEqual(['13,884원', '6,116원 (30.6%)', true, false, false, false]);
    p.write('price', '40000');
    expect([p.say('o-bank'), p.seen('example')]).toEqual(['31,508원', false]);
    p.write('cost', '14000');
    // 40,000 - 3,636 - 4,320 - 3,400 - 14,000
    expect([p.say('o-left'), p.seen('left-box')]).toEqual(['14,644원', true]);
    expect(p.noise).toEqual([]);
  });
  it('구간을 고르면 배달비가 따라가고, 적은 배달비는 그대로 둔다', () => {
    const p = open();
    p.choose('tier', '3');
    expect([p.$('fee').placeholder, p.say('few')]).toEqual(['2,900', '중개 이용료 2%400원결제 수수료 3%600원배달비2,900원위 셋의 부가세 10%390원']);
    p.write('fee', '2,500');
    p.choose('tier', '1');
    expect(p.$('fee').value).toBe('2,500');
    p.choose('tier', '9');
    p.write('cut', '5.5%');
    p.write('pay', '1.5');
    p.write('fee', '0');
    expect([p.seen('cut-field'), p.say('few')]).toEqual([true, '중개 이용료 5.5%1,100원결제 수수료 1.5%300원배달비0원위 셋의 부가세 10%140원']);
  });
  it('할인과 못 쓰는 값', () => {
    const p = open();
    p.write('off', '3000');
    expect([p.seen('before-field'), p.say('o-bank')]).toEqual([true, '11,240원']); // 17,000 - (1,326 + 510 + 3,400) × 1.1
    p.write('off', '30000');
    expect([p.seen('out'), p.say('wrong')]).toEqual([false, '할인이 음식값보다 큽니다. 금액을 다시 봐 주세요.']);
    p.write('off', '');
    p.write('cost', '16000');
    expect(p.say('o-left')).toBe('-3,378원'); // 20,000 - 1,818 - 2,160 - 3,400 - 16,000
  });
});
