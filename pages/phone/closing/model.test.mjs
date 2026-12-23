import { describe, expect, it } from 'vitest';
import { DAY, example } from './example.js';
import { COINS, MANY, MAX, carried, clean, clues, coinName, empty, gapText, inside, message, monthOf, newDay, people, pileText, seen, settle, shopDay, takeOut, unitOf } from './model.js';

const till = (counts, check = 0) => ({ counts, check });
const day = (date, more = {}) => ({ ...newDay(), day: date, ...more });
const all = (...days) => ({ ...empty(), days });
const today = example.days.find(one => one.day === DAY);

describe('금고의 돈', () => {
  it('센 것에 금액을 곱해 더하고 수표를 보탠다', () => {
    expect(inside(till({ 50000: 3, 10000: 24, 5000: 9, 1000: 52, 500: 23, 100: 47, 50: 4, 10: 10 }))).toBe(503500);
    expect([inside(till({}, 200000)), inside(till({}))]).toEqual([200000, 0]);
  });

  it('0개라고 적은 것도 센 것이다', () => {
    expect([till({}), till({ 1000: 0 }), till({}, 100000)].map(seen)).toEqual([false, true, true]);
  });

  it('돈의 이름과 세는 말', () => {
    expect(COINS.map(won => `${coinName(won)} ${unitOf(won)}`)).toEqual(['5만원 장', '1만원 장', '5천원 장', '1천원 장', '500원 개', '100원 개', '50원 개', '10원 개']);
  });
});

describe('뺄 돈', () => {
  it('큰 것부터 있는 만큼 뺀다', () => {
    const { counts, check } = today;
    expect(takeOut({ counts, check }, 303500)).toEqual({ counts: { 50000: 3, 10000: 15, 1000: 3, 500: 1 }, check: 0, money: 303500, short: 0 });
    expect(pileText(takeOut(till({ 10000: 3, 5000: 20 }), 65000)).replaceAll('\u00A0', ' ')).toBe('1만원 3장, 5천원 7장');
  });

  it('지폐만 빼면 동전은 금고에 남는다', () => {
    expect(takeOut(till({ 10000: 5, 500: 9 }), 34500, true)).toEqual({ counts: { 10000: 3 }, check: 0, money: 30000, short: 4500 });
  });

  it('딱 맞게 뺄 수 없으면 적게 빼고, 넘게 빼지 않는다', () => {
    expect(takeOut(till({ 50000: 2 }), 80000)).toEqual({ counts: { 50000: 1 }, check: 0, money: 50000, short: 30000 });
    expect(takeOut(till({ 10000: 5 }), -30000)).toEqual({ counts: {}, check: 0, money: 0, short: 0 });
  });

  it('수표는 나눌 수 없어서, 뺄 돈보다 크면 두고 간다', () => {
    expect(takeOut(till({ 10000: 30 }, 100000), 250000)).toMatchObject({ check: 100000, counts: { 10000: 15 }, short: 0 });
    expect(takeOut(till({ 10000: 30 }, 300000), 250000)).toMatchObject({ check: 0, counts: { 10000: 25 }, short: 0 });
  });

  it('큰 것부터 빼는 것이 늘 가장 가깝다', () => { // 모든 경우를 세어 견준다
    const kinds = [10000, 5000, 1000, 500];
    for (let n = 0; n < 200; n++) {
      const have = Object.fromEntries(kinds.map((won, i) => [won, (n * (i + 3) + i * 7) % 4]));
      const want = (n * 1700) % 40000;
      let best = 0;
      for (let a = 0; a <= have[10000]; a++) {
        for (let b = 0; b <= have[5000]; b++) {
          for (let c = 0; c <= have[1000]; c++) {
            for (let d = 0; d <= have[500]; d++) {
              const money = a * 10000 + b * 5000 + c * 1000 + d * 500;
              best = money <= want ? Math.max(best, money) : best;
            }
          }
        }
      }
      expect(takeOut(till(have), want).money).toBe(best);
    }
  });
});

describe('하루 셈', () => {
  it('있어야 할 돈과 견주어 모자란 만큼을 말한다', () => {
    expect(settle(today)).toMatchObject({ all: 503500, put: 0, out: 12000, ought: 506500, gap: -3000, sold: 1761000, after: 200000, take: { money: 303500 } });
    expect(settle({ ...today, moves: [...today.moves, { what: '', money: 50000, put: true }] })).toMatchObject({ put: 50000, ought: 556500, gap: -53000 });
    expect([-3000, 500, 0, null].map(gapText)).toEqual(['3,000원 모자람', '500원 남음', '맞음', '']);
  });

  it('적지 않은 것은 0원으로 치지 않는다', () => {
    const none = { all: null, ought: null, gap: null, sold: null, take: null, after: null };
    expect(settle(newDay())).toMatchObject(none);
    expect(settle({ ...newDay(), start: 200000 })).toMatchObject(none); // 현금으로 판 돈을 모르면 있어야 할 돈도 모른다
    expect(settle({ ...newDay(), start: 200000, cash: 0, counts: { 10000: 20 } })).toMatchObject({ ought: 200000, gap: 0, sold: 0, after: 200000 });
    expect(settle({ ...newDay(), sales: [{ way: '카드', money: 5000 }] })).toMatchObject({ gap: null, sold: 5000 });
  });

  it('차이의 크기를 보고 짐작되는 것을 먼저 말한다', () => {
    expect(clues(-10000)[0]).toBe('딱 1만원 한 장 차이입니다. 겹쳐 있는 지폐가 없는지 다시 세어 보세요.');
    expect(clues(38100 - 31800)[0]).toContain('9로 나누어떨어지는 차이입니다.');
    expect(clues(-45000).slice(0, 2)).toEqual([expect.stringContaining('5만원과 5천원이 섞이면'), expect.stringContaining('9로 나누어떨어지는')]);
    expect(clues(9000)[0]).toContain('1만원과 1천원이 섞이면');
    expect(clues(-3000)[0]).toContain('꺼내 쓰고 적지 않은 돈');
    expect(clues(500)[0]).toContain('거스름돈을 덜 드렸거나');
  });
});

