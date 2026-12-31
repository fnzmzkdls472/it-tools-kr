// @vitest-environment node
// 급여 계산기의 셈: 달력에서 센 시간, 주휴수당이 붙는 주와 그 까닭, 얹어 주는 돈, 떼는 돈. 여기 적은 금액은 손으로 셈한 것이다
// 지어낸 사람 수천 달을 따로 만든 계산과 맞춰 보는 일은 여기서 하지 않는다. 규칙을 고쳤으면 그것부터 다시 한다
import { describe, expect, it } from 'vitest';
import { YEAR_RATES } from '../../src/tools/korean-salary-calculator/korean-salary-calculator.service';
import { average, count, earn, earnMonthly, fullHours, hourly, leastWage, readTime, restOf, short, timeText } from './month.js';
import { LAST, RATES, WAGE, cuts as guide, monthPay } from './pay.mjs';
import { HEALTH, PENSION, YEARS } from './numbers.js';
import { cuts, incomeTax } from './rates.js';
import { letterOf, linesOf, lowWage, slipOf, whyRest } from './words.js';

const hours = (...list) => list.map(x => x * 60);
const TTS = hours(0, 5, 0, 5, 0, 5, 0); // 화 목 토 다섯 시간
const FULL = hours(8, 8, 8, 8, 8, 0, 0);
const work = n => ({ kind: 'work', minutes: n * 60 });
const [gone, off, paid] = ['gone', 'off', 'paid'].map(kind => ({ kind }));
const week = (sums, sunday) => sums.weeks.find(x => x.sunday === sunday);
const pays = (sums, how) => Object.fromEntries(earn(sums, { wage: WAGE, ...how }).map(x => [x.key, x.won]));

