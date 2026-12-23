import { describe, expect, it } from 'vitest';
import { after, before, leave, monthHours, pay, pools, push, total, yearly } from './leave-calc.js';

const FULL = { day: 8, week: 40 };
const man = (hire, more = {}) => ({ hire, fiscal: false, hours: FULL, ...more });
const pushes = (who, day) => leave(who, day).live.flatMap(pool => push(who, pool));

// 고용노동부 답변과 안내에 나온 날짜와 날 수를 그대로 적었다
describe('노동부가 든 예', () => {
  it('1년(365일)만 일하면 11일이고, 하루 더 다니면 15일이 생긴다', () => {
    expect(leave(man('2027-01-01'), '2027-12-31')).toMatchObject({ first: true, got: 11, to: '2027-12-31', next: { day: '2028-01-01', days: 15 } });
    expect(leave(man('2027-01-01'), '2028-01-01')).toMatchObject({ first: false, got: 15, since: '2028-01-01', to: '2028-12-31' });
    expect(total(man('2027-01-01'), '2028-01-01')).toBe(26);
  });

  it.each([[1, 15], [2, 15], [3, 16], [4, 16], [5, 17], [10, 19], [20, 24], [21, 25], [30, 25]])('%i년을 채우면 %i일', (n, days) => {
    expect(yearly(n)).toBe(days);
    expect(leave(man(`${2027 - n}-03-02`), '2027-03-02').got).toBe(days);
  });

  it('사용 촉진: 1년이 넘은 사람은 7월 1일부터 열흘, 2차는 10월 31일까지', () => {
    expect(pushes(man('2025-01-01'), '2027-07-01')).toEqual([{ from: '2027-07-01', to: '2027-07-10', until: '2027-10-31' }]);
  });

  it('사용 촉진: 1년이 안 된 사람은 먼저 생긴 9일과 나중에 생긴 2일을 따로 한다', () => {
    expect(leave(man('2027-01-01'), '2027-10-01').got).toBe(9);
    expect(leave(man('2027-01-01'), '2027-12-01').got).toBe(11);
    expect(pushes(man('2027-01-01'), '2027-10-01')).toEqual([
      { from: '2027-10-01', to: '2027-10-10', until: '2027-11-30' },
      { from: '2027-12-01', to: '2027-12-05', until: '2027-12-21' },
    ]);
  });

  it('회계연도: 7월 1일에 들어오면 다음 해 1월 1일에 15일 × 184 ÷ 365, 7.56일이다', () => {
    const who = man('2027-07-01', { fiscal: true });
    expect(pools(who, '2028-01-01')[1]).toMatchObject({ yearly: true, part: { days: 184, all: 365 }, from: '2028-01-01', to: '2028-12-31' });
    expect(Math.round(15 * 184 / 365 * 100) / 100).toBe(7.56);
    // 달마다 생긴 6일과 반날 자리로 올린 8일. 둘은 끝나는 날이 다르다
    expect(leave(who, '2028-01-01')).toMatchObject({ both: true, late: false, got: 14, since: '2027-07-01', next: { day: '2028-02-01', days: 1 } });
    expect(leave(who, '2028-07-01')).toMatchObject({ both: false, late: true, got: 8, since: '2028-07-01', to: '2028-12-31', next: { day: '2029-01-01', days: 15 } });
  });

  it('짧게 일하면 시간에 맞춰 줄고, 한 주 15시간이 안 되면 부르는 쪽에서 거른다', () => {
    expect(leave(man('2026-03-02', { hours: { day: 4, week: 20 } }), '2027-05-01').got).toBe(15); // 60시간
    expect(leave(man('2026-03-02', { hours: { day: 8, week: 24 } }), '2027-05-01').got).toBe(9); // 72시간
    expect(pools(man('2026-03-02', { hours: { day: 5, week: 17 } }), '2026-05-01')[0].some[0]).toEqual(['2026-04-02', 4]); // 3.4시간은 4시간으로
  });
});

describe('날짜', () => {
  // 그달에 같은 날이 없으면 다음 달 1일에 한 달이 찬다(민법 제160조)
  it.each([['2027-01-31', 1, '2027-03-01'], ['2027-01-31', 2, '2027-03-31'], ['2028-02-29', 12, '2029-03-01'], ['2028-02-29', 48, '2032-02-29'], ['2026-12-31', 2, '2027-03-01'], ['2027-05-18', 1, '2027-06-18']])('%s 에서 %i달을 채우면 %s', (day, n, want) => {
    expect(after(day, n)).toBe(want);
  });

  it.each([['2027-03-31', 1, '2027-02-28'], ['2028-03-01', 3, '2027-12-01'], ['2027-08-31', 6, '2027-02-28']])('%s 의 %i달 앞은 %s', (day, n, want) => {
    expect(before(day, n)).toBe(want);
  });

  it('들어온 날에는 0일이고, 들어오기 전은 답하지 않는다', () => {
    expect(leave(man('2027-05-18'), '2027-05-18')).toMatchObject({ first: true, got: 0, left: 0, next: { day: '2027-06-18', days: 1 } });
    expect(leave(man('2027-05-18'), '2027-05-17')).toBeUndefined();
  });

  it('1월 1일에 들어온 사람은 두 기준이 같다', () => {
    for (const day of ['2027-06-30', '2028-01-01', '2030-12-31', '2031-01-01']) {
      expect(leave(man('2027-01-01', { fiscal: true }), day)).toMatchObject({ got: leave(man('2027-01-01'), day).got, to: leave(man('2027-01-01'), day).to });
    }
  });

  it('회계연도의 첫 1월 1일 바로 뒤에도 달마다 하나씩 더 생긴다. 11일을 넘지는 않는다', () => {
    const who = man('2026-09-14', { fiscal: true });
    expect(leave(who, '2027-09-13').live[0].some).toHaveLength(11);
    expect(leave(who, '2027-09-13').got).toBe(11 + 4.5);
    expect(leave(who, '2027-09-14').got).toBe(4.5);
  });
});

describe('쓴 날과 돈', () => {
  it('반차와 더 쓴 날도 그대로 뺀다', () => {
    expect(leave(man('2024-03-04'), '2027-05-18', 3.5)).toMatchObject({ got: 16, left: 12.5, to: '2028-03-03' });
    expect(leave(man('2027-01-04'), '2027-05-18', 6)).toMatchObject({ got: 4, left: -2 });
  });

  it('월급은 209시간으로 나누고, 하루 여덟 시간을 곱한다', () => {
    expect(pay({ month: 2090000 }, 1)).toEqual({ base: 209, one: 80000, sum: 80000 });
    expect(pay({ month: 3000000 }, 12.5)).toEqual({ base: 209, one: 114833, sum: 1435407 }); // 원 아래는 마지막에 한 번만 다듬는다
    expect(pay({ hour: 10700, hours: { day: 4, week: 20 } }, 14)).toMatchObject({ one: 42800, sum: 599200 });
  });

  it('짧게 일하는 사람의 월급은 주휴 시간까지 넣은 한 달 시간으로 나눈다', () => {
    expect([40, 44, 20, 15].map(monthHours)).toEqual([209, 209, 104.3, 78.2]);
    expect(pay({ month: 1116010, hours: { day: 4, week: 20 } }, 1).one).toBe(42800); // 시급 10,700원으로 정한 월급
  });
});
