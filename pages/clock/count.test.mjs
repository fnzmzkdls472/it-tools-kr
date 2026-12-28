// 손으로 센 예와, 1분씩 하나하나 세는 느린 방법으로 견준다
import { describe, expect, it } from 'vitest';
import { moveDay, weekday } from '../phone/core/day.js';
import { RULES, countDay, countPerson, isOff, stateOf, weekOf } from './count.js';

const at = text => (text === '' ? null : Number(text.split(':')[0]) * 60 + Number(text.split(':')[1]));
// '09:00-18:00 12:30-13:00' 처럼 적는다. 24시를 넘으면 26:10
const day = (date, times = '', more = {}) => ({ date, shifts: times.split(' ').filter(Boolean).map(x => ({ in: at(x.split('-')[0]), out: at(x.split('-')[1]) })), one: false, break: null, rest: [], away: [], gone: 0, only: null, told: null, word: '', off: false, marks: [], more: [], raw: '', ...more });
const rules = more => ({ ...RULES, ...more });
function one(times, more, how) {
  const { worked, night, over8, rest, look } = countDay(day('2026-12-02', times, more), rules(how));
  return look || [worked, night, over8, rest];
}

describe('하루', () => {
  it('찍힌 대로 1분씩 세고, 자정을 넘긴 시간은 출근한 날의 것이다', () => {
    expect(one('08:57-18:04')).toEqual([547, 0, 67, 0]);
    expect(one('16:00-26:10')).toEqual([610, 250, 130, 0]);
    expect(one('22:00-30:00')).toEqual([480, 480, 0, 0]);
    expect(one('04:30-09:00')).toEqual([270, 90, 0, 0]);
    expect(one('00:00-48:00')).toEqual([2880, 960, 2400, 0]);
  });

  it('쉰 시간은 파일에 적힌 것이 규칙보다 먼저이고, 0도 적은 것이다', () => {
    const how = { rest: 'each', each: 60 };
    expect(one('09:00-18:00', {}, how)).toEqual([480, 0, 0, 60]);
    expect(one('09:00-18:00', { break: 30 }, how)).toEqual([510, 0, 30, 30]);
    expect(one('09:00-18:00', { break: 0 }, how)).toEqual([540, 0, 60, 0]);
    expect(one('09:00-18:00', { break: 30 }, { ...how, file: false })).toEqual([480, 0, 0, 60]);
    expect(one('09:00-18:00', { break: 30, mine: true }, { ...how, file: false })).toEqual([510, 0, 30, 30]); // 사람이 고친 것은 늘 먼저다
    expect(one('09:00-18:00', { rest: [[720, 750]], break: 60 })).toEqual([480, 0, 0, 60]); // 쉰 시각과 쉰 분이 함께 적혔으면 모자란 만큼만 더 뺀다
  });

  it('머문 시간에 따라 뺄 때는 근무마다 따로 본다', () => {
    const how = { rest: 'stay' };
    expect(one('09:00-13:29', {}, how)).toEqual([269, 0, 0, 0]);
    expect(one('09:00-13:30', {}, how)).toEqual([240, 0, 0, 30]);
    expect(one('09:00-17:59', {}, how)).toEqual([509, 0, 29, 30]);
    expect(one('09:00-18:00', {}, how)).toEqual([480, 0, 0, 60]);
    expect(one('10:00-15:00 17:00-22:00', {}, how)).toEqual([540, 0, 60, 60]);
  });

  it('정해진 시각에 뺄 때는 그때 있었던 만큼만 뺀다', () => {
    const how = { rest: 'clock', at: [[720, 780], [1410, 30]] };
    expect(one('09:00-18:00', {}, how)).toEqual([480, 0, 0, 60]);
    expect(one('12:30-18:00', {}, how)).toEqual([300, 0, 0, 30]);
    expect(one('20:00-29:00', {}, how)).toEqual([480, 360, 0, 60]); // 밤 11시 반부터 12시 반까지
  });

  it('쉰 시각을 모르면 밤이 아닌 시간에서 먼저 빼고, 밤에 쉰 것을 알면 밤에서 뺀다', () => {
    expect(one('18:00-27:00', { break: 60 })).toEqual([480, 300, 0, 60]);
    expect(countDay(day('2026-12-02', '18:00-27:00', { break: 60 }), RULES).guess).toBe(true);
    expect(one('18:00-27:00', { break: 60, night: 40 })).toEqual([480, 260, 0, 60]);
    expect(countDay(day('2026-12-02', '18:00-27:00', { break: 60, night: 40 }), RULES).guess).toBe(false);
    expect(one('18:00-27:00', { break: 60 }, { dark: true })).toEqual([480, 240, 0, 60]);
    expect(one('22:00-30:00', { break: 60 })).toEqual([420, 420, 0, 60]); // 모두 밤이면 밤에서 뺄 수밖에 없다
    expect(one('21:30-30:00', { break: 60 })).toEqual([450, 450, 0, 60]);
  });

  it('외출은 겹치지 않게 빼고, 외출한 시간만 적혀 있으면 그만큼 뺀다', () => {
    expect(one('09:00-18:00', { away: [[600, 660], [630, 690]] })).toEqual([450, 0, 0, 0]);
    expect(one('09:00-18:00', { gone: 90 })).toEqual([450, 0, 0, 0]);
    expect(countDay(day('2026-12-02', '09:00-18:00', { away: [[600, 660]], gone: 30 }), RULES).away).toBe(90);
  });

  it('정한 시각 밖은 세지 않고 얼마인지 따로 알린다', () => {
    const { worked, early, late } = countDay(day('2026-12-02', '08:40-18:25'), rules({ from: 540, until: 1080 }));
    expect([worked, early, late]).toEqual([540, 20, 25]);
    expect(one('20:50-30:10', {}, { from: 1260, until: 360 })).toEqual([540, 480, 60, 0]); // 밤 9시부터 아침 6시까지
  });

  it('시각이 모자라거나 이상하면 세지 않고 까닭을 준다', () => {
    const state = x => countDay(x, RULES).look;
    expect(state(day('2026-12-02', '09:00-'))).toBe('noout');
    expect(state(day('2026-12-02', '-18:00'))).toBe('noin');
    expect(state(day('2026-12-02', '09:00-', { one: true }))).toBe('one');
    expect(state(day('2026-12-02', '09:00-09:00'))).toBe('same');
    expect(state(day('2026-12-02', '09:00-10:00', { break: 60 }))).toBe('rest');
    expect(state(day('2026-12-02', '09:00-10:00', { gone: 60 }))).toBe('rest');
    expect(state(day('2026-12-02', '09:00-12:00 13:00-'))).toBe('noout'); // 반만 세지 않는다
    expect(countDay(day('2026-12-02', '09:00-12:00 13:00-'), RULES).worked).toBe(0);
    expect(['', '09:00-18:00'].map(x => stateOf(day('2026-12-02', x)))).toEqual(['none', 'ok']);
    expect([stateOf(day('2026-12-02', '', { off: true })), stateOf(day('2026-12-02', '09:00-18:00', { skip: true })), stateOf(day('2026-12-02', '', { only: 480 }))]).toEqual(['off', 'skip', 'only']);
  });

  it('시간만 적힌 날은 그 시간으로 세고, 밤은 알 수 없다', () => {
    const { worked, over8, night, rest } = countDay(day('2026-12-02', '', { only: 540 }), rules({ rest: 'each' }));
    expect([worked, over8, night, rest]).toEqual([540, 60, 0, 0]);
  });
});