describe('요율', () => {
  it('안내 글, 연봉 계산기와 같은 요율과 시급을 쓴다', () => {
    const percent = ([times, by]) => Math.round(times / by * 1e6) / 1e4;
    const now = YEARS[2027];
    expect([now.wage, YEARS[2026].wage]).toEqual([WAGE, LAST]);
    expect(Object.fromEntries(Object.keys(RATES).map(key => [key, percent(now[key])]))).toEqual(RATES);
    for (const year of [2026, 2027]) {
      const { pension, health, longTermCare, employment } = YEAR_RATES[year];
      expect(['pension', 'health', 'care', 'job'].map(key => percent(YEARS[year][key])), year).toEqual([pension, health, longTermCare, employment].map(x => Math.round(x * 1e6) / 1e4));
    }
    expect([leastWage('2026-12'), leastWage('2027-01')]).toEqual([10320, 10700]);
  });

  it('소득세는 간이세액표에 적힌 값이다', () => { // 표의 줄에서 가족 1, 2, 3, 4명 칸을 옮긴 것
    const table = {
      770000: [0, 0, 0, 0],
      1060000: [1040, 0, 0, 0],
      1500000: [8920, 4420, 0, 0],
      2000000: [19520, 14750, 6600, 3220],
      2236300: [26910, 19910, 11160, 7790],
      3000000: [74350, 56850, 31940, 26690],
      5000000: [335470, 306710, 237850, 219100],
      9990000: [1503990, 1428170, 1198650, 1168650],
      10000000: [1507400, 1431570, 1200840, 1170840],
    };
    Object.entries(table).forEach(([pay, taxes]) => expect([1, 2, 3, 4].map(n => incomeTax(Number(pay), n)), pay).toEqual(taxes));
    // 8세부터 20세까지의 자녀가 있으면 한 명 20,830원, 두 명 45,830원, 셋부터 33,330원씩을 뺀다. 1,000원이 안 되면 떼지 않는다
    expect([0, 1, 2, 3].map(kids => incomeTax(5000000, 4, kids))).toEqual([219100, 198270, 173270, 139940]);
    expect(incomeTax(2236300, 2, 1)).toBe(0);
    expect([0, 1059999].map(n => incomeTax(n))).toEqual([0, 0]);
    // 1,000만 원을 넘으면 넘는 돈의 98%에 35%(천만 원을 넘는 구간)를 곱해 25,000원과 함께 더한다
    expect(incomeTax(12000000)).toBe(1507400 + 25000 + 2000000 * 0.343);
    expect(incomeTax(21046348)).toBe(5528450); // 5,528,459.9952원이다. 먼저 소수 둘째 자리로 맞추면 10원이 더 나온다
  });

  it('국민연금은 천 원 아래를 버린 급여로, 하한과 상한 안에서 셈한다', () => {
    const pension = told => cuts({ year: 2027, month: '2027-01', told, paid: told }).pension;
    expect([836893, 100000, 9000000].map(pension)).toEqual([41800, 20500, 329500]);
    expect(PENSION.at(-1).from).toBe('2026-07'); // 2027년 7월에 새 하한과 상한이 나온다
  });

  it('국민연금의 하한과 상한은 7월에 바뀌고, 6월까지의 급여는 그대로다', () => {
    const pension = (month, told) => cuts({ year: 2026, month, told, paid: told }).pension;
    expect(['2026-06', '2026-07', '2026-12'].map(month => pension(month, 9000000))).toEqual([302570, 313020, 313020]); // 637만 원과 659만 원의 4.75%
    expect(['2026-06', '2026-07'].map(month => pension(month, 100000))).toEqual([19000, 19470]); // 40만 원과 41만 원
    expect(cuts({ year: 2026, told: 9000000, paid: 9000000 }).pension).toBe(313020); // 달을 적지 않으면 그해 12월의 것
  });

  it('건강보험료는 하한과 상한 안에서 셈하고, 장기요양은 그 금액에 곱한다', () => {
    const at = (told, year = 2027) => {
      const { health, care } = cuts({ year, told, paid: told });
      return [health, care];
    };
    expect([at(100000), at(280000), at(281000)]).toEqual([[10080, 1400], [10080, 1400], [10100, 1400]]); // 281,000원 × 3.595% = 10,101원
    expect([at(200000000), at(200000000, 2026)]).toEqual([[4715790, 655490], [4591740, 603350]]);
    expect(HEALTH[2027].most * 2).toBe(9431580); // 고시에 적힌 한 달 보험료는 둘이 나눠 낸다
  });

  it('들지 않은 보험, 프리랜서, 떼지 않는 사람', () => {
    const at = (kind, more) => cuts({ year: 2027, kind, told: 836893, paid: 856000, ...more });
    expect(at('all')).toEqual({ pension: 41800, health: 30080, care: 4180, job: 8560, tax: 0, local: 0, sum: 84620, boss: 41800 + 30080 + 4180 + 10700 });
    expect(at('all', { off: ['pension'] }).sum).toBe(42820);
    expect(at('all', { off: ['health'] })).toMatchObject({ health: 0, care: 0, sum: 50360 }); // 장기요양은 건강보험에 붙는다
    expect(at('job')).toMatchObject({ sum: 8560, boss: 10700 });
    expect(at('free')).toMatchObject({ tax: 17120, local: 1710, sum: 18830, boss: 0 });
    expect(at('free', { percent: 3 })).toMatchObject({ tax: 25680, local: 2560 });
    expect(at('none')).toMatchObject({ sum: 0, boss: 0 });
    expect(cuts({ year: 2026, told: 1000000, paid: 1000000 })).toMatchObject({ pension: 47500, health: 35950, care: 4720, job: 9000, boss: 47500 + 35950 + 4720 + 11500 });
  });

  it('만 60세가 넘으면 국민연금이 없고, 65세가 넘어서 새로 온 분은 고용보험도 사장님의 고용안정 몫만 있다', () => {
    const at = (age, more) => cuts({ year: 2027, age, told: 836893, paid: 856000, ...more });
    expect(at(60)).toEqual({ pension: 0, health: 30080, care: 4180, job: 8560, tax: 0, local: 0, sum: 42820, boss: 30080 + 4180 + 10700 });
    expect(at(65)).toEqual({ pension: 0, health: 30080, care: 4180, job: 0, tax: 0, local: 0, sum: 34260, boss: 30080 + 4180 + 2140 }); // 856,000원의 0.25%
    expect([at(60, { kind: 'job' }), at(65, { kind: 'job' })]).toMatchObject([{ sum: 8560, boss: 10700 }, { sum: 0, boss: 2140 }]);
    expect(at(65, { off: ['job'] }).boss).toBe(34260);
    expect(cuts({ year: 2026, age: 65, told: 1000000, paid: 1000000 })).toMatchObject({ pension: 0, job: 0, boss: 35950 + 4720 + 2500 });
    ['free', 'none'].forEach(kind => expect(at(65, { kind })).toEqual(at(0, { kind })));
    Object.values(YEARS).forEach(({ job: [a, b], boss: [c, d], steady: [e, f] }) => expect(c / d - e / f).toBeCloseTo(a / b, 10)); // 나머지는 직원과 같은 금액이다
  });
});

