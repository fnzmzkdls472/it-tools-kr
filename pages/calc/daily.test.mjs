// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { dayTax, dues, pay } from './daily-calc.js';
import { page } from './daily.mjs';
import { openPage } from './open.js';

const one = (wage, more) => pay({ wage, days: 1, together: true, year: 2027, ...more });

describe('일당에서 뗄 돈', () => {
  it('15만 원까지는 소득세가 없고, 1,000원이 안 되면 떼지 않는다', () => {
    // (200,000 - 150,000) × 6% = 3,000, 55%를 깎으면 1,350
    expect([150000, 150001, 187000, 200000, 250000].map(dayTax)).toEqual([0, 0, 999, 1350, 2700]);
    expect([one(187000).tax, one(188000).tax, one(200000).tax]).toEqual([0, 1020, 1350]);
    expect(one(200000)).toMatchObject({ tax: 1350, local: 130, job: 2000, net: 196520 });
  });
  it('며칠치를 모아 주면 모은 세금으로 1,000원을 본다', () => {
    expect(pay({ wage: 180000, days: 5, together: true, year: 2027 })).toMatchObject({ gross: 900000, tax: 4050, local: 400, job: 9000, net: 886550 });
    expect(pay({ wage: 180000, days: 5, together: false, year: 2027 })).toMatchObject({ tax: 0, job: 9000, net: 891000 });
  });
  it('고용보험료는 2026년에 0.9%, 2027년에 1%다', () => {
    expect([one(150000, { year: 2026 }).job, one(150000).job]).toEqual([1350, 1500]);
  });
  it('내는 날이 쉬는 날이면 그다음 날이다', () => {
    expect(dues('2027-01-31')).toEqual({ tax: '2027-02-10', work: '2027-02-15', slip: '2027-03-02' });
    expect(dues('2026-12-31')).toEqual({ tax: '2027-01-11', work: '2027-01-15', slip: '2027-02-01' });
  });
});

describe('일당 계산 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = day => openPage(html, '/calc/daily-wage', day);

  it('처음에는 예시로 셈해 두고, 일당을 적으면 명세서와 할 일이 나온다', () => {
    const p = open('2027-01-05');
    expect([p.say('o-top'), p.seen('example'), p.seen('mine'), p.seen('ways')]).toEqual(['148,500원', true, false, false]);
    p.write('amount', '200000');
    expect([p.say('o-top'), p.say('o-sum'), p.say('o-tax'), p.say('o-local'), p.say('o-job')]).toEqual(['196,520원', '3,480원', '1,350원', '130원', '2,000원']);
    expect(p.say('why')).toBe('하루 15만 원을 넘은 50,000원의 2.7%가 소득세입니다.');
    p.write('memo', '김보기');
    expect(p.say('letter')).toBe('임금명세서\n받는 사람: 김보기\n준 날: 2027년 1월 5일\n일당: 200,000원 × 1일 = 200,000원\n소득세: 1,350원\n지방소득세: 130원\n고용보험료: 2,000원\n뗀 돈 합계: 3,480원\n받으실 돈: 196,520원');
    expect([p.say('tax-day'), p.say('work-day'), p.say('slip-day')]).toEqual(['2월 10일(수)까지', '2월 15일(월)까지', '3월 2일(화)까지']);
    expect(p.noise).toEqual([]);
  });
  it('이틀부터는 모아 주는지 그날그날 주는지 고른다', () => {
    const p = open('2027-01-05');
    p.write('amount', '180000');
    p.write('days', '5');
    expect([p.seen('ways'), p.say('l-gross'), p.say('o-top')]).toEqual([true, '일당 5일치', '886,550원']);
    const each = p.window.document.querySelectorAll('input[name=way]')[1];
    each.checked = true;
    p.fire(each, 'change');
    expect([p.say('o-top'), p.say('why')]).toEqual(['891,000원', '소득세가 한 번에 1,000원이 안 되어 떼지 않습니다. 며칠치를 모아서 주면 뗄 수도 있습니다.']);
  });
  it('못 읽는 금액과 요율을 모르는 해는 셈하지 않는다', () => {
    const p = open('2027-01-05');
    p.write('amount', '이십만쯤');
    expect([p.seen('out'), p.seen('mine')]).toEqual([false, false]);
    p.write('amount', '200000');
    p.$('day').value = '2028-01-03';
    p.fire(p.$('day'), 'input');
    expect([p.seen('out'), p.say('day-say')]).toEqual([false, '2026년 1월 1일부터 2027년 12월 31일까지 준 돈만 계산합니다.']);
  });
  it('표와 글의 금액은 셈과 같다', () => {
    const p = open('2027-01-05');
    const text = p.window.document.querySelector('.text').textContent.replace(/\s+/g, ' ');
    expect(text).toContain('891,000원에서 886,550원으로');
    expect(text).toContain('85,600085084,750');
  });
});
