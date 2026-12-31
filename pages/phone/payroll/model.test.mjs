// @vitest-environment node
// 휴대폰 급여대장의 한 달 셈과 자료. 여기 적은 금액은 손으로 셈한 것이다. 날마다의 시간을 세는 규칙은 wage/month.test.mjs 가 본다
import { describe, expect, it } from 'vitest';
import { differ, yearTax } from '../../calc/settle-calc.js';
import { incomeTax } from '../../wage/rates.js';
import { letterOf, linesOf, slipOf } from '../../wage/words.js';
import { at, clean, crowd, edges, empty, entryOf, isBlank, isIn, join, monthFor, monthOf, newPerson, newTerms, paydayOf, raise, reckon, setEntry, settlement, since, usualCut, working, yearOf } from './model.js';

const hours = (...list) => list.map(x => x * 60);
const TTS = hours(0, 5, 0, 5, 0, 5, 0); // 화 목 토 다섯 시간
const FULL = hours(8, 8, 8, 8, 8, 0, 0);
const person = (name, terms = {}, more = {}) => newPerson({ id: name, name, terms: [{ ...newTerms('2026-12'), hours: TTS, pay: 10700, ...terms }], ...more });
const shop = (people, more = {}) => ({ ...empty(), shop: '별빛국밥', people, ...more });
const five = [{ from: '2026-12', five: true, split: 6 }];
const month = (entry, one = person('정바다'), more = {}, when = '2027-01') => reckon(shop([one], { months: { [when]: { payday: '', who: { [one.id]: entry } } }, ...more }), one, when);

describe('시급인 분의 한 달', () => {
  it('안내 글의 본보기와 같다', () => {
    const now = month({});
    expect(now).toMatchObject({ gross: 856000, taxed: 856000, told: 836893, net: 771380, payday: '2027-02-10', part: undefined, late: false });
    expect(now.out).toEqual({ pension: 41800, health: 30080, care: 4180, job: 8560, tax: 0, local: 0, sum: 84620, boss: 86760 });
  });

  it('12월은 2026년의 시급과 요율이다', () => {
    const one = person('정바다', { pay: 10320 });
    const now = month({}, one, {}, '2026-12'); // 열네 번 70시간, 일요일 네 번 12시간
    expect(now).toMatchObject({ gross: 846240, told: 807172, net: 767480 });
    expect(now.out).toEqual({ pension: 38330, health: 29010, care: 3810, job: 7610, tax: 0, local: 0, sum: 78760, boss: 80880 });
  });

  it('달력에 고친 것, 더 주거나 뺄 돈, 직접 적은 신고한 급여', () => {
    const entry = { more: [{ what: '명절 떡값', won: 50000 }], less: [{ what: '', won: 100000 }] };
    const now = month(entry, person('정바다', { told: 1000000 }, { marks: { '2027-01-12': { kind: 'gone' } } }));
    expect(now.gross).toBe(12 * 5 * 10700 + 4 * 3 * 10700 + 50000); // 결근한 주의 주휴수당은 없다
    expect(now.out).toMatchObject({ pension: 50000, health: 35950, care: 4990, job: 8200 });
    expect(now.net).toBe(820400 - 99140 - 100000);
  });

  it('1일 뒤에 처음 나온 달에는 국민연금과 건강보험을 떼지 않는다', () => {
    const one = person('정바다', {}, { first: '2027-01-12' });
    expect(month({}, one)).toMatchObject({ late: true, gross: 54 * 10700, net: 577800 - 5770 }); // 아홉 번 45시간, 일요일 세 번
    expect(month({}, person('정바다', {}, { first: '2027-01-01' })).late).toBe(false);
    expect(month({}, one, {}, '2027-02').out.pension).toBe(41800);
  });

  it('나이로 빠지는 보험은 떼지 않고, 까닭을 적는다. 고지서에서 옮겨 적은 금액이 있으면 그것을 쓴다', () => {
    const how = now => linesOf(now).filter(([, , won, all]) => !all && won <= 0).map(([name, text, won]) => [name, won, text]);
    const [sixty, late] = [60, 65].map(age => month({}, person('정바다', { age })));
    expect([sixty.net, sixty.out.boss, late.net, late.out.boss]).toEqual([856000 - 42820, 44960, 856000 - 34260, 36400]);
    expect(how(sixty)).toEqual([
      ['국민연금', 0, '만 60세가 넘은 분에게서는 떼지 않습니다'],
      ['건강보험', -30080, '신고한 급여의 3.595%'],
      ['장기요양보험', -4180, '건강보험료의 13.9%'],
      ['고용보험', -8560, '이달 급여의 1%'],
      ['소득세', 0, '이 급여에서는 떼지 않습니다'],
    ]);
    expect(how(late).map(([name, won]) => [name, won])).toEqual([['국민연금', 0], ['건강보험', -30080], ['장기요양보험', -4180], ['고용보험', 0], ['소득세', 0]]);
    expect(slipOf(late, { name: '정바다', shop: '', payday: '' }).cut).toEqual([['건강보험', 30080], ['장기요양보험', 4180]]); // 명세서에는 뗀 것만 적는다
    expect(how(month({}, person('정바다', { age: 60 }, { first: '2027-01-12' })))[1]).toEqual(['건강보험', 0, '1일이 지나서 처음 나온 달에는 떼지 않습니다']);
    expect(how(month({ fix: { pension: 41800 } }, person('정바다', { age: 60 })))[0]).toEqual(['국민연금', -41800, '고지서 금액으로 고친 것']);
    expect(month({}, person('정바다', { age: 65, cut: 'job' })).out).toMatchObject({ sum: 0, boss: 2140 });
    expect(month({}, person('정바다', { age: 65, cut: 'free' })).out).toEqual(month({}, person('정바다', { cut: 'free' })).out);
  });

  it('밤에 일한 시간은 5명 이상일 때만, 그달에 일한 시간까지만 센다', () => {
    expect(month({ night: 120 }).items.map(x => x.key)).toEqual(['base', 'rest']);
    expect(month({ night: 120 }, undefined, { rules: five }).items.pop()).toMatchObject({ key: 'night', won: 10700 });
    expect(month({ night: 6000 }, undefined, { rules: five }).night).toBe(65 * 60);
  });

  it('달을 걸치는 주에 고친 날은 두 달의 셈에 모두 쓰인다', () => {
    const one = person('정바다', {}, { marks: { '2026-12-31': { kind: 'gone' } } }); // 12월 28일부터 1월 3일까지의 주. 그 주의 주휴수당은 1월에 든다
    const [december, january] = ['2026-12', '2027-01'].map(when => month({}, one, {}, when));
    expect(december.pay).toBe(13 * 5 * 10700 + 4 * 3 * 10700);
    expect(january.pay).toBe(856000 - 3 * 10700);
  });

  it('고지서 금액으로 고치면 합계와 사장님 몫도 따라간다', () => {
    const now = month({ fix: { health: 31000, tax: 0 } });
    expect(now.out).toMatchObject({ health: 31000, care: 4180, sum: 85540, boss: 87680 });
    expect(now.net).toBe(770460);
    expect(month({ fix: { pension: 0 } }).out).toMatchObject({ pension: 0, sum: 42820, boss: 44960 });
    expect(linesOf(now).find(([name]) => name === '건강보험')).toEqual(['건강보험', '고지서 금액으로 고친 것', -31000]);
    expect(month({ fix: { health: 31000, job: 9000 } }, person('정바다', { cut: 'job' })).out).toMatchObject({ health: 0, job: 9000, sum: 9000 }); // 건강보험을 떼지 않기로 바꿨다
  });
});