describe('휴일', () => {
  it('요일, 공휴일, 하루씩 고른 날. 하루씩 고른 것이 먼저다', () => {
    const how = rules({ off: [0], red: true, dates: { '2026-12-27': false, '2026-12-24': true } });
    expect(['2026-12-20', '2026-12-25', '2026-12-27', '2026-12-24', '2026-12-26'].map(x => isOff(x, how))).toEqual([true, true, false, true, false]);
  });

  it('휴일은 8시간까지와 넘은 것으로 나누고 연장에 넣지 않는다. 그 사람의 그날만 바꿀 수 있다', () => {
    const list = [day('2026-12-24', '09:00-20:00'), day('2026-12-25', '09:00-20:00'), day('2026-12-26', '09:00-20:00', { holiday: true }), day('2026-12-27', '09:00-12:00', { holiday: false })];
    const { days, sum } = countPerson(list, rules({ red: true, off: [0] }));
    expect(days.map(x => [x.off, x.over8, x.off8, x.offMore])).toEqual([[false, 180, 0, 0], [true, 0, 480, 180], [true, 0, 480, 180], [false, 0, 0, 0]]);
    expect([sum.worked, sum.over, sum.off8, sum.offMore]).toEqual([2160, 180, 960, 360]);
  });

  it('자정에 휴일이 바뀌면 고른 대로 시작한 날로 보거나 0시에서 나눈다', () => {
    const list = [day('2026-12-24', '20:00-28:00')];
    const [whole, split] = [false, true].map(zero => countDay(list[0], rules({ red: true, zero })));
    expect([whole.crosses, whole.off8, split.off8, split.worked]).toEqual([true, 0, 240, 480]);
    expect(countDay(day('2026-12-23', '20:00-28:00'), rules({ red: true })).crosses).toBe(false);
  });
});