describe('한 달 평균', () => {
  it('안내 글의 표와 같다', () => {
    for (const n of [10, 14, 15, 20, 25, 30, 35, 40]) {
      expect(average({ hours: hours(...Array(5).fill(n / 5), 0, 0) }, { wage: WAGE }), n).toBe(monthPay(n));
    }
    const rows = { 15: [84420, 86520], 20: [114570, 115370], 25: [148000, 144230], 30: [182580, 173100], 35: [217100, 201950], 40: [255320, 231310] };
    Object.entries(rows).forEach(([n, [sum, boss]]) => {
      const pay = monthPay(Number(n));
      expect(cuts({ year: 2027, told: pay, paid: pay }), n).toMatchObject({ sum, boss });
      expect(guide(pay, pay, incomeTax(pay)), n).toMatchObject({ sum, boss });
    });
  });

  it('시급에 주휴수당이 들어 있으면 일한 시간만 셈한다', () => {
    expect(average({ hours: TTS }, { wage: 12840, packed: true })).toBe(Math.ceil(15 * 12840 * 365 / 84));
  });
});

describe('달력에서 센 한 달', () => {
  it('화, 목, 토에 다섯 시간씩 나온 1월', () => {
    const sums = count('2027-01', { hours: TTS });
    expect(sums).toMatchObject({ days: 13, work: 65 * 60, rest: 15 * 60, gone: 0, over: 0, red1: 0 });
    expect(sums.weeks.map(x => [x.monday, x.sunday, x.rest, x.why])).toEqual([
      ['2026-12-28', '2027-01-03', 180, ''],
      ['2027-01-04', '2027-01-10', 180, ''],
      ['2027-01-11', '2027-01-17', 180, ''],
      ['2027-01-18', '2027-01-24', 180, ''],
      ['2027-01-25', '2027-01-31', 180, ''],
    ]);
    expect(earn(sums, { wage: WAGE })).toEqual([
      { key: 'base', name: '기본급', won: 695500, way: '65시간 × 10,700원' },
      { key: 'rest', name: '주휴수당', won: 160500, way: '5주 × 3시간 × 10,700원' },
    ]);
  });

  it('달을 걸치는 주의 주휴수당은 일요일이 든 달에 한 번만 넣는다', () => {
    const [jan, feb, mar] = ['2027-01', '2027-02', '2027-03'].map(month => count(month, { hours: TTS }));
    expect([jan.rests.length, feb.rests.length, mar.rests.length]).toEqual([5, 4, 4]); // 3월 29일에 시작하는 주의 일요일은 4월 4일이다
    expect(week(mar, '2027-04-04')).toMatchObject({ mine: false, rest: 180 });
    const all = Array.from({ length: 12 }, (_, i) => count(`2027-${String(i + 1).padStart(2, '0')}`, { hours: TTS }).rests.length);
    expect(all.reduce((a, b) => a + b)).toBe(52); // 2027년의 일요일은 52번이다
  });

  it('주휴수당이 붙지 않는 주와 그 까닭', () => {
    const at = (marks, who = {}, gives = {}) => week(count('2027-01', { hours: TTS, ...who }, marks, gives), '2027-01-17');
    const three = ['2027-01-12', '2027-01-14', '2027-01-16'];
    expect(at({ [three[0]]: gone })).toMatchObject({ rest: 0, why: 'gone' });
    expect(at({ [three[0]]: work(1) })).toMatchObject({ rest: 180, why: '' }); // 늦게 오거나 일찍 간 것은 결근이 아니다
    expect(at({ [three[0]]: paid })).toMatchObject({ rest: 180, why: '' }); // 연차를 쓰고 나머지 날에 나왔다
    expect(at({ [three[0]]: off })).toMatchObject({ rest: 180, why: '' }); // 가게가 쉰 날이 있고 나머지 날에 나왔다
    expect(at(Object.fromEntries(three.map(x => [x, off])))).toMatchObject({ rest: 0, why: 'off' });
    expect(at(Object.fromEntries(three.map(x => [x, paid])))).toMatchObject({ rest: 0, why: 'off' });
    expect(at({}, { last: '2027-01-16' })).toMatchObject({ rest: 0, why: 'end' }); // 토요일까지 다녔다
    expect(at({}, { last: '2027-01-17' })).toMatchObject({ rest: 180, why: '' }); // 일요일까지 다녔다
    expect(at({}, { last: '2027-01-10' })).toMatchObject({ rest: 0, why: 'away' });
    expect(at({}, { first: '2027-01-14' })).toMatchObject({ rest: 0, why: 'first' }); // 주 중간에 처음 나왔다
    expect(at({}, { first: '2027-01-12' })).toMatchObject({ rest: 180, why: '' }); // 정한 첫날부터 나왔다
    expect(at({}, { first: '2027-01-18' })).toMatchObject({ rest: 0, why: 'away' });
    expect(at({}, { hours: hours(0, 4, 0, 4, 0, 4, 0) })).toMatchObject({ rest: 0, why: 'short' }); // 12시간 약속
    expect(at({ '2027-01-11': work(4) }, { hours: hours(0, 4, 0, 4, 0, 4, 0) })).toMatchObject({ rest: 0, why: 'short' }); // 그 주만 16시간
  });

  it('직접 고른 주는 규칙과 다르게 주거나 주지 않는다. 다니지 않은 주는 줄 수 없다', () => {
    const marks = { '2027-01-12': gone };
    expect(week(count('2027-01', { hours: TTS }, marks, { '2027-01-17': true }), '2027-01-17')).toMatchObject({ rest: 180, set: true });
    expect(week(count('2027-01', { hours: TTS }, {}, { '2027-01-17': false }), '2027-01-17')).toMatchObject({ rest: 0, set: false });
    expect(week(count('2027-01', { hours: TTS, first: '2027-01-18' }, {}, { '2027-01-17': true }), '2027-01-17')).toMatchObject({ rest: 0 });
  });

  it('요일을 정하지 않았으면 그 주에 일한 시간으로 센다', () => {
    const none = hours(0, 0, 0, 0, 0, 0, 0);
    const sums = count('2027-01', { hours: none }, { '2027-01-05': work(6), '2027-01-08': work(6), '2027-01-09': work(4), '2027-01-12': work(8) });
    expect(sums).toMatchObject({ days: 4, work: 24 * 60, rest: 192 }); // 16시간 ÷ 5 = 3시간 12분
    expect(sums.weeks.map(x => x.why)).toEqual(['none', '', 'short', 'none', 'none']);
    expect(average({ hours: none }, { wage: WAGE })).toBe(0);
  });

  it('하루치는 한 주 시간을 5로, 엿새 나오면 6으로 나눈다. 8시간을 넘지 않는다', () => {
    expect([[900, 2], [900, 5], [2160, 6], [2400, 5], [2400, 6], [2880, 6], [3120, 5]].map(x => restOf(...x))).toEqual([180, 180, 360, 480, 400, 480, 480]);
    expect(restOf(2160, 6, 5)).toBe(432);
    expect(restOf(901, 5)).toBe(181); // 1분 미만은 올린다
  });

  it('노동절은 5명이 안 되는 가게도 유급이다', () => {
    const may = five => count('2027-05', { hours: TTS, five });
    expect(may(false)).toMatchObject({ paid: 300, days: 12 }); // 5월 1일은 토요일이다
    expect(week(count('2027-05', { hours: TTS }, { '2027-05-01': work(5) }), '2027-05-02')).toMatchObject({ rest: 180 });
    expect(count('2027-05', { hours: TTS }, { '2027-05-01': work(5) })).toMatchObject({ paid: 300, days: 13, red1: 0 });
    expect(may(true).paid).toBe(600); // 5명 이상이면 어린이날과 부처님오신날 가운데 정한 요일에 든 날도 유급이다
  });
});

