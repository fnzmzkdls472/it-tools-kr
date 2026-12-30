// @vitest-environment node
// 급여대장에 적은 것으로 셈한 퇴직금. 금액은 급여 엑셀의 확인용 계산과 규정만 보고 따로 쓴 계산을 이어서 낸 것이다
import { describe, expect, it } from 'vitest';
import { quarter } from '../../calc/severance-calc.js';
import { dueOf, lastPays, leaving, paidIn, quitOf, unsettled } from './leaving.js';
import { empty, newPerson, newTerms, setEntry } from './model.js';

const hours = (...list) => list.map(x => x * 60);
const FULL = hours(8, 8, 8, 8, 8, 0, 0);
const HALF = hours(0, 5, 5, 5, 5, 0, 0); // 화~금 5시간
const one = (name, terms = {}, more = {}) => newPerson({ id: name, name, terms: [{ ...newTerms('2026-12'), pay: 10700, hours: HALF, ...terms }], ...more });
const shop = (person, more = {}) => ({ ...empty(), people: [person], ...more });
const full = (more = {}) => one('이하늘', { way: 'month', pay: 2500000, meal: 200000, hours: FULL }, { first: '2024-03-04', last: '2027-01-31', ...more });
const part = (more = {}) => one('김보기', {}, { first: '2025-12-01', last: '2027-01-20', ...more });
const read = (person, more) => leaving(shop(person, more), person);
const wages = r => r.list.map(x => [x.from, x.days, x.won]);

describe('급여대장에 적은 분의 퇴직금', () => {
  it('월급: 식대도 통상임금에 들어간다. 급여대장에 없는 달은 정한 대로 준 것으로 본다', () => {
    const r = read(full());
    expect(r).toMatchObject({ why: '', days: 1064, pay: 9038108, years: 3, tax: 96910, local: 9690, until: '2027-02-14', byUsual: true, span: 92, ask: false, mixed: false });
    expect([r.usual, r.average].map(x => x.toFixed(2))).toEqual(['103349.28', '88043.48']);
    expect(r.list.map(x => [x.from, x.ours, x.plain, x.won])).toEqual([['2026-11-01', undefined, 2700000, 2700000], ['2026-12-01', 2700000, 2700000, 2700000], ['2027-01-01', 2700000, 2700000, 2700000]]);
  });

  it('시급: 한 주에 정한 시간을 5로 나눈 것이 하루치다', () => {
    const r = read(part());
    expect(r).toMatchObject({ why: '', days: 416, pay: 1463409, usual: 42800, years: 2, tax: 0, until: '2027-02-03' });
    // 10월과 11월은 급여대장에 없다. 12월은 화~금 5시간씩 19일과 주휴 4시간씩 4번이라 111시간이다
    expect(wages(r)).toEqual([['2026-10-21', 11, 403543], ['2026-11-01', 30, 1100572], ['2026-12-01', 31, 1187700], ['2027-01-01', 20, 716900]]);
  });

  it('달 중간에 그만두면 석 달의 첫 달을 나눈다. 월급과 식대는 날수로, 시급은 일한 날로 나눈다', () => {
    const month = read(full({ last: '2027-03-15' }));
    expect(wages(month)).toEqual([['2026-12-16', 16, 1393549], ['2027-01-01', 31, 2700000], ['2027-02-01', 28, 2700000], ['2027-03-01', 15, 1306453]]);
    expect(month).toMatchObject({ days: 1107, pay: 9403369, tax: 65680, local: 6560, years: 4 });
    const hour = read(part({ last: '2027-04-14' }));
    expect(wages(hour)).toEqual([['2027-01-15', 17, 609900], ['2027-02-01', 28, 1027200], ['2027-03-01', 31, 1134200], ['2027-04-01', 14, 513600]]);
    expect([hour.average.toFixed(2), hour.pay]).toEqual(['36498.89', 1758905]);
  });

  it('나눈 달에서 앞쪽에 더 일한 몫은 빼고, 뒤쪽에 더 일한 몫은 넣는다', () => {
    const marks = { '2027-01-14': { kind: 'work', minutes: 480 }, '2027-01-17': { kind: 'work', minutes: 180 } };
    expect(wages(read(part({ last: '2027-04-14', marks })))[0]).toEqual(['2027-01-15', 17, 642000]);
  });

  it('밤에 일한 돈은 달마다의 합계뿐이라 날수로 나눈다. 뺄 돈은 급여를 줄이지 않는다', () => {
    const person = part({ last: '2027-04-14' });
    const data = shop(person, { rules: [{ from: '2026-12', five: true, split: 6 }] });
    const before = paidIn(data, person, quarter(person.last)[0]);
    setEntry(data, '김보기', '2027-01', { night: 600, less: [{ what: '가불금', won: 100000 }] });
    expect(paidIn(data, person, quarter(person.last)[0]) - before).toBe(Math.ceil(5350 * 10 * 17 / 31)); // 10시간의 반
  });

  it('약속이 바뀌면 달마다 그때의 약속을 쓰고, 하루치 통상임금은 마지막 약속으로 센다', () => {
    const person = full({ last: '2027-03-31' });
    person.terms.push({ ...person.terms[0], from: '2027-03', pay: 2800000 });
    const r = read(person);
    expect(wages(r).map(x => x[2])).toEqual([2700000, 2700000, 3000000]);
    expect(r.usual).toBeCloseTo(3000000 / 209 * 8, 6);
  });

  it('5명 이상이면 40시간을 넘게 정한 월급의 시간이 달라진다', () => {
    const person = one('이하늘', { way: 'month', pay: 3000000, hours: hours(9, 9, 9, 9, 9, 0, 0) }, { first: '2024-01-01', last: '2027-01-31' });
    const [small, big] = [false, true].map(five => read(person, { rules: [{ from: '2026-12', five, split: 6 }] }));
    expect([small.month, big.month]).toEqual([230, 241]); // (45 + 8) × 365 ÷ 7 ÷ 12, (45 + 8 + 2.5) × …
    expect(small.usual).toBeCloseTo(3000000 / 230 * 8, 6);
    expect(big.usual).toBeCloseTo(3000000 / 241 * 8, 6);
  });
});

