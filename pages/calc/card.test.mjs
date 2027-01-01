// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { cardFee } from './card-calc.js';
import { page } from './card.mjs';
import { openPage } from './open.js';

describe('카드 수수료', () => {
  it('구간의 요율로 떼고, 받은 돈의 1.3%를 한 해 1,000만 원까지 부가세에서 뺀다', () => {
    // 1,000만 × 0.4% + 500만 × 0.15% = 40,000 + 7,500. 1,500만 × 12 × 1.3% = 234만
    expect(cardFee({ card: 1e7, check: 5e6, tier: 'a' })).toMatchObject({ a: 40000, b: 7500, month: 47500, year: 570000, back: 2340000 });
    expect(cardFee({ card: 6e7, check: 1e7, tier: 'c' })).toMatchObject({ a: 690000, b: 90000, back: 1e7 }); // 8.4억 × 1.3% = 1,092만
    expect(cardFee({ card: 1e8, check: 0, tier: 'd', person: false })).toMatchObject({ month: 1450000, back: 0 });
    expect(cardFee({ card: 1e7, check: 0, tier: 'etc', rate: 1.9 }).month).toBe(190000);
  });
});

describe('카드 수수료 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  it('구간을 고르고 금액을 적는다', () => {
    const p = openPage(html, '/calc/card-fee', '2027-01-05');
    const pick = (value) => {
      const node = p.window.document.querySelector(`input[value=${value}]`);
      node.checked = true;
      p.fire(node, 'change');
    };
    expect([p.say('o-month'), p.say('o-back'), p.seen('example'), p.seen('rate')]).toEqual(['47,500원', '2,340,000원', true, false]);
    expect(p.say('why')).toContain('깎아 주는 돈이 많습니다');
    p.write('card', '2천만');
    pick('b');
    expect([p.say('o-month'), p.seen('example')]).toEqual(['200,000원', false]); // 적지 않은 체크카드의 예시는 섞지 않는다
    expect([p.$('check').value, p.say('few').includes('체크카드')]).toEqual(['', false]);
    pick('d');
    expect([p.say('o-back'), p.seen('person')]).toEqual(['0원', false]);
    pick('etc');
    expect([p.say('o-month'), p.seen('rate')]).toEqual(['440,000원', true]); // 2,000만 × 2.2%
    p.write('rate', '2');
    expect(p.say('o-month')).toBe('400,000원');
    $off(p);
    expect(p.say('why')).toBe('법인이거나 사업자에게 파는 곳은 부가세 공제가 없습니다.');
    expect(p.noise).toEqual([]);
  });
});

function $off(p) {
  p.$('person').checked = false;
  p.fire(p.$('person'), 'change');
}