describe('5명 이상인 가게', () => {
  it('쉰 공휴일은 유급이고, 나와서 일하면 절반을 더 얹는다', () => {
    const sums = count('2027-02', { hours: FULL, five: true });
    expect(sums).toMatchObject({ days: 18, paid: 960 }); // 2월 8일과 9일(설날 다음 날과 대체공휴일)
    const came = count('2027-02', { hours: FULL, five: true }, { '2027-02-08': work(10) });
    expect(came).toMatchObject({ days: 19, paid: 960, red1: 480, red2: 120 });
    expect(pays(came, { five: true })).toEqual({ base: 18 * 8 * WAGE, rest: 4 * 8 * WAGE, paid: 16 * WAGE, red: 8 * WAGE * 1.5 + 2 * WAGE * 2 });
    expect(earn(came, { wage: WAGE, five: true }).pop().way).toBe('8시간 × 10,700원 × 1.5 + 2시간 × 10,700원 × 2');
  });

  it('정한 시간을 넘긴 것부터 연장이다. 5명이 안 되면 얹지 않는다', () => {
    const marks = { '2027-01-12': work(7), '2027-01-13': work(3) };
    const big = count('2027-01', { hours: TTS, five: true }, marks);
    expect(big).toMatchObject({ work: 70 * 60, over: 5 * 60, rest: 15 * 60 }); // 1월 1일은 금요일이라 나오는 날이 아니다
    expect(pays(big, { five: true })).toEqual({ base: 65 * WAGE, rest: 15 * WAGE, over: 5 * WAGE * 1.5 });
    const small = count('2027-01', { hours: TTS }, marks);
    expect(small).toMatchObject({ work: 70 * 60, over: 0 });
    expect(pays(small)).toEqual({ base: 70 * WAGE, rest: 15 * WAGE });
  });

  it('하루 8시간을 넘게 정한 분의 한 주 기준은 하루 8시간까지만 더한 것이다', () => {
    const over = (list, marks) => count('2027-01', { hours: list, five: true }, marks).over / 60;
    const weekend = hours(0, 0, 0, 0, 0, 10, 10);
    expect(over(weekend, {})).toBe(20); // 주말 열흘에 두 시간씩
    expect(over(weekend, { '2027-01-06': work(4) })).toBe(24); // 수요일의 네 시간은 그 주에 정한 16시간을 넘는다
    expect(over(weekend, { '2027-01-09': off, '2027-01-06': work(8) })).toBe(18); // 토요일 대신 수요일에 나와서 여덟 시간
    expect(over(hours(10, 10, 10, 10, 0, 0, 0), { '2027-01-08': work(8) })).toBe(32); // 한 주 40시간을 정한 분은 40시간이 기준이다. 열여섯 날에 두 시간씩
  });

  it('밤에 일한 시간은 절반을 더 얹고, 시급에 주휴수당이 들어 있으면 따로 더하지 않는다', () => {
    const sums = count('2027-01', { hours: TTS, five: true });
    expect(pays(sums, { five: true, night: 90 })).toMatchObject({ night: 8025 });
    expect(pays(sums, { night: 90 }).night).toBeUndefined();
    expect(pays(sums, { packed: true }).rest).toBeUndefined();
  });
});