describe('한 주', () => {
  const week = hours => hours.map((n, i) => day(moveDay('2026-12-07', i), `09:00-${9 + n}:00`));

  it('하루에 8시간까지만 쌓아 40시간을 넘은 것만 더한다. 같은 시간을 두 번 세지 않는다', () => {
    expect(countPerson(week([10, 10, 10, 10, 10]), RULES).sum).toMatchObject({ over8: 600, over40: 0, over: 600 });
    expect(countPerson(week([8, 8, 8, 8, 8, 8]), RULES).sum).toMatchObject({ over8: 0, over40: 480, over: 480 });
    const { sum, weeks } = countPerson(week([10, 10, 10, 6, 6, 6]), RULES);
    expect(sum).toMatchObject({ worked: 2880, over8: 360, over40: 120, over: 480 });
    expect(weeks).toEqual([{ from: '2026-12-07', until: '2026-12-13', worked: 2880, over: 120, came: 6, look: 0, all: 480 }]); // 한 주 40시간을 넘은 시간은 하루 기준과 상관없이 따로 적는다
  });

  it('한 주의 첫날에 따라 달라진다', () => {
    expect([weekOf('2026-12-13', 1), weekOf('2026-12-13', 0), weekOf('2026-12-07', 1), weekOf('2026-12-06', 1)]).toEqual(['2026-12-07', '2026-12-13', '2026-12-07', '2026-11-30']);
    const list = [...week([8, 8, 8, 8, 8]), day('2026-12-13', '09:00-17:00')];
    expect([1, 0].map(start => countPerson(list, rules({ start })).sum.over40)).toEqual([480, 0]);
  });

  it('달을 걸친 주는 앞 달의 날까지 보고, 넘은 날의 달이나 주가 끝나는 달에 넣는다', () => {
    const list = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map(x => day(x, '09:00-17:00'));
    const month = { from: '2026-12-01', until: '2026-12-31' };
    expect(countPerson(list, RULES, month).sum).toMatchObject({ came: 9, worked: 4320, over40: 480 });
    const { sum } = countPerson(list.slice(0, -1).concat(day('2027-01-02', '09:00-17:00')), rules({ late: true }), month);
    expect(sum.over40).toBe(480); // 12월 첫 주의 것. 12월 마지막 주의 것은 1월에 넣는다
    expect(countPerson(list, rules({ late: true }), { from: '2027-01-01', until: '2027-01-31' }).sum.over40).toBe(480);
  });

  it('휴일에 일한 시간을 한 주에 넣는지에 따라 달라지는 연장을 알린다', () => {
    const list = [day('2026-12-07', '09:00-17:00', { holiday: true }), ...week([8, 8, 8, 8, 8, 8]).slice(1)];
    const [put, apart] = [false, true].map(x => countPerson(list, rules({ apart: x })).sum);
    expect([put.over40, apart.over40, put.sway, apart.sway]).toEqual([480, 0, 480, 480]);
  });

  it('덜 센 날은 나온 날에 넣고 시간은 넣지 않는다', () => {
    const { sum, weeks } = countPerson([day('2026-12-07', '09:00-17:00'), day('2026-12-08', '09:00-'), day('2026-12-09', '', { off: true })], RULES);
    expect(sum).toMatchObject({ came: 2, look: 1, worked: 480 });
    expect(weeks[0].look).toBe(1);
  });
});

