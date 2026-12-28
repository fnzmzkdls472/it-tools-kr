// 계산방법 찾기. 대장의 숫자를 곱해 금액이 맞을 때만 적는다. 맞지 않으면 짐작하지 않는다
import { describe, expect, it } from 'vitest';
import { countsFrom, findPair, findWay, isKin, rateFrom, sayWay, variesAt } from './ways.js';

function person(name, earn, { work = [], rate = [], extra = [] } = {}) {
  return {
    name,
    earn: earn.map(([label, won, key = 'other']) => ({ label, won, key })),
    work: work.map(([label, n, key]) => ({ label, n, key })),
    rate: rate.map(([label, won, key]) => ({ label, won, key })),
    extra: extra.map(([label, n]) => ({ label, n })),
  };
}
const said = map => Array.from(map, ([{ name }, x]) => `${name} ${typeof x === 'string' ? x : sayWay(x)}`);

describe('시간과 시급이 적힌 대장', () => {
  const people = [
    person('김보기', [['기본급', 2508000, 'base'], ['연장근로수당', 288000, 'over'], ['야간근로수당', 24000, 'night']], { work: [['연장시간', 16, 'over'], ['야간시간', 4, 'night']], rate: [['통상시급', 12000, 'hour']] }),
    person('이하늘', [['기본급', 2508000, 'base'], ['연장근로수당', 180000, 'over']], { work: [['연장시간', 10, 'over']], rate: [['통상시급', 12000, 'hour']] }),
  ];
  it('곱해서 맞으면 시간, 시급, 곱하는 값을 적는다', () => {
    expect(said(findWay(people, '연장근로수당'))).toEqual(['김보기 16시간 × 12,000원 × 1.5', '이하늘 10시간 × 12,000원 × 1.5']);
    expect(said(findWay(people, '야간근로수당'))).toEqual(['김보기 4시간 × 12,000원 × 0.5']);
  });
  it('시급 칸이 없으면 월급을 209시간으로 나누어 본다', () => {
    const none = people.map(x => ({ ...x, rate: [] }));
    expect(said(findWay(none, '연장근로수당'))).toEqual(['김보기 16시간 × 12,000원 × 1.5', '이하늘 10시간 × 12,000원 × 1.5']);
  });
  it('상여가 있는 달에도 월급의 209분의 1로 셈한다. 상여를 넣어야 맞는 회사는 그렇게 한다', () => {
    const paid = (name, base, food, hours, bonus, rate) => person(name, [['기본급', base, 'base'], ['식대', food, 'food'], ['상여금', bonus], ['연장수당', Math.round(rate * hours * 1.5), 'over']], { work: [['연장시간', hours, 'over']] });
    const some = [['김보기', 2700000, 200000, 12], ['이하늘', 2500000, 200000, 9], ['박구름', 2308000, 200000, 16]];
    const ways = list => said(findWay(list, '연장수당')).map(x => x.replace(/^\S+ /, ''));
    [0.5, 1, 2].forEach((part) => { // 상여가 월급의 절반, 한 배, 두 배인 달
      expect(ways(some.map(([name, base, food, hours]) => paid(name, base, food, hours, (base + food) * part, (base + food) / 209)))).toEqual(['12시간 × 13,875.6원 × 1.5', '9시간 × 12,918.66원 × 1.5', '16시간 × 12,000원 × 1.5']);
    });
    expect(ways(some.map(([name, base, food, hours]) => paid(name, base, food, hours, 209000, (base + food + 209000) / 209)))).toEqual(['12시간 × 14,875.6원 × 1.5', '9시간 × 13,918.66원 × 1.5', '16시간 × 13,000원 × 1.5']);
  });
  it('대장에 적힌 시급을 먼저 쓴다. 적히지 않은 분의 것을 월급으로 셈한 시급으로 섞어 맞추지 않는다', () => {
    const paid = (name, base, hours, rate, written) => person(name, [['기본급', base, 'base'], ['연장수당', rate * hours * 1.5, 'over']], { work: [['연장시간', hours, 'over']], rate: written ? [['시급', rate, 'hour']] : [] });
    const mixed = [paid('김보기', 2700000, 16, 12000, true), paid('이하늘', 2600000, 10, 12000, true), paid('박구름', 2900000, 8, 13000, true), paid('최나무', 2299000, 6, 11000, false)];
    expect(Array.from(findWay(mixed, '연장수당'), ([{ name }, x]) => [name, x.kind, x.rate])).toEqual([['김보기', 'hour', 12000], ['이하늘', 'hour', 12000], ['박구름', 'hour', 13000]]);
    expect(Array.from(findWay(mixed.slice(3), '연장수당').values(), x => x.kind)).toEqual(['month']); // 아무도 적혀 있지 않으면 셈해 보고, 셈해 본 것이라고 알린다
  });
  it('휴일이나 주휴라고만 적힌 칸은 시간과 날을 둘 다 곱해 보고 맞는 쪽으로 적는다', () => {
    const paid = (label, key, won, word) => [person('김보기', [[label, won, key]], { work: [[word, 2, key]], rate: [['시급', 11000, 'hour']] })];
    const way = (...x) => said(findWay(paid(...x), x[0]))[0]?.slice(4);
    expect([way('휴일수당', 'holiday', 264000, '휴일'), way('휴일수당', 'holiday', 33000, '휴일'), way('주휴수당', 'weekly', 176000, '주휴'), way('휴일수당', 'holiday', 250000, '휴일')]).toEqual(['2일 × 8시간 × 11,000원 × 1.5', '2시간 × 11,000원 × 1.5', '2일 × 8시간 × 11,000원', undefined]);
    expect([way('휴일수당', 'holiday', 264000, '휴일시간'), way('휴일수당', 'holiday', 33000, '휴일일수')]).toEqual([undefined, undefined]); // 단위가 적혀 있으면 다른 쪽은 해 보지 않는다
  });
  it('맞지 않으면 적지 않는다', () => {
    const odd = people.map(x => ({ ...x, earn: x.earn.map(y => y.key === 'over' ? { ...y, won: y.won + 5000 } : y) }));
    expect(findWay(odd, '연장근로수당').size).toBe(0);
  });
  it('십 원이나 백 원 아래를 버린 것은 맞은 것으로 본다', () => {
    const cut = [person('김보기', [['연장수당', 143500, 'over']], { work: [['연장시간', 8, 'over']], rate: [['시급', 11963, 'hour']] }), person('이하늘', [['연장수당', 161500, 'over']], { work: [['연장시간', 9, 'over']], rate: [['시급', 11963, 'hour']] })];
    expect(said(findWay(cut, '연장수당'))).toEqual(['김보기 8시간 × 11,963원 × 1.5', '이하늘 9시간 × 11,963원 × 1.5']);
  });
  it('시급제의 기본급은 일한 시간과, 일당은 날수와 곱해 본다', () => {
    expect(said(findWay([person('김보기', [['급여', 864000, 'base']], { work: [['근무시간', 72, 'hours']], rate: [['시급', 12000, 'hour']] })], '급여'))).toEqual(['김보기 72시간 × 12,000원']);
    expect(said(findWay([person('김보기', [['노임', 1650000, 'base']], { work: [['출역일수', 11, 'days']], rate: [['일당', 150000, 'day']] })], '노임'))).toEqual(['김보기 11일 × 150,000원']);
  });
});