describe('월급인 분', () => {
  const at = (month, who, marks) => count(month, { salary: true, ...who }, marks);
  const more = ({ over, more }) => [over / 60, more / 60];

  it('월급에 들어 있는 한 달 시간', () => {
    const rows = [
      [FULL, 209, 209], // (40 + 8) × 365 ÷ 84 = 208.6
      [TTS, 78, 78], // (15 + 3) × 365 ÷ 84 = 78.2
      [hours(0, 4, 0, 4, 0, 4, 0), 52, 52], // 15시간이 안 되면 주휴 시간이 없다
      [hours(9, 9, 9, 9, 9, 0, 0), 230, 241], // 5명 이상이면 넘은 다섯 시간을 1.5배로 센다
      [hours(8, 8, 8, 8, 8, 8, 0), 243, 261],
      [hours(10, 0, 10, 0, 10, 0, 0), 156, 169], // 한 주 40시간이 안 되어도 하루 8시간을 넘은 것은 1.5배다
      [hours(0, 0, 0, 0, 0, 0, 0), 209, 209], // 요일을 정하지 않았다
    ];
    rows.forEach(([list, small, big]) => expect([fullHours({ hours: list }), fullHours({ hours: list, five: true })], String(list)).toEqual([small, big]));
  });

  it('정한 대로 나온 달에는 더 셀 것이 없다', () => {
    for (const five of [false, true]) {
      for (let m = 1; m <= 12; m++) {
        [FULL, TTS, hours(9, 9, 9, 9, 9, 0, 0), hours(8, 8, 8, 8, 8, 8, 0)].forEach((list) => {
          const sums = at(`2027-${String(m).padStart(2, '0')}`, { hours: list, five });
          expect([...more(sums), sums.red1, sums.red2], `${m}월 ${list} ${five}`).toEqual([0, 0, 0, 0]);
        });
      }
    }
  });

  it('더 일한 시간은 5명 이상이면 연장, 5명이 안 되면 얹지 않는 추가 근무다', () => {
    const marks = { '2027-01-12': work(10), '2027-01-23': work(3) }; // 화요일에 두 시간 더, 토요일에 세 시간
    expect(more(at('2027-01', { hours: FULL, five: true }, marks))).toEqual([5, 0]); // 하루 8시간과 한 주 40시간을 넘었다
    expect(more(at('2027-01', { hours: FULL }, marks))).toEqual([0, 5]);
    expect(more(at('2027-01', { hours: TTS, five: true }, { '2027-01-12': work(7), '2027-01-13': work(3) }))).toEqual([5, 0]); // 짧게 정했으면 정한 시간부터다
  });

  it('같은 주에 빠진 시간만큼은 바꾸어 나온 것으로 본다', () => {
    const three = five => more(at('2027-01', { hours: TTS, five }, { '2027-01-12': off, '2027-01-13': work(6) })); // 화요일 다섯 시간 대신 수요일 여섯 시간
    expect([three(false), three(true)]).toEqual([[0, 1], [1, 0]]); // 그 주에 정한 열다섯 시간을 한 시간 넘었다. 5명 이상이면 연장이다
    expect(more(at('2027-01', { hours: TTS }, { '2027-01-12': gone, '2027-01-19': work(8) }))).toEqual([0, 3]); // 지난주에 빠진 것은 이번 주와 바꾸지 않는다
    expect(more(at('2027-01', { hours: TTS }, { '2027-01-12': paid, '2027-01-13': work(5) }))).toEqual([0, 5]); // 연차는 빠진 것이 아니다
    expect(more(at('2027-02', { hours: FULL, five: true }, { '2027-02-13': work(5) }))).toEqual([0, 5]); // 설날로 이틀 쉰 주의 토요일. 40시간은 안 넘었어도 월급 밖의 일이다
    expect(more(at('2027-01', { hours: FULL, five: true }, { '2027-01-12': off, '2027-01-13': work(12) }))).toEqual([4, 0]); // 하루 8시간을 넘은 것은 바꾸어 나왔어도 연장이다
  });

  it('달을 걸친 주에 더 일한 것은 일한 달에 넣는다. 뒷달에 적은 것이 앞달을 바꾸지 않는다', () => {
    const both = (marks, who) => ['2026-12', '2027-01'].map(month => more(at(month, who, marks)));
    const extra = { '2026-12-28': work(5) }; // 화, 목, 토에 나오는 분이 12월 28일 월요일에도 나왔다
    expect(both(extra, { hours: TTS })).toEqual([[0, 5], [0, 0]]);
    expect(both(extra, { hours: TTS, five: true })).toEqual([[5, 0], [0, 0]]); // 토요일이 1월 2일이어도 12월에 연장으로 센다
    expect(both({ ...extra, '2027-01-02': off }, { hours: TTS })).toEqual([[0, 5], [0, 0]]); // 1월에 빠진 것을 12월 급여에서 빼지 않는다
    expect(both({ ...extra, '2027-01-02': work(7) }, { hours: TTS, five: true })).toEqual([[5, 0], [2, 0]]);
    expect(both({ '2026-12-29': off, '2027-01-03': work(5) }, { hours: TTS })).toEqual([[0, 0], [0, 0]]); // 화요일에 쉬고 일요일에 나왔다
    expect(both({ '2026-12-29': off, '2027-01-03': work(6) }, { hours: TTS })).toEqual([[0, 0], [0, 1]]);
    expect(both({ '2027-01-03': work(5) }, { hours: TTS })).toEqual([[0, 0], [0, 5]]);
  });

  it('2027년의 마지막 주는 2028년 1월 1일까지 이어지고, 그날은 쉬는 날이다', () => {
    const sums = at('2027-12', { hours: TTS, five: true }, { '2027-12-29': work(5) }); // 화요일과 목요일에 나오고 수요일에 다섯 시간 더. 토요일은 새해 첫날이다
    expect(more(sums)).toEqual([0, 5]);
  });

  it('나오지 않는 날이던 공휴일에 일해도, 정한 날의 시간이 연장이 되지는 않는다', () => {
    const sums = at('2027-02', { hours: TTS, five: true }, { '2027-02-08': work(5) }); // 설 연휴 월요일
    expect([...more(sums), sums.red1]).toEqual([0, 0, 300]);
  });

  it('쉬는 날로 정한 휴일에 나와서 일하면 따로 센다', () => {
    const may = five => at('2027-05', { hours: TTS, five }, { '2027-05-01': work(5), '2027-05-02': work(10) }); // 토요일 노동절, 그리고 일요일
    expect([may(true).red1, may(true).red2, ...more(may(true))]).toEqual([780, 120, 0, 0]);
    expect([may(false).red1, may(false).red2, ...more(may(false))]).toEqual([300, 0, 0, 10]); // 5명이 안 되면 노동절만 휴일이다
  });

  it('더 일한 시간에는 월급과 식대를 한 달 시간으로 나눈 값을 곱한다', () => {
    expect(hourly({ wage: 2500000, meal: 200000, full: 209 })).toBe(12919); // 12,918.66원
    const sums = at('2027-05', { hours: FULL, five: true }, { '2027-05-01': work(3), '2027-05-05': work(9), '2027-05-10': work(10) });
    expect([...more(sums), sums.red1, sums.red2]).toEqual([2, 0, 660, 60]); // 5월 1일은 토요일이라 나오는 날이 아니었다
    const how = { wage: 2500000, meal: 200000, full: 209, five: true, night: 90, there: 31, end: 31 };
    expect(earnMonthly(sums, how)).toEqual([
      { key: 'base', name: '월급', won: 2500000, way: '' },
      { key: 'over', name: '연장수당', won: 38757, way: '2시간 × 12,919원 × 1.5' },
      { key: 'night', name: '야간수당', won: 9690, way: '1시간 30분 × 12,919원 × 0.5' }, // 9,689.25원
      { key: 'red', name: '휴일수당', won: 239002, way: '11시간 × 12,919원 × 1.5 + 1시간 × 12,919원 × 2' }, // 213,163.5 + 25,838
    ]);
    const small = at('2027-05', { hours: FULL }, { '2027-05-01': work(3), '2027-05-10': work(10) });
    expect(earnMonthly(small, { ...how, five: false, there: 14 }).map(x => [x.name, x.won, x.way])).toEqual([
      ['월급', 1129033, '2,500,000원 × 14일 ÷ 31일'], // 1,129,032.26원
      ['추가근무수당', 25838, '2시간 × 12,919원'],
      ['휴일수당', 38757, '3시간 × 12,919원'],
    ]);
  });
});