// ---- 1분씩 세는 느린 방법. count.js 와 다른 길로 같은 답을 낸다
function slow(days, how) {
  const night = n => (n % 1440 + 1440) % 1440 >= 1320 || (n % 1440 + 1440) % 1440 < 360;
  const weeks = new Map();
  return days.map((x) => {
    const minutes = [];
    x.shifts.forEach(({ in: a, out: b }) => {
      const mine = Array.from({ length: b - a }, (_, i) => a + i);
      const need = x.break !== null ? 0 : how.rest === 'stay' ? how.steps.reduce((n, [from, cut]) => (mine.length >= from ? cut : n), 0) : 0;
      minutes.push(...drop(mine.filter(n => how.rest !== 'clock' || x.break !== null || !how.at.some(([p, q]) => n % 1440 >= p && n % 1440 < q)), need));
    });
    function drop(list, need) { // 밤이 아닌 앞쪽부터 하나씩 지운다
      const [light, dark] = [list.filter(n => !night(n)), list.filter(night)];
      return [...light.slice(need), ...dark.slice(Math.max(0, need - light.length))];
    }
    const left = drop(minutes, x.break ?? (how.rest === 'each' ? how.each : 0));
    const holiday = isOff(x.date, how);
    const from = moveDay(x.date, -(('일월화수목금토'.indexOf(weekday(x.date)) - how.start + 7) % 7));
    let [over8, over40] = [0, 0];
    left.forEach((_, i) => {
      if (i >= how.day) {
        over8 += holiday ? 0 : 1;
        return;
      }
      if (holiday && how.apart) {
        return;
      }
      weeks.set(from, (weeks.get(from) ?? 0) + 1);
      over40 += !holiday && weeks.get(from) > how.week ? 1 : 0;
    });
    return [x.date, left.length, left.filter(night).length, over8, over40, holiday ? Math.min(480, left.length) : 0, holiday ? Math.max(0, left.length - 480) : 0];
  });
}

describe('1분씩 센 것과 견주기', () => {
  it('무작위 기록 이백 벌이 모두 같다', () => {
    let seed = 20261226;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
    const pick = list => list[int(0, list.length - 1)];
    for (let n = 0; n < 200; n++) {
      const how = rules({ rest: pick(['none', 'stay', 'each', 'clock']), each: pick([30, 60]), at: pick([[[720, 780]], [[720, 780], [1080, 1110]], [[30, 90]]]), start: int(0, 6), day: pick([480, 480, 420]), week: pick([2400, 2400, 2100]), off: pick([[], [0], [0, 6]]), red: rand() < 0.5, apart: rand() < 0.3 });
      const days = Array.from({ length: 24 }, (_, i) => moveDay('2026-12-10', i)).filter(() => rand() < 0.8).map((date) => {
        const start = pick([int(0, 700), int(480, 660), int(960, 1380)]);
        const first = { in: start, out: start + int(130, 700) };
        const second = { in: first.out + int(1, 90), out: first.out + int(230, 400) };
        return { ...day(date), shifts: rand() < 0.15 ? [first, second] : [first], break: rand() < 0.3 ? int(0, 100) : null };
      });
      const got = countPerson(days, how).days.map(x => [x.date, x.worked, x.night, x.over8, x.over40, x.off8, x.offMore]);
      expect(got, JSON.stringify(how)).toEqual(slow(days, how));
    }
  });
});