describe('프리랜서', () => {
  const one = person('최나무', { cut: 'free' });
  it('세율은 일한 달이 아니라 돈을 주는 날로 갈린다', () => {
    const [ten, end] = [{ next: true, day: 10 }, { next: false, day: 31 }].map(payday => month({}, one, { payday }, '2026-12'));
    expect([ten.payday, ten.rate, ten.out.tax, ten.out.local]).toEqual(['2027-01-10', 2, Math.floor(ten.gross * 0.002) * 10, Math.floor(ten.out.tax / 100) * 10]);
    expect([end.payday, end.rate, end.out.tax]).toEqual(['2026-12-31', 3, Math.floor(end.gross * 0.003) * 10]);
    expect(end.out.boss).toBe(0);
  });
});

describe('월급인 분의 한 달', () => {
  const pay = { way: 'month', pay: 2500000, meal: 200000, hours: FULL };
  const one = person('김보기', pay);

  it('정한 대로 나오면 월급과 식대만이고, 보험료는 월급으로 셈한다', () => {
    const now = month({}, one, { rules: five });
    expect(now).toMatchObject({ gross: 2700000, taxed: 2500000, told: 2500000, full: 209, packed: true });
    const tax = incomeTax(2500000);
    expect(now.out).toMatchObject({ pension: 125000, health: 89870, care: 12490, job: 25000, tax, local: Math.floor(tax / 100) * 10 });
    expect(now.net).toBe(2700000 - 252360 - now.out.tax - now.out.local);
    expect(slipOf(now, { name: '김보기', shop: '별빛국밥', payday: now.payday })).toMatchObject({ facts: [['성명', '김보기'], ['월급', '2,500,000원']], earn: [['월급', 2500000], ['식대', 200000]], ways: [], note: '', work: ['근무일수 20일', '일한 시간 160시간'] }); // 1월 1일은 쉬었다
  });

  it('더 일한 시간, 달의 일부만 다닌 달', () => {
    const now = month({}, { ...one, first: '2027-01-18', marks: { '2027-01-20': { kind: 'work', minutes: 600 } } }, { rules: five });
    expect(now.part).toEqual([14, 31]);
    expect(now.items.map(x => [x.name, x.won])).toEqual([['월급', 1129033], ['연장수당', 38757]]);
    expect(now).toMatchObject({ meal: 90323, one: 12919, late: true });
    const slip = slipOf(now, { name: '김보기', shop: '', payday: '' });
    expect(slip.ways).toEqual([['월급', '2,500,000원 × 14일 ÷ 31일', 1129033], ['연장수당', '2시간 × 12,919원 × 1.5', 38757], ['식대', '200,000원 × 14일 ÷ 31일', 90323]]);
    expect(slip.note).toBe('한 시간 몫(통상시급) 12,919원은 월급과 식대를 더해 한 달 209시간으로 나눈 것입니다.');
    expect(linesOf(now).slice(0, 3).map(x => x.slice(0, 2))).toEqual([['월급', '2,500,000원 × 14일 ÷ 31일'], ['연장수당', '2시간 × 12,919원 × 1.5'], ['식대', '200,000원 × 14일 ÷ 31일. 보험료와 세금을 떼지 않습니다']]);
  });

  it('결근해도 월급은 저절로 줄지 않는다', () => {
    expect(month({}, { ...one, marks: { '2027-01-20': { kind: 'gone' } } }).items).toEqual(month({}, one).items);
  });
});