describe('시간을 적고 읽기', () => {
  it('사람이 적는 여러 모양을 읽는다', () => {
    const read = { '': 0, ' ': 0, '0': 0, '5': 300, '4.5': 270, '4,5': 270, '.5': 30, '4:30': 270, '4시간 30분': 270, '4시간30': 270, '8시간': 480, '50분': 50, '４．５': 270, '24': 1440, '4.': 240, '7:05': 425 };
    Object.entries(read).forEach(([text, n]) => expect(readTime(text), text).toBe(n));
    ['다섯', '5-2', '25', '4:70', '9시', '-3', '1.2.3', '5 시간 반'].forEach(text => expect(readTime(text), text).toBeNaN());
    expect([readTime('60', 744 * 60), readTime('745', 744 * 60)]).toEqual([3600, Number.NaN]);
  });

  it('좁은 칸과 글에 적는다. 다시 읽으면 그대로다', () => {
    expect([300, 270, 285, 260, 5].map(short)).toEqual(['5', '4.5', '4.75', '4:20', '0:05']);
    expect([0, 300, 270, 50, 3900].map(timeText)).toEqual(['0시간', '5시간', '4시간 30분', '50분', '65시간']);
    for (let n = 1; n <= 1440; n++) {
      expect(readTime(short(n))).toBe(n);
    }
  });
});