describe('급여대장에 없는 것', () => {
  it('급여대장에 없는 달의 급여를 적으면 그 금액을 쓴다. 급여대장에 있는 달은 바꾸지 않는다', () => {
    const r = read(full({ quit: { paid: { '2026-11-01': 5000000, '2026-12-01': 1 } } }));
    expect(wages(r).map(x => x[2])).toEqual([5000000, 2700000, 2700000]);
    expect([r.byUsual, r.pay]).toEqual([false, Math.ceil(10400000 / 92 * 30 * 1064 / 365)]);
    expect(read(full({ quit: { paid: { '2026-11-01': 0 } } })).list[0].won).toBe(0); // 0원도 적은 것이다
  });

  it('상여금은 두 임금에, 실적 상여금과 연차수당은 평균임금에만 넣는다', () => {
    const r = read(full({ quit: { bonus: 2400000, leave: 600000 } }));
    expect([r.usual, r.average].map(x => x.toFixed(2))).toEqual(['111004.78', '96195.65']);
    expect([r.pay, r.tax, r.local]).toEqual([9707597, 112980, 11290]);
    const loose = read(full({ quit: { bonus: 2400000, leave: 600000, loose: true } }));
    expect([loose.usual, loose.average].map(x => x.toFixed(2))).toEqual(['103349.28', '96195.65']);
  });

  it('더 준 돈은 고른 것만 넣는다. 금액을 고치면 다시 고르게 한다', () => {
    const person = part();
    const data = shop(person);
    setEntry(data, '김보기', '2027-01', { more: [{ what: '설 선물', won: 50000 }, { what: '배달 수당', won: 300000 }] });
    const before = leaving(data, person);
    expect(before.list[3].more.map(x => [x.key, x.on, x.part])).toEqual([['2027-01|설 선물|50000', false, 50000], ['2027-01|배달 수당|300000', false, 300000]]);
    expect(before.list[3].won).toBe(716900);
    const also = { ...person, quit: { also: ['2027-01|배달 수당|300000', '2027-01|설 선물|40000'] } };
    expect(leaving(data, also).list[3].won).toBe(1016900);
  });

  it('나눈 달에 더 준 돈은 날수로 나눠 넣는다', () => {
    const person = part({ last: '2027-04-14', quit: { also: ['2027-01||310000'] } });
    const data = shop(person);
    setEntry(data, '김보기', '2027-01', { more: [{ what: '', won: 310000 }] });
    expect(wages(leaving(data, person))[0]).toEqual(['2027-01-15', 17, 609900 + 170000]);
  });

  it('2012년까지 5명이 안 되던 가게는 그 기간의 반만 센다', () => {
    const person = small => one('박구름', { way: 'month', pay: 3000000, hours: FULL }, { first: '2009-01-01', last: '2027-06-30', quit: { small } });
    const [all, some] = [false, true].map(small => read(person(small)));
    expect([all.counted, some.counted]).toEqual([6755, 762 / 2 + 5294]); // 2010-12-01부터 2012-12-31까지 762일의 반, 2013년부터는 모두
    expect(read({ ...person(true), first: '2014-01-01' }).who.small).toBe(false);
  });
});