describe('금액을 직접 적는 분', () => {
  it('적은 금액이 급여다. 달력은 쓰지 않는다', () => {
    const one = person('이하늘', { way: 'sum' }, { marks: { '2027-01-05': { kind: 'work', minutes: 600 } } });
    const now = month({ sum: 1200000 }, one);
    expect(now).toMatchObject({ gross: 1200000, told: 1200000, sums: { days: 0, work: 0 } });
    expect(linesOf(now)[0]).toEqual(['급여', '', 1200000]);
    expect(slipOf(now, { name: '이하늘', shop: '', payday: '' })).toMatchObject({ facts: [['성명', '이하늘']], earn: [['급여', 1200000]], ways: [], work: [] });
    expect(month({}, one)).toMatchObject({ gross: 0, net: 0 });
  });
});

describe('몇 월부터의 약속', () => {
  it('새 약속은 그달부터 쓰고 지난달은 그대로다', () => {
    const old = [{ ...newTerms('2026-12'), pay: 10320 }];
    const next = since(old, '2027-01', { pay: 10700 });
    expect(next.map(x => [x.from, x.pay])).toEqual([['2026-12', 10320], ['2027-01', 10700]]);
    expect([at(next, '2026-12').pay, at(next, '2027-01').pay, at(next, '2027-06').pay]).toEqual([10320, 10700, 10700]);
    expect(since(next, '2027-01', { pay: 10800 }).map(x => x.pay)).toEqual([10320, 10800]); // 그달에 시작한 것은 그대로 고친다
    expect(since(next, '2027-03', { pay: 11000 }, true).map(x => x.pay)).toEqual([10320, 11000]); // 전부터 잘못 적었으면 쓰던 것을 고친다
    expect(since(next, '2026-12', { pay: 10000 }).map(x => [x.from, x.pay])).toEqual([['2026-12', 10000], ['2027-01', 10700]]);
    expect(old[0].pay).toBe(10320);
  });

  it('바뀐 것이 없으면 새 약속을 적지 않는다', () => {
    const old = [{ ...newTerms('2026-12'), pay: 10320, hours: TTS }];
    expect(since(old, '2027-01', {})).toBe(old);
    expect(since(old, '2027-01', { pay: 10320, hours: [...TTS] })).toBe(old);
  });

  it('처음 적어 넣은 달보다 앞의 달에도 다녔다고 하면, 뒤의 달에 적어 둔 약속은 그대로다', () => {
    const one = person('정바다', { from: '2027-02', pay: 11000 }, { first: '2027-02-15', last: '2027-05-31' });
    const back = join(one, '2027-01');
    expect([back.first, back.last, back.terms.map(x => [x.from, x.pay])]).toEqual(['', '2027-05-31', [['2027-01', 11000], ['2027-02', 11000]]]);
    expect(isIn({ ...one, ...back }, '2027-01')).toBe(true);
    expect(join(one, '2027-06')).toEqual({ first: '2027-02-15', last: '', terms: one.terms }); // 그만둔 다음 달에도 다녔다
  });

  it('처음 나온 날이 적어 넣은 달보다 앞이면 그달부터 다닌 분이 된다', () => {
    const one = person('정바다', { from: '2027-02' });
    const months = change => ({ ...one, ...edges(one, change) });
    expect(months({ first: '2027-01-12' }).terms.map(x => x.from)).toEqual(['2027-01', '2027-02']);
    expect(months({ first: '2024-03-04' }).terms.map(x => x.from)).toEqual(['2026-12', '2027-02']); // 셈할 수 있는 첫 달까지만
    expect(edges(one, { first: '2027-02-12' })).toEqual({ first: '2027-02-12', last: '' });
    expect(edges({ ...one, first: '2027-02-12' }, { last: '2027-03-31' })).toEqual({ first: '2027-02-12', last: '2027-03-31' });
  });

  it('급여 주는 날. 31일은 말일이고, 그달만 다르게 정할 수 있다', () => {
    const on = (payday, months = {}) => paydayOf({ payday, months }, '2027-01');
    expect([on({ next: true, day: 10 }), on({ next: true, day: 31 }), on({ next: false, day: 31 }), on({ next: false, day: 25 })]).toEqual(['2027-02-10', '2027-02-28', '2027-01-31', '2027-01-25']);
    expect(on({ next: true, day: 10 }, { '2027-01': { payday: '2027-02-05', who: {} } })).toBe('2027-02-05');
  });
});