describe('이름이 이어지는 칸끼리만 곱한다', () => {
  it('같은 말로 시작하는지', () => {
    expect([isKin('중등 강의료', '중등 시수'), isKin('연장근로수당', '연장시간'), isKin('중등 강의료', '초등 시수'), isKin('수당', '시간')]).toEqual([true, true, false, false]);
  });
  it('과목마다 시수와 단가가 따로 있는 학원', () => {
    const people = [['김보기', 24, 35000, 12, 40000], ['이하늘', 20, 35000, 16, 42000]].map(([name, a, x, c, y]) => person(name, [['초등 강의료', a * x], ['중등 강의료', c * y]], { extra: [['초등 시수', a], ['초등 단가', x], ['중등 시수', c], ['중등 단가', y]] }));
    expect(said(findPair(people, '중등 강의료'))).toEqual(['김보기 12시간 × 40,000원', '이하늘 16시간 × 42,000원']);
    expect(said(findPair(people, '초등 강의료'))).toEqual(['김보기 24시간 × 35,000원', '이하늘 20시간 × 35,000원']);
  });
  it('매출과 비율', () => {
    const people = [person('김보기', [['인센티브', 3920000]], { extra: [['총매출', 9800000], ['인센율', 0.4]] }), person('이하늘', [['인센티브', 2800000]], { extra: [['총매출', 8000000], ['인센율', 0.35]] })];
    expect(said(findPair(people, '인센티브'))).toEqual(['김보기 총매출 9,800,000원 × 40%', '이하늘 총매출 8,000,000원 × 35%']);
  });
  it('한 사람이라도 맞지 않으면 적지 않는다', () => {
    const people = [person('김보기', [['인센티브', 3920000]], { extra: [['총매출', 9800000], ['인센율', 0.4]] }), person('이하늘', [['인센티브', 2900000]], { extra: [['총매출', 8000000], ['인센율', 0.35]] })];
    expect(findPair(people, '인센티브').size).toBe(0);
  });
});

