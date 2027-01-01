// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { hire } from './hire-calc.js';
import { page } from './hire.mjs';
import { openPage } from './open.js';

describe('직원 한 명에게 드는 돈', () => {
  it('월급 250만 원을 손으로 셈한 것과 같다', () => {
    // 국민연금 5% 125,000. 건강보험 3.595% 89,875 → 89,870. 장기요양 13.9% 12,491.9 → 12,490. 고용보험 1.25% 31,250
    // 산재 0.86% 21,500. 퇴직금 2,500,000 ÷ 209 × 240 ÷ 12 = 239,234.4
    const p = hire({ pay: 2500000, month: '2027-01' });
    expect(p).toMatchObject({ pension: 125000, health: 89870, care: 12490, job: 31250, hurt: 21500, boss: 280110, later: 239235, total: 3019345 });
    expect(p.year).toBe(3019345 * 12);
  });
  it('식대에는 보험료가 붙지 않고, 퇴직금에는 들어간다', () => {
    const p = hire({ pay: 2300000, meal: 200000 });
    expect([p.pension, p.hurt, p.later]).toEqual([115000, 19780, 239235]);
    expect(p.total).toBeLessThan(hire({ pay: 2500000 }).total);
  });
  it('국민연금은 상한까지만 낸다', () => {
    expect(hire({ pay: 8000000, month: '2027-01' }).pension).toBe(329500); // 6,590,000 × 5%
  });
});

describe('직원 인건비 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = () => openPage(html, '/calc/staff-cost', '2027-01-05');

  it('월급을 적으면 드는 돈이 나온다', () => {
    const p = open();
    expect([p.say('o-total'), p.seen('example')]).toEqual(['3,019,345원', true]);
    p.write('pay', '3000000');
    expect([p.say('o-total'), p.seen('example')]).toEqual([`${hire({ pay: 3e6 }).total.toLocaleString('ko-KR')}원`, false]);
    p.check('retire', false);
    expect(p.say('few')).not.toContain('퇴직금');
    p.choose('work', '4');
    expect(p.say('few')).toContain('산재보험 (건설)106,800원'); // 3.56%
    expect(p.noise).toEqual([]);
  });
  it('만 원 단위로 적으면 원으로 적어 달라고 한다', () => {
    const p = open();
    p.write('pay', '250');
    expect([p.seen('out'), p.say('pay-say')]).toEqual([false, '원으로 적어 주세요. 250만 원이면 2,500,000입니다.']);
    p.write('pay', '250만');
    expect([p.seen('out'), p.say('pay-say')]).toEqual([true, '2,500,000원으로 읽었습니다.']);
  });
  it('식대는 20만 원까지다', () => {
    const p = open();
    p.write('meal', '200000');
    expect([p.seen('out'), p.say('meal-say')]).toEqual([true, '']);
    p.write('meal', '250000');
    expect([p.seen('out'), p.say('meal-say')]).toEqual([false, '세금이 붙지 않는 식대는 한 달 20만 원까지입니다. 넘는 돈은 월급에 더해 적으세요.']);
  });
});