describe('그달에 다닌 분들', () => {
  const [sea, sky, tree] = [person('정바다'), person('이하늘', {}, { first: '2027-01-12', last: '2027-03-05' }), person('최나무', { from: '2027-02', cut: 'free' })];

  it('처음 나온 날과 마지막 날 사이의 달에만 나온다', () => {
    const months = ['2026-12', '2027-01', '2027-03', '2027-04'];
    expect(months.map(x => isIn(sky, x))).toEqual([false, true, true, false]);
    expect(months.map(x => isIn(tree, x))).toEqual([false, false, true, true]); // 날을 적지 않았으면 적어 넣은 달부터다
    expect(working(shop([sea, sky, tree]), '2027-01').map(x => x.name)).toEqual(['정바다', '이하늘']);
  });

  it('열었을 때 볼 달. 15일까지는 지난달이다', () => {
    const data = shop([sea]);
    expect(['2027-01-05', '2027-01-15', '2027-01-16', '2026-12-05', '2026-11-20', '2028-01-05', '2028-06-20'].map(day => monthFor(data, day)))
      .toEqual(['2026-12', '2026-12', '2027-01', '2026-12', '2026-12', '2027-12', '2027-12']);
    expect(monthFor(shop([tree]), '2027-02-03')).toBe('2027-02'); // 지난달에 다닌 분이 없다
  });

  it('한 달에 몇 분까지 되는지는 가장 많은 달로 본다', () => {
    expect([crowd(shop([sea, sky]), tree), crowd(shop([sea, sky, tree]), sea), crowd(shop([sky]), person('박구름', {}, { first: '2027-04-01' }))]).toEqual([3, 3, 1]);
  });

  it('합계, 원천세를 신고할 때 쓰는 소득마다의 합계, 아직 보내지 않은 돈', () => {
    const data = shop([sea, { ...tree, terms: [{ ...tree.terms[0], from: '2026-12' }] }]);
    setEntry(data, '정바다', '2027-01', { paid: { at: '2027-02-10', won: 771380 } });
    const all = monthOf(data, '2027-01');
    expect(all).toMatchObject({ gross: 1712000, net: 771380 + 837170, cuts: 84620 + 18830, boss: 86760, own: 84620, left: { many: 1, won: 837170 } });
    expect(all.kinds).toEqual([{ name: '근로소득', many: 1, gross: 856000, meal: 0, tax: 0, local: 0 }, { name: '사업소득(프리랜서)', many: 1, gross: 856000, meal: 0, tax: 17120, local: 1710 }]);
    setEntry(data, '정바다', '2027-01', { more: [{ what: '', won: 10000 }] }); // 보낸 뒤에 급여가 늘었다
    setEntry(data, '최나무', '2027-01', { paid: { at: '2027-02-10', won: 837171 } });
    expect(monthOf(data, '2027-01').rows.map(x => x.rest)).toEqual([10000 - 100, -1]);
    expect(monthOf(data, '2027-01').left).toEqual({ many: 1, won: 9900 });
    expect(monthOf(shop([]), '2027-01')).toMatchObject({ rows: [], gross: 0, kinds: [], left: { many: 0, won: 0 } });
  });
});

describe('최저임금보다 적은 분', () => {
  const need = (terms, when = '2027-01', more = {}) => raise(month({}, person('정바다', terms), more, when));
  it('올려 줄 시급이나 월급을 알려 준다', () => {
    expect([need({ pay: 10320 }), need({ pay: 10700 }), need({ pay: 10320 }, '2026-12')]).toEqual([10700, 0, 0]);
    expect([need({ pay: 12000, packed: true }), need({ pay: 12840, packed: true })]).toEqual([12840, 0]);
    const full = { way: 'month', hours: FULL };
    expect([need({ ...full, pay: 2156880 }), need({ ...full, pay: 2156880 }, '2026-12'), need({ ...full, pay: 2036300, meal: 200000 }), need({ ...full, pay: 2036299, meal: 200000 })]).toEqual([2236300, 0, 0, 2036300]);
    expect(need({ way: 'sum', pay: 0 })).toBe(0);
  });

  it('무엇을 뗄지 미리 골라 둔다. 한 달 60시간이 기준이다', () => {
    expect([[0, 4, 0, 4, 0, 5, 0], [0, 4, 0, 5, 0, 5, 0], [8, 8, 8, 8, 8, 0, 0], [0, 0, 0, 0, 0, 0, 0]].map(x => usualCut(hours(...x)))).toEqual(['job', 'all', 'all', 'all']);
  });
});