describe('셈을 글로 적기', () => {
  const base = { month: '2027-01', year: 2027, wage: WAGE, packed: false, who: { hours: TTS, split: 6 }, kind: 'all', rate: 2, late: false, family: 1, night: 0, meal: 0, plus: 0, minus: 0 };
  function one(more = {}, marks = {}, who = {}) {
    const all = { ...base, ...more, who: { ...base.who, ...who } };
    const sums = count(all.month, all.who, marks);
    const items = earn(sums, all);
    const gross = items.reduce((n, x) => n + x.won, 0) + all.meal + all.plus;
    const taxed = gross - Math.min(all.meal, 200000);
    const out = cuts({ year: all.year, kind: all.kind, told: 836893, paid: taxed, total: gross, family: all.family, percent: all.rate });
    return { ...all, sums, items, gross, taxed, told: 836893, out, net: gross - out.sum - all.minus };
  }

  it('급여가 나온 셈의 줄을 더하면 실수령액이다', () => {
    const lines = linesOf(one({ meal: 250000, plus: 30000, minus: 100000 }));
    const total = lines.filter(x => !x[3]).reduce((n, x) => n + x[2], 0);
    expect(lines[lines.length - 1]).toEqual(['1월 실수령액', '', total, true]);
    expect(lines.map(x => x[0])).toEqual(['일한 몫', '주휴수당', '식대', '그 밖에 더 줄 돈', '1월 급여', '국민연금', '건강보험', '장기요양보험', '고용보험', '소득세', '미리 준 돈', '1월 실수령액']);
    expect(lines[0][1]).toBe('13일, 65시간 × 10,700원');
    expect(lines[5][1]).toBe('신고한 급여 836,893원의 5%');
    expect(lines[8][1]).toBe('식대를 뺀 이달 급여의 1%');
    expect(linesOf(one({ kind: 'free' })).slice(-3).map(x => x.slice(0, 3))).toEqual([['소득세', '급여의 2%', -17120], ['지방소득세', '소득세의 10%', -1710], ['1월 실수령액', '', 837170]]);
    expect(linesOf(one({ kind: 'none' })).map(x => x[0])).toEqual(['일한 몫', '주휴수당', '1월 급여', '1월 실수령액']);
  });

  it('주휴수당이 붙거나 붙지 않는 까닭', () => {
    const say = (marks, who, sunday = '2027-01-17', more = {}) => {
      const x = one(more, marks, who);
      return whyRest(week(x.sums, sunday), x);
    };
    expect(say()).toBe('정한 날에 모두 나온 주라서 3시간치 32,100원을 더합니다(15시간 ÷ 5).');
    expect(say({ '2027-01-12': gone })).toBe('결근한 주에는 안 주어도 됩니다. 지각이나 조퇴는 결근이 아닙니다.');
    expect(say({}, { hours: FULL })).toBe('정한 날에 모두 나온 주라서 8시간치 85,600원을 더합니다(40시간 ÷ 5).');
    expect(say({}, { hours: hours(9, 9, 9, 9, 9, 0, 0) })).toContain('8시간치 85,600원을 더합니다(40시간을 넘어도 8시간까지).');
    expect(say({}, { hours: hours(6, 6, 6, 6, 6, 6, 0) })).toContain('6시간치 64,200원을 더합니다(36시간 ÷ 6).');
    expect(say({}, { hours: hours(6, 6, 6, 6, 6, 6, 0), split: 5 })).toContain('7시간 12분치 77,040원을 더합니다(36시간 ÷ 5).');
    expect(say({}, {}, '2027-04-04', { month: '2027-03' })).toBe('정한 날에 모두 나온 주라서 3시간치 32,100원을 더합니다(15시간 ÷ 5). 일요일이 4월에 들어서 4월 급여에 넣습니다.');
    expect(say({}, {}, '2027-01-17', { packed: true })).toBe('시급에 주휴수당이 들어 있어서 따로 더하지 않습니다.');
  });

  it('최저임금보다 적을 때만 말한다', () => {
    const say = (wage, more = {}) => lowWage(one({ wage, ...more }));
    expect(say(10700)).toBe('');
    expect(say(10699)).toBe('2027년 최저시급은 10,700원입니다. 1년 이상 계약한 분의 수습 석 달만 9,630원까지 됩니다(단순노무는 안 됩니다).');
    expect(say(10320, { year: 2026, month: '2026-12' })).toBe('');
    expect([say(12840, { packed: true }), say(12839, { packed: true })]).toEqual(['', '주휴수당을 넣은 시급이면 2027년에는 12,840원 이상이어야 합니다.']);
    expect(lowWage(one({ wage: 10700, packed: true }, {}, { hours: hours(0, 4, 0, 4, 0, 4, 0) }))).toBe(''); // 15시간이 안 되면 넣을 주휴수당이 없다
  });

  it('명세서와 보낼 글이 셈과 같다', () => {
    const x = one({ five: true, night: 120, minus: 50000 }, { '2027-01-12': work(7) }, { five: true });
    const slip = slipOf(x, { name: '정바다', shop: '별빛국밥', payday: '2027-02-10' });
    expect(slip.earn.reduce((n, [, won]) => n + won, 0)).toBe(slip.gross);
    expect(slip.cut.reduce((n, [, won]) => n + won, 0)).toBe(slip.cuts);
    expect(slip.gross - slip.cuts).toBe(slip.net);
    expect(slip.work).toEqual(['근무일수 13일', '일한 시간 67시간', '연장 2시간', '야간 2시간']);
    expect(slip.ways.map(([name, , won]) => [name, won])).toEqual(slip.earn);
    expect(letterOf(slip)).toBe(`2027년 1월 급여명세서
정바다 님 · 별빛국밥
급여 주는 날: 2027년 2월 10일

기본급 695,500원 (65시간 × 10,700원)
주휴수당 160,500원 (5주 × 3시간 × 10,700원)
연장수당 32,100원 (2시간 × 10,700원 × 1.5)
야간수당 10,700원 (2시간 × 10,700원 × 0.5)
지급액 계 898,800원

국민연금 41,800원
건강보험 30,080원
장기요양보험 4,180원
고용보험 8,980원
미리 준 돈 50,000원
공제액 계 135,040원

실지급액 763,760원
근무일수 13일, 일한 시간 67시간, 연장 2시간, 야간 2시간`);
    const packed = slipOf(one({ wage: 12840, packed: true }), { name: '정바다', shop: '', payday: '' });
    expect(packed.note).toBe('시급에 주휴수당이 들어 있습니다.');
    expect(letterOf(packed).split('\n').slice(0, 4)).toEqual(['2027년 1월 급여명세서', '정바다 님', '', '기본급 834,600원 (65시간 × 12,840원)']);
  });
});