describe('퇴직금을 셈하지 못하는 분', () => {
  it('까닭을 알린다', () => {
    const why = (terms, more) => read(one('정바다', terms, { first: '2025-01-01', last: '2027-01-31', ...more })).why;
    expect([
      why({ cut: 'free' }),
      why({ way: 'sum' }),
      why({ pay: 0 }),
      why({ hours: hours(0, 0, 0, 0, 0, 0, 0) }),
      why({ hours: hours(0, 5, 0, 5, 0, 4, 0) }),
      why({}, { first: '' }),
      why({}, { first: '2027-02-01' }),
      why({}, { first: '2026-02-02' }),
      why({}, { first: '2026-02-01' }),
    ]).toEqual(['free', 'sum', 'pay', 'week', 'short', 'first', 'first', 'early', '']);
  });

  it('1년이 안 되면 며칠까지 일해야 하는지 알린다', () => {
    expect(read(part({ first: '2026-04-01' }))).toMatchObject({ why: 'early', turn: '2027-03-31' });
    expect(read(part({ first: '2026-04-01', last: '2027-03-31' })).why).toBe('');
  });

  it('요일을 정하지 않은 시급은 한 주 시간을 묻고, 월급은 40시간으로 본다', () => {
    const none = hours(0, 0, 0, 0, 0, 0, 0);
    const person = one('강새봄', { hours: none }, { first: '2025-01-01', last: '2027-01-31', marks: { '2027-01-05': { kind: 'work', minutes: 1240 } } });
    expect(read(person)).toMatchObject({ why: 'week', ask: true, pace: 280 }); // 31일에 20시간 40분
    expect(read({ ...person, quit: { week: 1200 } })).toMatchObject({ why: '', ask: true, usual: 4 * 10700 });
    expect(read({ ...person, quit: { week: 800 } }).why).toBe('short');
    expect(read(one('한여름', { way: 'month', pay: 2236300, hours: none }, { first: '2025-01-01', last: '2027-01-31' }))).toMatchObject({ why: '', ask: false, month: 209 });
  });

  it('한 주 15시간이 안 되던 때가 있으면 알린다', () => {
    const person = part({ last: '2027-03-31' });
    person.terms.unshift({ ...person.terms[0], hours: hours(0, 5, 5, 0, 0, 0, 0) });
    person.terms[1] = { ...person.terms[1], from: '2027-02' };
    expect(read(person)).toMatchObject({ why: '', mixed: true });
    expect(read(part()).mixed).toBe(false);
  });
});

describe('마지막 급여', () => {
  it('급여 주는 날이 14일 뒤보다 늦으면 알린다', () => {
    const person = part({ last: '2027-01-20' });
    expect(dueOf(person)).toBe('2027-02-03');
    expect(lastPays(shop(person), person)).toMatchObject([{ month: '2027-01', payday: '2027-02-10', late: true }]);
    expect(lastPays(shop(person, { payday: { next: true, day: 1 } }), person)[0].late).toBe(false);
  });

  it('마지막 날까지 주지 않은 앞달 급여도 함께 나온다. 이체한 것은 뺀 나머지다', () => {
    const person = part({ last: '2027-02-05' });
    const data = shop(person);
    const [january, february] = lastPays(data, person);
    expect([january.month, february.month, january.late, february.late]).toEqual(['2027-01', '2027-02', false, true]);
    setEntry(data, '김보기', '2027-01', { paid: { at: '2027-02-05', won: january.net - 1000 } });
    expect(lastPays(data, person).map(x => x.rest)).toEqual([1000, february.net]);
    expect(lastPays({ ...data, payday: { next: false, day: 25 } }, person).map(x => x.month)).toEqual(['2027-02']); // 1월 급여는 1월 25일에 주었다
  });
});

it('연말정산을 넣어야 하는데 아직 넣지 않은 분을 찾는다', () => {
  const left = person => unsettled(shop(person), person);
  expect([left(full()), left(full({ quit: { settle: true } })), left(full({ quit: { settle: { tax: 0, local: 0 } } }))]).toEqual([true, false, false]);
  const late = quit => one('최나무', { from: '2027-02' }, { last: '2027-03-31', quit }); // 1월 급여를 적어야 셈할 수 있는 분
  expect([left(late({})), left(late({ settle: true })), left(late({ settle: true, before: { won: 0 } }))]).toEqual([true, true, false]);
  expect(['free', 'none'].map(cut => left(one('강새봄', { cut }, { last: '2027-03-31' })))).toEqual([false, false]);
});

it('적어 두지 않은 것은 처음 값이다', () => {
  expect(quitOf({})).toEqual({ paid: {}, also: [], bonus: 0, leave: 0, loose: false, small: false, week: 0, to: '', bank: '', sent: null, settle: false, before: {} });
  expect(quitOf({ quit: { bonus: 5 } }).bonus).toBe(5);
});