describe('그만두는 달의 연말정산', () => {
  // 월급 250만 원이면 부양가족 1명의 간이세액이 35,600원과 3,560원이다. 여섯 달에 1,500만 원이고 한 해의 세금은 32,000원과 3,200원(calc/settle-calc.test.mjs)
  const sky = (quit = {}, more = {}) => person('이하늘', { way: 'month', pay: 2500000, meal: 200000, hours: FULL }, { first: '2024-03-04', last: '2027-06-30', quit, ...more });
  const last = (one, more) => reckon(shop([one], more), one, '2027-06');
  const all = (one, more) => settlement(shop([one], more), one);
  const months = (one, more) => yearOf(shop([one], more), one).list.map(x => x.month);

  it('그해 1월부터 준 급여로 세금을 다시 셈해서 그동안 뗀 것과 견준다', () => {
    expect(all(sky())).toMatchObject({ why: '', lack: null, gross: 16200000, taken: { tax: 213600, local: 21360 }, year: { pay: 15000000, due: 32000 }, tax: -181600, local: -18160 });
    expect(months(sky())).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06']);
  });

  it('넣기로 했을 때만 마지막 급여에 들어간다. 다른 달과 다르게 해 보는 셈에는 넣지 않는다', () => {
    const one = sky({ settle: true });
    const [before, after] = [last(sky()), last(one)];
    expect(before.settle).toBe(null);
    expect(after.settle).toEqual({ tax: -181600, local: -18160, sum: -199760, gross: 16200000, own: false, lack: false });
    expect([after.net - before.net, after.out]).toEqual([199760, before.out]);
    expect([reckon(shop([one]), one, '2027-05').settle, reckon(shop([one]), one, '2027-06', { marks: {} }).settle]).toEqual([null, null]);
  });

  it('급여나 뗀 세금을 고치면 따라 바뀐다. 적은 금액은 그대로다', () => {
    const fixed = { months: { '2027-03': { payday: '', who: { 이하늘: { fix: { tax: 0, local: 0 } } } } } }; // 3월에 세금을 떼지 않았다
    expect(last(sky({ settle: true }), fixed).settle).toMatchObject({ tax: -146000, local: -14600 });
    const typed = last(sky({ settle: { tax: 5000, local: 500 } }), fixed);
    expect(typed.settle).toEqual({ tax: 5000, local: 500, sum: 5500, gross: 16200000, own: true, lack: false });
    expect(typed.net).toBe(last(sky(), fixed).net - 5500);
  });

  it('급여대장에 없는 달이 있으면 그달에 준 것과 뗀 세금을 적어야 셈한다', () => {
    // 300만 원의 간이세액은 74,350원과 7,430원. 6월은 열흘이라 100만 원이고 세금이 없다. 1,600만 원의 한 해 세금은 (1,600만 - 765만 - 150만) × 6% = 411,000 - 226,050 - 130,000 = 54,950원
    const tree = (before, more) => person('최나무', { from: '2027-04', way: 'month', pay: 3000000, hours: FULL }, { last: '2027-06-10', quit: { settle: true, before }, ...more });
    expect(all(tree({}))).toMatchObject({ why: 'lack', lack: ['2027-01', '2027-03'] });
    expect(all(tree({ tax: 223050 })).why).toBe('lack');
    expect(last(tree({})).settle).toBe(null);
    const typed = tree({ won: 9000000, tax: 223050 }); // 지방소득세를 적지 않으면 소득세의 10%로 본다
    expect(all(typed)).toMatchObject({ why: '', gross: 16000000, taken: { tax: 371750, local: 37160 }, year: { pay: 16000000, due: 54950 }, tax: -316800, local: -31660 });
    expect(last(typed).settle).toMatchObject({ sum: -348460, lack: true });
    expect(all(tree({ won: 9000000, tax: 223050, local: 0 })).taken.local).toBe(14860);
    expect(all(tree({ won: 0 }))).toMatchObject({ why: '', gross: 7000000, taken: { tax: 148700 } });
    // 처음 나온 날을 1월로 고르면 급여대장이 그때부터 셈하니, 따로 적은 것은 쓰지 않는다
    const moved = { ...typed, ...edges(typed, { first: '2027-01-04' }) };
    expect([all(moved).lack, months(moved).length, all(moved).gross < 16000000]).toEqual([null, 6, true]);
  });

  it('셈하지 못하면 까닭을 알리고 넣지 않는다', () => {
    const why = (terms, more = {}, quit = { settle: true }) => {
      const one = person('이하늘', { way: 'month', pay: 2500000, hours: FULL, ...terms }, { last: '2027-06-30', first: '2024-03-04', quit, ...more });
      return [all(one).why, reckon(shop([one]), one, one.last.slice(0, 7)).settle];
    };
    const typed = { settle: { tax: 1, local: 0 } };
    expect([why({ cut: 'free' }), why({ cut: 'free' }, {}, typed)]).toEqual([['free', null], ['free', null]]);
    expect([why({ cut: 'none' }), why({ cut: 'none' }, {}, typed)]).toEqual([['none', null], ['none', null]]);
    expect(why({}, { last: '2026-11-30', first: '2024-03-04' })).toEqual(['away', null]);
    expect([why({ way: 'sum' })[0], why({ way: 'sum' }, {}, typed)[1]]).toEqual(['pay', expect.objectContaining({ tax: 1, own: true })]);
  });

  it('프리랜서로 받은 달은 빼고, 그만둔 해의 것만 센다', () => {
    const one = person('이하늘', { cut: 'free' }, { last: '2027-06-30' });
    const both = { ...one, terms: [...one.terms, { ...one.terms[0], from: '2027-05', cut: 'all' }] };
    expect(months(both)).toEqual(['2027-05', '2027-06']);
    const december = (first, last) => yearOf(shop([]), person('이하늘', {}, { first, last }));
    expect([december('2024-03-04', '2026-12-31').list.map(x => x.month), december('2024-03-04', '2026-12-31').lack]).toEqual([['2026-12'], ['2026-01', '2026-11']]);
    expect([december('2026-12-07', '2026-12-31').lack, december('', '2027-02-28').lack]).toEqual([null, null]);
  });

  it('급여가 나온 셈, 명세서, 직원에게 보낼 글에도 나온다', () => {
    const [back, more, zero] = [sky({ settle: true }), sky({ settle: { tax: 32000, local: 3200 } }), sky({ settle: { tax: 0, local: 0 } })].map(one => last(one));
    const rows = now => linesOf(now).filter(([name]) => name.startsWith('연말정산'));
    expect(rows(back)).toEqual([['연말정산 소득세', '그동안 뗀 세금이 낼 세금보다 많아서 돌려줍니다', 181600], ['연말정산 지방소득세', '그동안 뗀 세금이 낼 세금보다 많아서 돌려줍니다', 18160]]);
    expect(rows(more).map(x => x[2])).toEqual([-32000, -3200]);
    expect(rows(zero)).toEqual([['연말정산', '더 떼거나 돌려줄 세금이 없습니다', 0]]);
    [back, more, zero].forEach((now) => {
      const list = linesOf(now).filter(x => !x[3]);
      expect(list.reduce((sum, x) => sum + x[2], 0)).toBe(now.net);
      const paper = slipOf(now, { name: '이하늘', shop: '별빛국밥', payday: now.payday });
      expect(paper.cut.reduce((sum, x) => sum + x[1], 0)).toBe(paper.cuts);
      expect(paper.gross - paper.cuts).toBe(paper.net);
    });
    const paper = now => slipOf(now, { name: '이하늘', shop: '별빛국밥', payday: now.payday });
    expect(paper(back).cut.slice(-2)).toEqual([['연말정산 소득세', -181600], ['연말정산 지방소득세', -18160]]);
    expect(paper(back).note).toBe('그동안 뗀 세금이 낼 세금보다 많아서 199,760원을 돌려줍니다(연말정산).');
    expect(paper(more).note).toBe('그동안 뗀 세금이 낼 세금보다 적어서 35,200원을 더 뗍니다(연말정산).');
    expect([paper(zero).note, paper(zero).cut.length]).toEqual(['', 6]);
  });
});