describe('달라지는 항목인지의 첫 짐작', () => {
  const paid = (rate, work = [['근무시간', 160, 'hours']]) => person('김보기', [], { rate, work });
  it('연장, 야간, 휴일, 주휴, 연차, 인센티브는 달라지는 것으로 본다', () => {
    ['over', 'night', 'holiday', 'holidayOver', 'weekly', 'annual'].forEach(key => expect(variesAt({ key, label: 'x', won: 1 }, person('김보기', [])), key).toBe(true));
    expect([['인센티브', true], ['판매수당', true], ['식대', false], ['직책수당', false]].map(([label, want]) => variesAt({ key: 'other', label, won: 1 }, person('김보기', [])) === want)).toEqual([true, true, true, true]);
  });
  it('기본급은 시급으로 주는 사람의 것만', () => {
    expect(variesAt({ key: 'base', label: '기본급', won: 1920000 }, paid([['시급', 12000, 'hour']]))).toBe(true);
    expect(variesAt({ key: 'base', label: '기본급', won: 2508000 }, paid([['시급', 12000, 'hour']]))).toBe(false); // 209시간이면 월급
    expect(variesAt({ key: 'base', label: '기본급', won: 2800000 }, paid([['통상시급', 14354, 'hour']]))).toBe(false); // 월급에서 거꾸로 셈한 시급
    expect(variesAt({ key: 'base', label: '기본급', won: 1920000 }, paid([['시급', 12000, 'hour']], []))).toBe(false);
  });
});

describe('적은 시간으로 셈한 말 만들기', () => {
  it('금액을 시간과 곱하는 값으로 나누어 한 시간의 돈을 적는다', () => {
    expect([rateFrom(288000, 16, 1.5), rateFrom(344500, 12.5, 1.5), rateFrom(430620, 24, 1.5)]).toEqual([12000, 18373, 11961.67]);
  });
  it('기본급은 기본급에서 거꾸로 셈하지 않는다. 누구나 209시간이 된다', () => {
    const list = [person('김보기', [['기본급', 687500, 'base']]), person('이하늘', [['기본급', 924000, 'base']])];
    expect(countsFrom(list.map(x => ({ person: x, won: x.earn[0].won })), 1, '시간', '기본급').size).toBe(0);
  });
  it('시급을 알면 금액에서 시간을 거꾸로 셈한다. 딱 떨어질 때만', () => {
    const [a, b] = [person('김보기', [], { rate: [['시급', 12000, 'hour']] }), person('이하늘', [], { rate: [['시급', 12000, 'hour']] })];
    const found = countsFrom([{ person: a, won: 288000 }, { person: b, won: 291111 }], 1.5, '시간');
    expect([found.get(a), found.get(b)]).toEqual([{ n: 16, rate: 12000 }, undefined]);
    expect(countsFrom([{ person: a, won: 480000 }], 1, '일').get(a)).toEqual({ n: 5, rate: 12000, day: 8 });
  });
  it('글로 적기', () => {
    expect(sayWay({ n: 16, rate: 12000, by: 1.5 })).toBe('16시간 × 12,000원 × 1.5');
    expect(sayWay({ n: 5, unit: '일', day: 8, rate: 12000 })).toBe('5일 × 8시간 × 12,000원');
    expect(sayWay({ n: 72.25, rate: 10320 })).toBe('72.25시간 × 10,320원');
  });
});