describe('날', () => {
  it('새벽 여섯 시 전에 적으면 어제의 마감이다', () => {
    expect([shopDay('2027-01-08', '00:40'), shopDay('2027-01-01', '05:59'), shopDay('2027-01-08', '06:00')]).toEqual(['2027-01-07', '2026-12-31', '2027-01-08']);
  });

  it('바로 앞의 마감에 남긴 돈을 찾는다', () => {
    const [a, b, c] = [
      day('2027-01-07', { wrote: 1, counts: { 10000: 30 }, left: 200000 }),
      day('2027-01-08', { wrote: 2, counts: { 10000: 25 }, left: 150000 }),
      day('2027-01-08', { wrote: 3 }), // 세지 않고 매출만 적은 마감
    ];
    expect(carried(all(b, a), '2027-01-07')).toEqual({ day: '2027-01-07', money: 200000, left: 200000 });
    expect(carried(all(b, a), '2027-01-08')).toEqual({ day: '2027-01-08', money: 150000, left: 150000 });
    expect(carried(all(c, b, a), '2027-01-09')).toEqual({ day: '2027-01-08', money: null, left: null });
    expect(carried(all(c, b, a), '2027-01-08', c.id)).toMatchObject({ money: 150000 }); // 고치는 마감은 세지 않는다
    expect(carried(all(b, a), '2027-01-06')).toBeNull();
  });

  it('자주 마감한 사람이 앞이다', () => {
    expect(people(example)).toEqual(['김하늘', '이민지', '박서준']);
    expect(people(all(day('2027-01-01')))).toEqual([]);
  });
});

describe('한 달', () => {
  it('방법마다 더하고 모자란 돈과 남은 돈은 따로 더한다', () => {
    const { rows, ways, by, cash, sold, short, over, taken } = monthOf(example, '2027-01');
    expect([rows.length, rows[0].day, ways]).toEqual([7, '2027-01-02', ['카드', '계좌이체', '배달앱']]);
    expect({ cash, sold, short, over, taken, ...by }).toEqual({ cash: 1310500, sold: 8199500, short: 4000, over: 500, taken: 1295000, 카드: 5688500, 계좌이체: 141000, 배달앱: 1059500 });
    expect(monthOf(example, '2027-02').rows).toEqual([]);
  });

  it('지금은 쓰지 않는 방법도 그달에 썼으면 나온다', () => {
    const data = { ...all(day('2027-01-03', { sales: [{ way: '지역화폐', money: 1000 }, { way: '배달앱', money: 2000 }] })), ways: ['카드', '배달앱'] };
    expect(monthOf(data, '2027-01').ways).toEqual(['배달앱', '지역화폐']);
  });
});

describe('글', () => {
  it('붙여 넣을 글에 적은 것이 모두 있다', () => {
    expect(message({ ...today, moves: [...today.moves, { what: '', money: 5000, put: true }] }, '보기카페').split('\n')).toEqual([
      '[보기카페] 1월 8일 금요일 마감 (김하늘)',
      '매출 1,761,000원',
      '- 현금 318,500',
      '- 카드 1,184,000',
      '- 계좌이체 46,000',
      '- 배달앱 212,500',
      '꺼내 쓴 돈 12,000원 (우유)',
      '넣은 돈 5,000원',
      '금고에 있는 돈 503,500원',
      '있어야 할 돈 511,500원, 8,000원 모자람',
      '내일 쓸 돈 200,000원, 뺀 돈 303,500원',
      '메모: 원두가 두 봉지 남았습니다. 내일 주문해 주세요.',
    ]);
  });

  it('적지 않은 것은 말하지 않는다', () => {
    expect(message(day(DAY, { sales: [{ way: '카드', money: 5000 }] }), '')).toBe('1월 8일 금요일 마감\n매출 5,000원\n- 카드 5,000');
  });
});

describe('읽어 온 자료', () => {
  it('제대로 된 것은 그대로 둔다', () => {
    expect(clean(structuredClone(example))).toEqual(example);
    expect(clean({})).toEqual(empty());
  });

  it('망가진 것은 맞는 꼴로 고치고, 날을 모르는 마감은 뺀다', () => {
    const [one, ...rest] = clean({
      shop: 3,
      ways: [' 카드 ', '카드', '', 7, ...Array.from({ length: 20 }, (_, i) => `방법${i}`)],
      notes: 'yes',
      days: [
        { day: DAY, at: '25:00', who: '가'.repeat(99), counts: { 50000: 2, 10000: -1, 5000: 1.5, 1000: '3', 777: 4 }, check: 'x', start: 'x', cash: null, left: 1e12, moves: [{ money: 0 }, { money: 500 }, null], sales: [{ way: '  ' }, { way: '카드', money: 'x' }], memo: null },
        { day: '2027-02-30' },
        null,
      ],
    }).days;
    expect(rest).toEqual([]);
    expect(one).toEqual({ id: expect.any(String), day: DAY, at: '', wrote: 0, who: '가'.repeat(MAX.who), counts: { 50000: 2 }, check: 0, start: 0, cash: null, moves: [{ what: '', money: 500, put: false }], sales: [{ way: '카드', money: 0 }], left: 0, notes: false, memo: '' });
    expect(clean({ ways: [' 카드 ', '카드', ...Array.from({ length: 20 }, (_, i) => `방법${i}`)] }).ways).toHaveLength(MANY.ways);
  });
});