describe('적고 지우기, 읽어 오기', () => {
  it('이름도 계좌도 약속도 적지 않은 것은 빈 것이다. 불러올 때 뺀다', () => {
    const fresh = newPerson({ terms: [newTerms('2027-01')] });
    expect([isBlank(fresh), isBlank({ ...fresh, name: '정' }), isBlank({ ...fresh, bank: '가나은행' }), isBlank({ ...fresh, terms: [{ ...fresh.terms[0], hours: TTS }] }), isBlank({ ...fresh, marks: { '2027-01-05': { kind: 'gone' } } })]).toEqual([true, false, false, false, false]);
    expect(clean({ people: [fresh, { ...fresh, id: 'b', name: '정바다' }] }).people.map(x => x.name)).toEqual(['정바다']);
  });

  it('아무것도 적지 않은 것과 같아지면 자리를 지운다', () => {
    const data = shop([person('정바다'), person('이하늘')]);
    setEntry(data, '정바다', '2027-01', { night: 60, fix: { tax: 0 } });
    setEntry(data, '이하늘', '2027-01', { less: [{ what: '가불', won: 1000 }] });
    expect(data.months['2027-01']).toEqual({ payday: '', who: { 정바다: { night: 60, fix: { tax: 0 } }, 이하늘: { less: [{ what: '가불', won: 1000 }] } } });
    setEntry(data, '정바다', '2027-01', { night: 0, fix: {} });
    expect(Object.keys(data.months['2027-01'].who)).toEqual(['이하늘']);
    expect(entryOf(data, '정바다', '2027-01')).toEqual({ night: 0, planned: 0, sum: 0, more: [], less: [], fix: {}, yearly: {}, sent: null, paid: null });
  });

  it('적은 것을 저장했다가 읽으면 그대로다', () => {
    const data = shop([person('정바다', { off: ['health'], age: 60, told: 900000, kids: 2, family: 4, meal: 100000, packed: true }, { first: '2026-12-01', last: '2027-05-31', bank: '가나은행 000-0000', marks: { '2027-01-05': { kind: 'work', minutes: 270 }, '2027-01-07': { kind: 'off' } }, gives: { '2027-01-10': false } })], { foot: false, open: '2027-01-03', payday: { next: false, day: 31 }, rules: [...five, { from: '2027-03', five: false, split: 5 }] });
    data.people[0].terms = since(data.people[0].terms, '2027-02', { pay: 11000 });
    data.months['2027-01'] = { payday: '2027-02-05', who: {} };
    setEntry(data, '정바다', '2027-01', { night: 30, more: [{ what: '상여', won: 5 }], less: [{ what: '', won: 7 }], fix: { tax: 0, health: 31000 }, sent: { at: '2027-02-04', won: 1, saved: true }, paid: { at: '2027-02-05', won: -3 } });
    expect(clean(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(clean({})).toEqual(empty());
    expect(clean({ ...data, foot: 0 }).foot).toBe(true);
  });

  it('그만둘 때의 것은 적은 것만 남기고, 전에 저장한 분에게는 빈자리를 만든다', () => {
    const quit = {
      paid: { '2026-11-01': 0, '2026-12-01': 2500000 },
      also: ['2027-01|배달 수당|300000'],
      bonus: 1000000,
      leave: 300000,
      loose: true,
      small: true,
      week: 1200,
      to: 'bank',
      bank: '가나은행 000-0000',
      sent: { at: '2027-02-03', won: 2990000, irp: true, tax: 0, local: 0 },
    };
    const kept = quit => clean({ people: [{ ...person('정바다'), quit }] }).people[0].quit;
    expect(kept(JSON.parse(JSON.stringify(quit)))).toEqual(quit);
    expect([kept(undefined), kept(null), kept('x'), kept({ paid: {}, also: [], bonus: 0, loose: false, to: '', bank: '', sent: null })]).toEqual([{}, {}, {}, {}]);
    expect(kept({
      paid: { '2026-11': 5, '2026-11-01': -1, '2026-12-01': 1.6, '2027-02-30': 7 },
      also: ['아무 글', 3, '2027-01|', `2027-01|${'가'.repeat(60)}|1`],
      bonus: -5,
      leave: 'x',
      week: 99999,
      to: 'cash',
      bank: 7,
      sent: { at: '2027-02-30', won: 5 },
    })).toEqual({ paid: { '2026-12-01': 2 }, also: ['2027-01|'] });
    expect(kept({ sent: { at: '2027-02-03', won: 'x', irp: 1, tax: -3 } })).toEqual({ sent: { at: '2027-02-03', won: 0, irp: false, tax: 0, local: 0 } });
    expect(newPerson({}).quit).toEqual({});
  });

  it('연말정산으로 적은 것은 0보다 작아도 남기고, 반쪽이거나 모르는 것은 버린다', () => {
    const quit = x => clean({ people: [{ ...person('이하늘'), quit: x }] }).people[0].quit;
    expect(quit({ settle: true, before: { won: 9000000, tax: 0 } })).toEqual({ settle: true, before: { won: 9000000, tax: 0 } });
    expect(quit({ settle: { tax: -181600, local: -18160 } })).toEqual({ settle: { tax: -181600, local: -18160 } });
    expect(quit({ settle: { tax: 0, local: 0 } })).toEqual({ settle: { tax: 0, local: 0 } });
    expect([quit({ settle: { tax: 1 } }), quit({ settle: 'yes', before: { won: -1, tax: '3', other: 5 } }), quit({ settle: false, before: {} })]).toEqual([{}, {}, {}]);
    expect(clean({ asked: { 'tax:2027-06': true, 'local:2027-06': 1, 'slip:2027-06': true } }).asked).toEqual({ 'tax:2027-06': true });
    expect(clean({ reported: { 'tax:2027-06': { at: '2027-07-05', won: 21400000, tax: -110400 } } }).reported).toEqual({ 'tax:2027-06': { at: '2027-07-05', won: 21400000, tax: -110400 } });
  });

  it('못 읽는 것은 빼고, 모르는 값은 처음 값으로 채운다', () => {
    const data = clean({
      shop: 3,
      open: 'yes',
      payday: { next: 'x', day: 99 },
      rules: [{ from: '2027-13' }, null, { from: '2027-02', five: 1 }],
      people: [
        null,
        { name: '이름만' },
        { id: 'b', name: '박구름', first: '2027-02-30', marks: { '2027-01-05': { kind: 'work' }, '2027-01-06': { kind: 'gone', minutes: 5 }, 'x': { kind: 'off' } }, gives: { '2027-01-10': 1 }, terms: [{ from: '2027-02', way: 'week', pay: -3, hours: [60, 5000, 'x'], cut: 'some', off: ['tax', 'job'], family: 40, kids: 0.2 }, { from: '2027-01', pay: 10700 }, { from: '2027-02', pay: 11000 }] },
      ],
      months: { '2027-1': {}, '2027-01': { payday: 'x', who: { b: { night: 99999, more: [{ won: 0 }, { won: 30 }], fix: { care: -1, boss: 3 }, sent: { at: 'x' } }, c: { night: 5 } } } },
    });
    expect(data).toMatchObject({ shop: '', open: '', payday: { next: true, day: 31 }, rules: [{ from: '2027-02', five: false, split: 6 }] });
    expect(data.people).toHaveLength(1);
    expect(data.people[0]).toMatchObject({ first: '', last: '', bank: '', marks: { '2027-01-06': { kind: 'gone' } }, gives: {} });
    expect(data.people[0].terms.map(x => [x.from, x.pay, x.way, x.cut])).toEqual([['2027-01', 10700, 'hour', 'all'], ['2027-02', 11000, 'hour', 'all']]);
    expect(data.months).toEqual({ '2027-01': { payday: '', who: { b: { more: [{ what: '', won: 30 }] } } } });
    expect(clean({ people: [{ id: 'b', name: '박구름', terms: [{ hours: [60, 5000, 'x'], off: ['tax', 'job'], family: 40, kids: 0.2 }] }] }).people[0].terms[0]).toMatchObject({ from: '2026-12', hours: [60, 0, 0, 0, 0, 0, 0], off: ['job'], age: 0, family: 11, kids: 0 });
    expect([60, 65, 61, '60', null].map(age => clean({ people: [{ id: 'b', name: '박구름', terms: [{ age }] }] }).people[0].terms[0].age)).toEqual([60, 65, 0, 0, 0]);
  });
});

it('명세서와 보낼 글에는 이달에만 있는 돈의 이름이 그대로 나온다', () => {
  const now = month({ more: [{ what: '명절 떡값', won: 50000 }, { what: '', won: 1000 }], less: [{ what: '', won: 100000 }] });
  const slip = slipOf(now, { name: '정바다', shop: '별빛국밥', payday: now.payday, foot: '/phone/payroll' });
  expect(slip.earn.slice(-2)).toEqual([['명절 떡값', 50000], ['그 밖의 급여', 1000]]);
  expect(slip.cut[slip.cut.length - 1]).toEqual(['미리 준 돈', 100000]);
  expect([slip.gross - slip.cuts, slip.net, slip.foot]).toEqual([now.net, now.net, '/phone/payroll']);
  expect(letterOf(slip)).toContain('명절 떡값 50,000원');
});

describe('2월에 하는 지난해 연말정산', () => {
  const FEB = '2027-02';
  const sky = (more = {}, terms = {}) => person('이하늘', { way: 'month', pay: 2500000, meal: 200000, hours: FULL, ...terms }, { first: '2024-03-04', ...more });
  const feb = (yearly, one = sky(), when = FEB) => month({ yearly }, one, {}, when);
  const typed = { on: true, own: true, won: 30000000, free: 2400000, tax: -150000, local: -15000 };

  it('적은 금액이 2월 실수령액과 명세서에 들어간다', () => {
    const [plain, now] = [feb({}), feb(typed)];
    expect([plain.yearly, now.yearly]).toEqual([null, { tax: -150000, local: -15000, sum: -165000, gross: 32400000, own: true }]);
    expect(now.net - plain.net).toBe(165000);
    const slip = slipOf(now, { name: '이하늘', shop: '', payday: now.payday });
    expect(slip.cut.slice(-2)).toEqual([['연말정산 소득세', -150000], ['연말정산 지방소득세', -15000]]);
    expect([slip.gross - slip.cuts, slip.net]).toEqual([now.net, now.net]);
    expect(feb({ ...typed, tax: 30000, local: undefined }).yearly).toMatchObject({ tax: 30000, local: 3000 });
  });
  it('공제신고서를 내지 않은 분은 연말정산 계산기와 똑같이 계산한다', () => {
    const [won, tax, local] = [30000000, 427200, 42720];
    const { yearly } = feb({ on: true, won, taken: tax });
    const want = differ(yearTax(won).due, { tax, local });
    expect(yearly).toEqual({ ...want, sum: want.tax + want.local, gross: won, own: false });
  });
  it('넣지 않았거나, 2월이 아니거나, 지난해에 다니지 않았거나, 적을 것이 빠졌으면 넣지 않는다', () => {
    const { on, ...off } = typed;
    const { tax, local, ...less } = typed;
    expect([
      feb(off), feb(less), feb({ ...typed, won: 0 }), feb(typed, sky(), '2027-01'), feb(typed, sky({ first: '2027-01-04' })), feb(typed, sky({}, { cut: 'free' })), feb(typed, sky({}, { cut: 'none' })),
    ].map(x => x.yearly)).toEqual(Array.from({ length: 7 }, () => null));
    expect(feb(typed, sky({ first: '' })).yearly).not.toBeNull(); // 처음 나온 날을 적지 않은 분
  });
  it('2월에 그만두는 분은 올해 것과 지난해 것이 함께 들어간다', () => {
    const one = sky({ last: '2027-02-28', quit: { settle: { tax: -10000, local: -1000 } } });
    const now = feb(typed, one);
    expect(now.net - feb({}, { ...one, quit: {} }).net).toBe(176000);
    expect(linesOf(now).filter(x => x[0].startsWith('연말정산')).map(x => x[2])).toEqual([160000, 16000]);
  });
  it('읽을 때 이상한 것은 버린다', () => {
    const back = yearly => clean({ people: [sky()], months: { [FEB]: { who: { 이하늘: { yearly } } } } }).months[FEB].who.이하늘;
    expect(back(typed)).toEqual({ yearly: typed });
    expect([back({ on: 1, won: -5, tax: 'x', free: 1e12 }), back(null), back('x')]).toEqual([{}, {}, {}]);
  });
});
