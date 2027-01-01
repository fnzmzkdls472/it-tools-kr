// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { daysLate, late, monthsAfter, steps } from './late-calc.js';
import { WHICH, page } from './late.mjs';
import { openPage } from './open.js';

const due = '2027-01-25';

describe('가산세의 셈', () => {
  it('마감에서 몇 달이 되는 마지막 날을 센다', () => {
    expect([1, 3, 6].map(k => monthsAfter(due, k))).toEqual(['2027-02-25', '2027-04-25', '2027-07-25']);
    expect(monthsAfter('2027-01-31', 1)).toBe('2027-02-28');
    expect(monthsAfter('2027-01-30', 1)).toBe('2027-02-28'); // 1월 31일부터 세는데 2월에 31일이 없다
    expect(monthsAfter('2027-05-31', 1)).toBe('2027-06-30');
    expect(monthsAfter('2026-12-10', 2)).toBe('2027-02-10');
  });
  it('일주일, 한 달, 석 달, 여섯 달로 깎는 비율이 갈린다', () => {
    const cut = day => late({ what: 'none', amount: 1e6, due, day }).cut;
    expect(['2027-02-01', '2027-02-02', '2027-02-25', '2027-02-26', '2027-04-25', '2027-04-26', '2027-07-25', '2027-07-26'].map(cut)).toEqual([75, 50, 50, 30, 30, 20, 20, 0]);
    // 20만 원의 25%는 5만, 이자는 100만 × 7일 × 0.022% = 1,540
    expect(late({ what: 'none', amount: 1e6, due, day: '2027-02-01' })).toMatchObject({ base: 200000, fine: 50000, days: 7, interest: 1540, sum: 51540, total: 1051540 });
  });
  it('2026년에 한 신고는 일주일 안이어도 50%이고, 해를 넘긴 일주일은 1월 1일부터 75%다', () => {
    expect(steps('none', '2026-07-27')[0]).toEqual(['2026-08-27', 50]);
    expect(late({ what: 'none', amount: 1e6, due: '2026-12-28', day: '2026-12-30' }).cut).toBe(50);
    expect(late({ what: 'none', amount: 1e6, due: '2026-12-28', day: '2027-01-02' }).cut).toBe(75);
  });
  it('2027년부터의 마감은 낸 날도 세고, 그 앞은 세지 않는다', () => {
    expect(daysLate(due, '2027-01-26')).toBe(1);
    expect(daysLate('2026-07-27', '2026-07-28')).toBe(0);
    expect(daysLate('2026-07-27', '2027-01-01')).toBe(157);
  });
  it('적게 신고한 것은 10%이고 한 달 안이면 90%를 깎는다', () => {
    expect(late({ what: 'less', amount: 1e6, due, day: '2027-02-25' })).toMatchObject({ base: 100000, cut: 90, fine: 10000, days: 31, interest: 6820, sum: 16820 });
    expect(late({ what: 'less', amount: 1e6, due, day: '2029-01-26' }).cut).toBe(0);
  });
  it('원천세는 3%에 이자를 더하고 10%에서 멈춘다', () => {
    expect(late({ what: 'staff', amount: 1e5, due: '2027-01-11', day: '2027-02-10' })).toMatchObject({ fine: 3000, days: 30, interest: 660, sum: 3660 });
    expect(late({ what: 'staff', amount: 1e5, due: '2027-01-11', day: '2028-12-31' }).sum).toBe(10000);
  });
  it('돈만 늦었으면 이자뿐이고, 마감 안이면 0원이다', () => {
    expect(late({ what: 'pay', amount: 1e6, due, day: '2027-02-25' })).toMatchObject({ fine: 0, sum: 6820 });
    expect(late({ what: 'none', amount: 1e6, due, day: due }).sum).toBe(0);
  });
});

describe('가산세 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  const rows = p => [...p.$('rows').rows].map(row => [...row.cells].map(x => x.textContent).join(' '));

  it('마감이 쉬는 날을 넘긴 날짜다', () => {
    expect(WHICH.map(([, day]) => day)).toEqual(['2027-01-25', '2026-07-27', '2026-06-01', '2027-05-31', '2027-01-11', '2027-02-10', '', '']);
  });
  it('마감 전에는 아직 늦지 않았다고 하고, 언제 하면 얼마인지는 보여 준다', () => {
    const p = openPage(html, '/calc/late-tax', '2027-01-01');
    expect(p.noise).toEqual([]);
    expect(p.seen('late')).toBe(false);
    expect(p.say('early')).toContain('마감이 1월 25일(월)이라 아직 늦지 않았습니다');
    expect(rows(p)[0]).toBe('2월 1일(월)까지 51,540원');
    expect(rows(p)).toHaveLength(4);
  });
  it('늦은 날에 열면 바로 금액이 나온다', () => {
    const p = openPage(html, '/calc/late-tax', '2027-02-03');
    p.write('amount', '2000000');
    // 40만의 절반 20만, 이자는 200만 × 9일 × 0.022% = 3,960
    expect(p.say('o-sum')).toBe('203,960원');
    expect(p.say('o-total')).toBe('2,203,960원');
    expect(p.say('why')).toBe('원래 400,000원인데 빨리 해서 50% 깎였습니다.');
    expect(p.seen('example')).toBe(false);
    expect(rows(p)[0]).toBe('2월 1일(월)까지 지남');
  });
  it('원천세를 고르면 물음이 줄고, 다른 마감이면 날짜를 묻는다', () => {
    const p = openPage(html, '/calc/late-tax', '2027-02-10');
    p.choose('which', '4');
    expect(p.seen('what-field')).toBe(false);
    p.write('amount', '100000');
    expect(p.say('o-sum')).toBe('3,660원');
    p.choose('which', '6');
    expect([p.seen('due-field'), p.seen('out'), p.seen('what-field')]).toEqual([true, false, true]);
    p.write('due', '2026-10-26');
    expect(p.seen('out')).toBe(true);
    p.write('due', '2020-01-28');
    expect(p.say('due-say')).toContain('2024년 12월 1일부터');
  });
});
