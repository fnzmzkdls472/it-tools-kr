// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { openPage } from './open.js';
import { dayPay, split } from './over-calc.js';
import { page } from './over.mjs';

const at = (from, to, rest, more) => ({ from: from * 60, to: to * 60, rest, ...more });

describe('하루의 수당', () => {
  it('8시간을 넘으면 연장이고, 밤 10시부터 6시까지가 야간이다', () => {
    expect(split(at(9, 22, 60))).toMatchObject({ work: 720, plain: 480, over: 240, night: 0 });
    expect(split(at(14, 24, 60))).toMatchObject({ work: 540, plain: 480, over: 60, night: 120 });
    // 밤을 새운 날: 밤 9시부터 아침 7시까지, 밤은 8시간
    expect(split(at(21, 7, 60))).toMatchObject({ stay: 600, work: 540, over: 60, night: 480 });
    // 새벽에 나와도 6시까지는 야간이다
    expect(split(at(4, 13, 60))).toMatchObject({ work: 480, over: 0, night: 120 });
  });
  it('시급이면 그날 줄 돈을 모두, 겹치면 또 얹는다', () => {
    // 8 × 10,700 + 1 × 16,050 + 2 × 5,350
    expect(dayPay({ pay: 10700, ...at(14, 24, 60) }).give).toBe(85600 + 16050 + 10700);
    expect(dayPay({ pay: 10700, five: false, ...at(14, 24, 60) }).give).toBe(9 * 10700);
    expect(dayPay({ pay: 10700, days: 3, ...at(14, 24, 60) }).give).toBe(3 * 112350);
  });
  it('쉬는 날은 8시간까지 1.5배, 그 뒤는 2배다', () => {
    expect(dayPay({ pay: 10000, red: true, ...at(9, 20, 60) })).toMatchObject({ red1: 480, red2: 120, over: 0, give: 120000 + 40000 });
  });
  it('월급이면 평일 여덟 시간은 월급에 있고, 40시간을 채웠으면 모두 연장이다', () => {
    const p = dayPay({ pay: 2508000, salary: true, ...at(9, 20, 60) }); // 시급 12,000원
    expect([p.hour, p.lines.plain, p.give]).toEqual([12000, 0, 36000]);
    expect(dayPay({ pay: 2508000, salary: true, more: true, ...at(9, 14, 0) }).give).toBe(5 * 18000);
  });
});

describe('연장, 야간, 휴일수당 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = () => openPage(html, '/calc/overtime-pay', '2027-01-05');
  const radio = (p, name, i) => {
    const input = p.window.document.querySelectorAll(`input[name=${name}]`)[i];
    input.checked = true;
    p.fire(input, 'change');
  };
  const clock = (p, id, value) => {
    p.$(id).value = value;
    p.fire(p.$(id), 'input');
  };

  it('시각을 고르면 나눠서 센다', () => {
    const p = open();
    expect([p.say('l-top'), p.say('o-top'), p.seen('example'), p.seen('salary-field')]).toEqual(['그날 줄 돈', '149,800원', true, false]);
    p.write('wage', '10700');
    clock(p, 'from', '14:00');
    clock(p, 'to', '00:00');
    expect([p.say('o-top'), p.say('o-work'), p.seen('example')]).toEqual(['112,350원', '9시간', false]);
    expect(p.say('few')).toBe('여덟 시간까지8시간85,600원연장1시간 × 1.516,050원밤 10시~6시2시간 × 0.510,700원');
    p.check('five', false);
    expect([p.say('o-top'), p.say('why')]).toEqual(['96,300원', '4명까지인 가게는 더 얹지 않고 일한 시간만큼만 줍니다.']);
    expect(p.noise).toEqual([]);
  });
  it('최저시급보다 적으면 알린다', () => {
    const p = open();
    p.write('wage', '9000');
    expect([p.seen('out'), p.say('wage-say')]).toEqual([true, '2027년 최저시급 10,700원보다 적습니다.']);
    p.write('wage', '10700');
    p.write('days', '400');
    expect([p.say('wage-say'), p.say('days-say')]).toEqual(['', '31까지만 적을 수 있습니다.']);
  });
  it('월급과 쉬는 날', () => {
    const p = open();
    radio(p, 'way', 1);
    p.write('salary', '2508000');
    expect([p.say('l-top'), p.say('o-top')]).toEqual(['월급에 더할 수당', '72,000원']);
    radio(p, 'kind', 1);
    expect([p.say('o-top'), p.seen('more-field')]).toEqual(['240,000원', false]); // 8시간 144,000 + 4시간 96,000
  });
  it('쉬는 시간이 모자라거나 일한 시간보다 길면 알린다', () => {
    const p = open();
    p.choose('rest', '0');
    expect(p.say('rest-say')).toBe('13시간을 일하면 쉬는 시간을 60분 이상 줘야 합니다.');
    clock(p, 'to', '10:00');
    p.choose('rest', '120');
    expect([p.seen('out'), p.say('wrong')]).toEqual([false, '일한 시간보다 쉰 시간이 깁니다. 시간을 다시 골라 주세요.']);
  });
  it('표와 글의 금액은 셈과 같다', () => {
    const text = open().window.document.querySelector('.text').textContent.replace(/\s+/g, ' ');
    expect(text).toContain('밤의 연장2배21,400');
    expect(text).toContain('2,500,00011,96217,94323,924');
    expect(text).toContain('모두 112,350원입니다');
  });
});
