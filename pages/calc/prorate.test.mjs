// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { openPage } from './open.js';
import { prorate, restDay } from './prorate-calc.js';
import { page } from './prorate.mjs';

const five = { works: '월화수목금', hours: 8 };

describe('다닌 날만큼의 월급', () => {
  it('달력의 날수와 유급일로 셈한다', () => {
    // 2027년 1월: 31일, 월~금 21일, 일요일 5일. 18일부터는 14일, 월~금 10일, 일요일 2일
    const p = prorate({ monthly: 2500000, from: '2027-01-18', to: '2027-01-31', ...five });
    expect(p).toMatchObject({ all: 31, days: 14, worked: 10, rests: 2, paid: 12, paidAll: 26, time: 96 });
    expect([p.calendar, p.byPaid, p.least, p.pay, p.low]).toEqual([1129033, 1153847, 1027200, 1129033, false]);
  });
  it('최저시급으로 셈한 것보다 적으면 최저시급을 따른다', () => {
    const p = prorate({ monthly: 10700 * 209, from: '2027-01-18', to: '2027-01-31', ...five });
    expect([p.calendar, p.least, p.pay, p.low]).toEqual([1009942, 1027200, 1027200, true]);
    expect(prorate({ monthly: 10320 * 209, from: '2026-12-01', to: '2026-12-15', ...five }).wage).toBe(10320);
  });
  it('온 달을 다니면 월급 그대로이고, 2월은 28일로 나눈다', () => {
    expect(prorate({ monthly: 2500000, from: '2027-02-01', to: '2027-02-28', ...five }).calendar).toBe(2500000);
    expect(prorate({ monthly: 2800000, from: '2027-02-15', to: '2027-02-28', ...five }).calendar).toBe(1400000);
  });
  it('한 주 15시간이 안 되면 주휴일이 없고, 일요일에 일하면 쉬는 첫 요일이 주휴일이다', () => {
    expect(prorate({ monthly: 500000, from: '2027-01-18', to: '2027-01-31', works: '토일', hours: 7 })).toMatchObject({ worked: 4, rests: 0, time: 28 });
    expect([restDay('월화수목금'), restDay('수목금토일'), restDay('일월화수목금토')]).toEqual(['일', '월', '']);
    // 엿새 일해도 주휴는 40시간의 5분의 1까지다
    expect(prorate({ monthly: 3000000, from: '2027-01-18', to: '2027-01-24', works: '월화수목금토', hours: 8 }).time).toBe(56);
  });
});

describe('일할계산 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const open = () => openPage(html, '/calc/prorated-pay', '2027-01-20');
  const pick = (p, id, day) => {
    p.$(id).value = day;
    p.fire(p.$(id), 'input');
  };
  const kind = (p, i) => {
    const input = p.window.document.querySelectorAll('input[name=kind]')[i];
    input.checked = true;
    p.fire(input, 'change');
  };

  it('들어온 날과 월급을 적으면 금액과 보낼 글이 나온다', () => {
    const p = open();
    expect([p.seen('example'), p.seen('mine'), p.seen('from-field'), p.seen('to-field')]).toEqual([true, false, true, false]);
    pick(p, 'from', '2027-01-18');
    p.write('pay', '2500000');
    expect([p.say('o-top'), p.say('o-days'), p.say('o-paid'), p.say('o-least'), p.seen('example')]).toEqual(['1,129,033원', '31일 가운데 14일', '1,153,847원', '1,027,200원', false]);
    expect(p.say('why')).toBe('월급 2,500,000원 ÷ 31일 × 14일입니다. 쉬는 날도 날수에 넣습니다.');
    p.write('memo', '김보기');
    expect(p.say('letter')).toBe('1월 급여 안내\n받는 분: 김보기\n일한 기간: 1월 18일부터 1월 31일까지 14일\n한 달 월급: 2,500,000원\n셈한 법: 2,500,000원 ÷ 31일 × 14일\n이번 달 급여: 1,129,033원\n여기에서 세금과 4대보험료를 떼고 보내 드립니다.');
    p.write('pay', '2236300');
    expect([p.say('o-top'), p.say('letter').includes('최저시급 10,700원 × 96시간(주휴 포함)')]).toEqual(['1,027,200원', true]);
    expect(p.noise).toEqual([]);
  });
  it('그만둔 달은 1일부터 마지막 날까지, 둘 다면 두 날 사이다', () => {
    const p = open();
    kind(p, 1);
    pick(p, 'to', '2027-01-15');
    expect([p.say('o-days'), p.seen('from-field'), p.seen('to-field')]).toEqual(['31일 가운데 15일', false, true]);
    kind(p, 2);
    pick(p, 'from', '2027-01-11');
    expect(p.say('o-days')).toBe('31일 가운데 5일');
    pick(p, 'from', '2027-01-20');
    expect([p.seen('out'), p.say('wrong')]).toEqual([false, '마지막 날이 첫날보다 앞에 있습니다.']);
    pick(p, 'from', '2026-12-20');
    expect(p.say('wrong')).toBe('같은 달의 두 날을 골라 주세요. 온전히 일한 달은 월급을 그대로 줍니다.');
  });
  it('요일을 모두 끄거나 모르는 해를 고르면 셈하지 않는다', () => {
    const p = open();
    p.window.document.querySelectorAll('input[name=work]').forEach((input) => {
      input.checked = false;
      p.fire(input, 'change');
    });
    expect([p.seen('out'), p.say('wrong')]).toEqual([false, '일하는 요일을 하나 이상 골라 주세요.']);
    pick(p, 'from', '2028-01-10');
    expect(p.say('wrong')).toBe('2026년 1월 1일부터 2027년 12월 31일까지만 셉니다.');
  });
  it('표와 글의 금액은 셈과 같다', () => {
    const text = open().window.document.querySelector('.text').textContent.replace(/\s+/g, ' ');
    expect(text).toContain('1월 18일14일1,129,0331,354,839');
    expect(text).toContain('2,236,300원 ÷ 31일 × 14일1,009,942');
    expect(text).toContain('10,700원 × 96시간1,027,200');
  });
});
