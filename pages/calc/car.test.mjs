// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { ages, carTax } from './car-calc.js';
import { page } from './car.mjs';
import { openPage } from './open.js';

describe('자동차세', () => {
  it('배기량에 따른 한 해 세금에 지방교육세 30%를 더한다', () => {
    // 2,000 × 200 × 1.3 = 520,000. 1,600 × 140 × 1.3 = 291,200. 1,000 × 80 × 1.3 = 104,000
    expect([2000, 1600, 1000].map(cc => carTax({ kind: 'car', cc, year: 2026, half: 1 }).whole)).toEqual([520000, 291200, 104000]);
    expect(carTax({ kind: 'electric' }).whole).toBe(130000);
    expect([carTax({ kind: 'truck', ton: 1 }).whole, carTax({ kind: 'truck', ton: 5 }).whole, carTax({ kind: 'van' }).whole]).toEqual([28500, 79500, 65000]);
  });
  it('차령은 하반기에 등록한 차가 상반기분에서 한 살 어리고, 3년째부터 깎아 12년째에 멈춘다', () => {
    expect([ages(2025, 1), ages(2025, 2)]).toEqual([[3, 3], [2, 3]]);
    expect(carTax({ kind: 'car', cc: 2000, year: 2025, half: 2 }).cuts).toEqual([0, 5]);
    expect([2016, 2005].map(year => carTax({ kind: 'car', cc: 2000, year, half: 1 }).whole)).toEqual([260000, 260000]);
  });
  it('1월에 한꺼번에 내면 334일치의 5%를 뺀다', () => {
    // 400,000 × 334 ÷ 365 × 5% = 18,301. 381,690 + 114,500
    const { ways } = carTax({ kind: 'car', cc: 2000, year: 2026, half: 1 });
    expect(ways[0]).toEqual({ month: 1, pay: 496190, less: 23810 });
    // 6월에는 하반기분 200,000의 5%인 10,000을 뺀다. 390,000 × 1.3
    expect(ways[2].pay).toBe(507000);
    // 9월에는 상반기분을 이미 냈고, 하반기분의 절반에만 5%다. 260,000 + 195,000 × 1.3
    expect(ways[3].pay).toBe(513500);
  });
});

describe('자동차세 계산 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  it('예시로 시작하고, 배기량과 해를 고치면 다시 셈한다', () => {
    const p = openPage(html, '/calc/car-tax', '2027-01-04');
    expect([p.seen('example'), p.say('o-whole'), p.seen('ton-field')]).toEqual([true, '519,480원', false]);
    p.write('cc', '2,000cc');
    expect([p.seen('example'), p.say('o-top'), p.say('o-less'), p.say('o-whole'), p.say('o-3')]).toEqual([false, '496,190원', '23,810원', '520,000원', '500,400원']);
    p.choose('year', '2020');
    expect(p.say('why')).toBe('오래된 차라 30% 깎은 금액입니다.');
    p.write('cc', '모닝');
    expect(p.seen('out')).toBe(false);
    expect(p.noise).toEqual([]);
  });
  it('화물차는 무게를 고르고 배기량은 묻지 않는다', () => {
    const p = openPage(html, '/calc/car-tax', '2027-01-04');
    const truck = p.window.document.querySelector('input[value=truck]');
    truck.checked = true;
    p.fire(truck, 'change');
    expect([p.seen('cc-field'), p.seen('when-field'), p.seen('ton-field'), p.say('o-whole')]).toEqual([false, false, true, '28,500원']);
    expect(p.say('why')).toBe('한 해 세금이 10만 원까지인 차는 6월에 한 해치가 한 번에 나오기도 합니다.');
  });
  it('글에 적은 마감과 금액이 맞는다', () => {
    const text = openPage(html, '/calc/car-tax', '2027-01-04').window.document.querySelector('main').textContent.replace(/[\s\u00A0]+/g, ' ');
    expect(text).toContain('2027년은 2월 1일(월)까지');
    expect(text).toContain('119,880원을 더해 519,480원입니다. 1월에 내면 495,700원이라 23,780원을 덜 냅니다');
  });
  it('배기량을 리터로 적으면 cc로 적으라고 알리고 답을 감춘다', () => {
    const p = openPage(html, '/calc/car-tax', '2027-01-04');
    p.write('cc', '2.0');
    expect([p.say('cc-say'), p.seen('out')]).toEqual(['배기량을 cc로 적어 주세요. 2.0이면 2000입니다.', false]);
    p.write('cc', '1998');
    expect([p.say('cc-say'), p.seen('out')]).toEqual(['', true]);
  });
});
