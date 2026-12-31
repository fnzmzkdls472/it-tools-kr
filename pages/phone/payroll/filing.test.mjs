// @vitest-environment node
// 신고할 때 적을 숫자와 내는 날. 금액은 손으로 셈한 것이고, 한 달 급여의 셈은 model.test.mjs 가 본다
import { describe, expect, it } from 'vitest';
import { due } from '../../calc/withholding-calc.js';
import { moveDay } from '../core/day.js';
import { filings, opened, sorted } from './filing.js';
import { clean, empty, newPerson, newTerms, setEntry } from './model.js';

const hours = (...list) => list.map(x => x * 60);
const FULL = hours(8, 8, 8, 8, 8, 0, 0);
const one = (name, terms = {}, more = {}) => newPerson({ id: name, name, terms: [{ ...newTerms('2026-12'), hours: hours(0, 5, 0, 5, 0, 5, 0), pay: 10700, ...terms }], ...more });
const sum = (name, terms = {}, more = {}) => one(name, { way: 'sum', ...terms }, more); // 달마다 급여를 직접 적는 분
const shop = (people, more = {}) => ({ ...empty(), people, ...more });
// 그달의 급여를 적는다: wages(data, '2027-01', { 정바다: 500000 })
function wages(data, month, list) {
  Object.entries(list).forEach(([id, won]) => setEntry(data, id, month, { sum: won }));
  return data;
}
const keys = list => list.map(x => x.key);
const find = (list, key) => list.find(x => x.key === key);

describe('내는 날', () => {
  it('원천징수 계산기와 같다. 토요일과 일요일과 공휴일이면 다음 날이다', () => {
    for (let day = '2026-12-01'; day < '2028-01-01'; day = moveDay(day, 1)) {
      const data = wages(shop([sum('최나무', { cut: 'free' })], { payday: { next: false, day: Number(day.slice(8)) } }), day.slice(0, 7), { 최나무: 1000000 });
      const [tax, slip] = ['tax', 'free'].map(kind => filings(data, '2028-01-01').find(x => x.kind === kind));
      expect([day, tax.due, slip.due]).toEqual([day, due(day).tax, due(day).report]);
    }
  });

  it('설 연휴에 걸리면 연휴가 끝난 날이다', () => {
    expect(['2027-02-05', '2027-02-06', '2027-02-08', '2027-02-09'].map(opened)).toEqual(['2027-02-05', '2027-02-10', '2027-02-10', '2027-02-10']);
  });
});

describe('원천세와 지방소득세', () => {
  const data = () => wages(wages(shop([
    sum('김보기'),
    sum('이하늘', { cut: 'none' }),
    sum('최나무', { cut: 'free' }),
  ]), '2026-12', { 김보기: 3000000, 최나무: 500000 }), '2027-01', { 김보기: 3000000, 이하늘: 300000, 최나무: 500000 });

  it('일한 달마다 따로 내고, 준 달의 다음 달 10일까지다', () => {
    const list = filings(data(), '2027-02-10');
    const [december, january] = ['tax:2026-12', 'tax:2027-01'].map(key => find(list, key));
    expect(december).toMatchObject({ from: '2026-12', to: '2027-01', due: '2027-02-10', ready: true });
    expect(january).toMatchObject({ from: '2027-01', to: '2027-02', due: '2027-03-10', ready: true });
  });

  it('근로소득과 사업소득을 나누고, 떼지 않은 분도 센다', () => {
    const { work, free, won, tax } = find(filings(data(), '2027-02-10'), 'tax:2027-01');
    expect(work).toEqual({ many: 2, gross: 3300000, meal: 0, tax: 74350, local: 7430, plain: 1 }); // 300만 원, 부양가족 1명의 간이세액
    expect(free).toEqual({ many: 1, gross: 500000, meal: 0, tax: 10000, local: 1000 });
    expect([won, tax]).toEqual([3800000, 84350]);
  });

  it('총지급액에는 식대도 들어간다', () => {
    const now = shop([one('김보기', { way: 'month', pay: 2500000, meal: 200000, hours: FULL })]);
    expect(find(filings(now, '2027-02-10'), 'tax:2027-01').work).toMatchObject({ gross: 2700000, meal: 200000 });
  });

  it('소득세가 0원이면 원천세만 신고한다', () => {
    const now = shop([one('정바다')]);
    expect(keys(filings(now, '2027-02-03'))).toEqual(['slip:2026-12', 'tax:2026-12', 'tax:2027-01', 'slip:2027-02', 'tax:2027-02', 'slip:2027-03']);
    expect(find(filings(now, '2027-02-03'), 'tax:2027-01')).toMatchObject({ won: 856000, tax: 0 });
    expect(find(filings(data(), '2027-02-03'), 'local:2027-01')).toMatchObject({ won: 84350, tax: 8430, due: '2027-03-10' });
  });

  it('급여를 주지 않은 달에는 신고할 것이 없다', () => {
    expect(filings(shop([sum('김보기')]), '2027-02-10')).toEqual([]);
  });

  it('같은 달에 주는 가게는 그달에 준 것이다. 주는 날이 지나면 금액이 정해진 것으로 본다', () => {
    const now = { ...data(), payday: { next: false, day: 25 } };
    expect(find(filings(now, '2027-01-24'), 'tax:2027-01')).toMatchObject({ to: '2027-01', due: '2027-02-10', ready: false });
    expect(find(filings(now, '2027-01-25'), 'tax:2027-01').ready).toBe(true);
    expect(find(filings(now, '2027-01-25'), 'tax:2026-12')).toMatchObject({ to: '2026-12', due: '2027-01-11' });
  });

  it('다음 달에 주는 가게는 그달이 끝나면 금액이 정해진 것으로 본다', () => {
    expect(find(filings(data(), '2027-01-31'), 'tax:2027-01').ready).toBe(false);
    expect(find(filings(data(), '2027-02-01'), 'tax:2027-01').ready).toBe(true);
  });
});

describe('보낸 퇴직금', () => {
  const sent = (at, won, more = {}) => ({ quit: { sent: { at, won, irp: false, tax: 0, local: 0, ...more } } });
  const left = (at, won, more) => sum('김보기', {}, { first: '2024-01-02', last: '2027-01-20', ...sent(at, won, more) });
  const data = (person, more) => wages(shop([person, sum('이하늘')], more), '2027-01', { 김보기: 2000000, 이하늘: 3000000 });

  it('그만둔 달과 준 달이 급여와 같으면 급여의 원천세에 함께 적는다', () => {
    const [tax, local] = ['tax:2027-01', 'local:2027-01'].map(key => find(filings(data(left('2027-02-03', 6000000, { tax: 40000, local: 4000 })), '2027-02-10'), key));
    expect(tax).toMatchObject({ from: '2027-01', to: '2027-02', due: '2027-03-10', won: 11000000, quit: { many: 1, gross: 6000000, tax: 40000, local: 4000 }, work: { many: 2, gross: 5000000 } });
    expect([tax.tax - 40000, local.won, local.tax - 4000]).toEqual([tax.work.tax, tax.tax, tax.work.local]);
    expect(tax.quits.map(x => [x.person.name, x.at])).toEqual([['김보기', '2027-02-03']]);
  });

  it('IRP 계좌로 보내 세금이 0원이어도 인원과 금액은 적는다', () => {
    const list = filings(data(left('2027-02-03', 6000000, { irp: true })), '2027-02-10');
    expect(find(list, 'tax:2027-01').quit).toEqual({ many: 1, gross: 6000000, tax: 0, local: 0 });
    expect(find(list, 'local:2027-01').won).toBe(find(list, 'tax:2027-01').work.tax);
  });

  it('급여와 다른 달에 보냈으면 신고서를 따로 낸다. 귀속은 그만둔 달이다', () => {
    const list = filings(data(left('2027-01-25', 6000000, { tax: 40000, local: 4000 })), '2027-02-10');
    expect(find(list, 'tax:2027-01')).toMatchObject({ to: '2027-02', quit: false, won: 5000000 });
    expect(find(list, 'tax:2027-01+2027-01')).toMatchObject({ from: '2027-01', to: '2027-01', due: '2027-02-10', ready: true, won: 6000000, tax: 40000, work: false, free: false, rows: [], months: [] });
    expect(find(list, 'local:2027-01+2027-01')).toMatchObject({ won: 40000, tax: 4000 });
  });

  it('같은 달에 두 분에게 보냈으면 한 번에 낸다', () => {
    const now = data(left('2027-01-25', 6000000));
    now.people.push(sum('박구름', {}, { first: '2020-01-02', last: '2027-01-10', ...sent('2027-01-28', 9000000) }));
    expect(find(filings(now, '2027-02-10'), 'tax:2027-01+2027-01').quit).toMatchObject({ many: 2, gross: 15000000 });
  });

  it('보내지 않았거나 금액을 적지 않은 것, 급여대장보다 앞의 것은 넣지 않는다', () => {
    const quits = person => filings(data(person), '2027-02-10').flatMap(x => x.quits ?? []);
    expect([left('', 0), left('2027-02-03', 0), left('2026-11-30', 6000000), { ...left('2027-02-03', 6000000), last: '' }].map(person => quits(person).length)).toEqual([0, 0, 0, 0]);
    expect(quits(sum('김보기', {}, { last: '2027-01-20' }))).toEqual([]);
  });

  it('급여를 적지 않은 가게도 퇴직금만으로 신고할 것이 나온다. 앞날로 적은 것은 아직이다', () => {
    const now = shop([left('2027-02-20', 6000000)]);
    const at = day => find(filings(now, day), 'tax:2027-01+2027-02');
    expect([at('2027-02-10').ready, at('2027-02-20').ready, at('2027-02-20').due]).toEqual([false, true, '2027-03-10']);
  });

  it('반년마다 내면 보낸 날이 든 반년에 함께 넣는다', () => {
    const list = filings(data(left('2027-01-25', 6000000, { tax: 40000, local: 4000 }), { half: true }), '2027-07-03');
    expect(find(list, 'tax:2027h1')).toMatchObject({ due: '2027-07-12', won: 11000000, quit: { many: 1, gross: 6000000 }, ready: true });
    expect(keys(list).filter(key => key.startsWith('tax'))).toEqual(['tax:2027h1']);
    const only = filings(shop([left('2027-08-02', 6000000)], { half: true }), '2027-08-10');
    expect(find(only, 'tax:2027h2')).toMatchObject({ due: '2028-01-10', ready: false, work: false });
  });

  it('신고한 것으로 적은 뒤에 퇴직금을 보내면 금액이 달라졌다고 알린다', () => {
    const now = data(left('', 0));
    const before = find(filings(now, '2027-02-10'), 'tax:2027-01');
    now.reported = { 'tax:2027-01': { at: '2027-02-10', won: before.won, tax: before.tax } };
    expect(find(filings(now, '2027-02-10'), 'tax:2027-01').moved).toBe(false);
    now.people[0] = left('2027-02-03', 6000000, { irp: true });
    expect(find(filings(now, '2027-02-10'), 'tax:2027-01').moved).toBe(true);
  });
});

describe('그만둔 분의 연말정산', () => {
  // 이하늘은 6월에 그만두면서 181,600원과 18,160원을 돌려받는다(model.test.mjs). 한여름은 계속 다닌다. 두 분 모두 달마다 35,600원과 3,560원을 뗀다
  const sky = (settle = true, more = {}) => one('이하늘', { way: 'month', pay: 2500000, meal: 200000, hours: FULL }, { first: '2024-03-04', last: '2027-06-30', quit: { settle }, ...more });
  const summer = one('한여름', { way: 'month', pay: 2500000, hours: FULL }, { first: '2024-03-04' });
  const list = (settle, more = {}, day = '2027-12-05') => filings(shop([sky(settle, more.sky), summer], more), day);
  const flow = (some, key) => find(some, key).flow;

  it('A02에 사람 수와 그해에 준 급여, 돌려준 세금을 적는다. 마지막 급여는 A01에 그대로 있다', () => {
    const june = find(list(), 'tax:2027-06');
    expect(june.work).toMatchObject({ many: 2, gross: 5200000, tax: 71200, local: 7120 });
    expect(june.leave).toEqual({ many: 1, gross: 16200000, tax: -181600, local: -18160 });
    expect(june.leavers.map(x => x.person.id)).toEqual(['이하늘']);
    expect([june.won, june.tax]).toEqual([21400000, -110400]);
    expect([find(list(false), 'tax:2027-06').leave, find(list(), 'tax:2027-05').leave]).toEqual([false, false]);
  });

  it('돌려준 소득세가 낼 것보다 많으면 다음 달에 낼 것에서 뺀다. 다 뺄 때까지 이어진다', () => {
    const now = list();
    expect(flow(now, 'tax:2027-05')).toEqual({ before: 0, again: false, back: 0, due: 35600 * 2, used: 0, over: 0, asked: false });
    expect(flow(now, 'tax:2027-06')).toEqual({ before: 0, again: false, back: 110400, due: 0, used: 0, over: 110400, asked: false });
    expect(['07', '08', '09', '10', '11'].map((x) => {
      const { flow: { before, used, over }, tax } = find(now, `tax:2027-${x}`);
      return [before, used, over, tax];
    })).toEqual([[110400, 35600, 74800, -74800], [74800, 35600, 39200, -39200], [39200, 35600, 3600, -3600], [3600, 3600, 0, 32000], [0, 0, 0, 35600]]);
  });

  it('지방소득세는 뗀 것을 모두 적고, 돌려준 것은 따로 뺀다', () => {
    const now = list();
    expect(find(now, 'local:2027-06')).toMatchObject({ won: 71200, tax: -11040, flow: { before: 0, back: 18160, due: 7120, used: 7120, over: 11040 } });
    expect(['07', '08', '09', '10', '11'].map(x => find(now, `local:2027-${x}`).tax)).toEqual([-7480, -3920, -360, 3200, 3560]);
  });

  it('환급을 신청하면 다음 달로 넘기지 않는다. 소득세와 지방소득세는 따로 고른다', () => {
    const now = list(true, { asked: { 'tax:2027-06': true } });
    expect(flow(now, 'tax:2027-06')).toMatchObject({ over: 110400, asked: true });
    expect(find(now, 'tax:2027-07')).toMatchObject({ tax: 35600, flow: { before: 110400, again: true, used: 0, over: 0, asked: false } });
    expect(flow(now, 'tax:2027-08')).toMatchObject({ before: 0, again: false });
    expect(find(now, 'local:2027-07').tax).toBe(-7480);
    expect(flow(list(true, { asked: { 'tax:2027-05': true } }), 'tax:2027-05').asked).toBe(false); // 남은 것이 없으면 신청할 것도 없다
  });

  it('더 뗀 세금은 함께 낸다. 더 떼거나 돌려줄 것이 없어도 A02에 적는다', () => {
    const more = list({ tax: 32000, local: 3200 });
    expect([find(more, 'tax:2027-06').tax, find(more, 'local:2027-06').tax]).toEqual([103200, 10320]);
    expect(find(list({ tax: 0, local: 0 }), 'tax:2027-06')).toMatchObject({ tax: 71200, leave: { many: 1, gross: 16200000, tax: 0, local: 0 } });
  });

  it('함께 보낸 퇴직금의 세금에서도 뺀다', () => {
    const now = list(true, { sky: { quit: { settle: true, sent: { at: '2027-07-10', won: 9038108, irp: false, tax: 96910, local: 9690 } } } });
    expect(flow(now, 'tax:2027-06')).toMatchObject({ back: 110400, due: 96910, used: 96910, over: 13490 });
    expect(flow(now, 'local:2027-06')).toMatchObject({ back: 18160, due: 16810, used: 16810, over: 1350 });
  });

  it('반년마다 내면 반년치에서 뺀다', () => {
    const now = list(true, { half: true }, '2028-01-05'); // 6월 급여는 7월에 주어서 하반기에 든다
    expect(find(now, 'tax:2027h1').leave).toBe(false);
    expect(find(now, 'tax:2027h2')).toMatchObject({ tax: 67600, work: { tax: 249200 }, leave: { many: 1, gross: 16200000, tax: -181600 }, flow: { back: 0, due: 67600, over: 0 } });
    expect(find(now, 'local:2027h2')).toMatchObject({ tax: 6760, flow: { due: 24920, back: 18160, used: 18160, over: 0 } });
  });

  it('신고한 뒤에 넣거나 빼면 금액이 달라졌다고 알린다', () => {
    const reported = { 'tax:2027-06': { at: '2027-07-05', won: 21400000, tax: -110400 } };
    expect(['tax:2027-06'].flatMap(key => [find(list(true, { reported }), key).moved, find(list(false, { reported }), key).moved])).toEqual([false, true]);
  });

  it('마지막 달에 받은 급여가 없어도 연말정산을 넣었으면 신고할 것이 나온다', () => {
    const now = shop([sum('최나무', {}, { first: '2024-03-04', last: '2027-02-01', quit: { settle: true } })]);
    const data = wages(now, '2027-01', { 최나무: 3000000 });
    expect(find(filings(data, '2027-03-05'), 'tax:2027-02')).toMatchObject({ work: false, leave: { many: 1, gross: 3000000, tax: -74350 }, tax: -74350, flow: { back: 74350 } });
    expect(find(filings(data, '2027-03-05'), 'tax:2027-02').rows).toEqual([]);
  });
});

describe('반년마다 내는 가게', () => {
  // 12월 급여를 1월 10일에, 5월 급여를 6월 10일에 준다
  function year() {
    const data = shop([sum('김보기'), sum('이하늘', {}, { last: '2027-02-28' }), sum('최나무', { cut: 'free' }), sum('박구름', { cut: 'free' })], { half: true });
    ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'].forEach((month, i) => wages(data, month, { 김보기: 3000000, 이하늘: i < 3 ? 1000000 : 0, 최나무: 200000, 박구름: i === 1 ? 100000 : 0 }));
    return data;
  }

  it('준 날로 여섯 달을 묶는다. 근로소득은 마지막 달의 사람 수, 사업소득은 한 분을 한 번만 센다', () => {
    const list = filings(year(), '2027-07-01').filter(x => x.kind === 'tax' || x.kind === 'local');
    expect(keys(list)).toEqual(['tax:2027h1', 'local:2027h1', 'tax:2027h2', 'local:2027h2']);
    const [first] = list;
    expect(first).toMatchObject({ from: '2027-01', to: '2027-06', due: '2027-07-12', ready: true, months: ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'] });
    expect(first.work).toMatchObject({ many: 1, gross: 21000000, tax: 74350 * 6 });
    expect(first.free).toMatchObject({ many: 2, gross: 1300000, tax: 26000 }); // 200,000원에서 4,000원씩 여섯 번, 100,000원에서 2,000원 한 번
    expect(list[2]).toMatchObject({ from: '2027-07', to: '2027-12', due: '2028-01-10', ready: false });
  });

  it('반년이 끝나기 전에는 금액이 정해지지 않았다', () => {
    expect(find(filings(year(), '2027-06-30'), 'tax:2027h1').ready).toBe(false);
  });

  it('간이지급명세서는 그대로 달마다 낸다', () => {
    expect(filings(year(), '2027-07-01').filter(x => x.kind === 'slip').length).toBe(7);
  });
});

describe('간이지급명세서', () => {
  it('12월에 일한 몫을 1월에 주면 직원은 12월, 프리랜서는 1월에 준 것이다', () => {
    const list = filings(wages(shop([sum('김보기'), sum('최나무', { cut: 'free' })]), '2026-12', { 김보기: 3000000, 최나무: 500000 }), '2027-01-20');
    expect(find(list, 'slip:2026-12')).toMatchObject({ due: '2027-02-01', old: true, to: '2026-12' });
    expect(find(list, 'free:2027-01')).toMatchObject({ due: '2027-03-02', old: false, to: '2027-01' });
    expect(find(list, 'free:2027-01').lines[0]).toMatchObject({ won: 500000, rate: 2, tax: 10000, local: 1000 });
  });

  it('이듬해 말에도 같다. 2027년 12월 몫은 2028년 1월 말일까지다', () => {
    const list = filings(wages(shop([sum('김보기')]), '2027-12', { 김보기: 3000000 }), '2028-01-05');
    expect(find(list, 'slip:2027-12')).toMatchObject({ due: '2028-01-31', old: false, to: '2027-12' });
    expect(find(list, 'tax:2027-12')).toMatchObject({ due: '2028-02-10', to: '2028-01' });
  });

  it('급여에서 식대를 빼고, 근무 기간은 그달에 다닌 날이다', () => {
    const list = filings(shop([
      one('김보기', { way: 'month', pay: 2500000, meal: 200000, hours: FULL }),
      one('정바다', {}, { first: '2027-01-12', last: '2027-01-28' }),
    ]), '2027-02-10');
    const { lines, won, many } = find(list, 'slip:2027-02');
    expect(lines.map(({ person: { name }, from, to }) => [name, from, to])).toEqual([['김보기', '2027-01-01', '2027-01-31'], ['정바다', '2027-01-12', '2027-01-28']]);
    expect(lines[0].won).toBe(2500000);
    expect(won).toBe(2500000 + lines[1].won);
    expect(many).toBe(2);
  });

  it('두 달치를 한 달에 주면 한 장에 달마다 한 줄씩 적는다. 원천세는 따로 낸다', () => {
    const data = wages(wages(shop([sum('김보기')], { payday: { next: false, day: 31 } }), '2027-02', { 김보기: 2000000 }), '2027-03', { 김보기: 2100000 });
    data.months['2027-02'].payday = '2027-03-05';
    const list = filings(data, '2027-04-01');
    expect(keys(list)).toEqual(['tax:2027-02', 'tax:2027-03', 'local:2027-02', 'local:2027-03', 'slip:2027-03']);
    expect(find(list, 'slip:2027-03').lines.map(x => [x.month, x.won])).toEqual([['2027-02', 2000000], ['2027-03', 2100000]]);
    expect(find(list, 'slip:2027-03')).toMatchObject({ many: 1, won: 4100000 });
  });
});

describe('4대보험', () => {
  const list = (people, day = '2027-02-03') => filings(shop(people), day).filter(x => ['came', 'gone'].includes(x.kind));

  it('새로 온 분은 건강보험이 14일, 나머지는 다음 달 15일이다', () => {
    const [now] = list([one('정바다', {}, { first: '2027-01-12' })]);
    expect(now).toMatchObject({ key: 'came:정바다', due: '2027-01-26', rest: '2027-02-15', into: ['pension', 'health', 'job'], hours: 900, won: 836893, ready: true });
  });

  it('짧게 나오는 분은 고용보험과 산재보험만이다. 뺀 보험은 넣지 않는다', () => {
    const [a, b] = list([one('정바다', { cut: 'job' }, { first: '2027-01-12' }), one('이하늘', { off: ['pension'] }, { first: '2027-01-25' })]);
    expect([b.key, b.due, b.into]).toEqual(['came:정바다', '2027-02-15', ['job']]);
    expect([a.key, a.due, a.into]).toEqual(['came:이하늘', '2027-02-10', ['health', 'job']]); // 2월 8일은 설 연휴다
  });

  it('만 60세가 넘은 분은 국민연금이 빠지고, 65세가 넘어서 새로 온 분도 고용보험은 신고한다', () => {
    const [a, b, c] = list([60, 65].map(age => one(`${age}세`, { age }, { first: '2027-01-12' })).concat(one('짧게', { age: 65, cut: 'job' }, { first: '2027-01-12' })));
    expect([a, b, c].map(x => [x.key, x.age, x.into])).toEqual([['came:60세', 60, ['health', 'job']], ['came:65세', 65, ['health', 'job']], ['came:짧게', 65, ['job']]]);
    expect(list([one('60세', { age: 60 }, { last: '2027-01-31' })])[0].into).toEqual(['health', 'job']);
  });

  it('전부터 다닌 분, 떼지 않는 분, 프리랜서는 나오지 않는다', () => {
    expect(list([one('김보기', {}, { first: '2025-03-01' }), one('이하늘', { cut: 'none' }, { first: '2027-01-12' }), one('최나무', { cut: 'free' }, { first: '2027-01-12', last: '2027-01-30' })])).toEqual([]);
  });

  it('그만둔 분은 마지막 날의 다음 날이 상실일이고, 그해 급여를 더한다', () => {
    const [now] = list([one('김보기', { way: 'month', pay: 2500000, meal: 200000, hours: FULL }, { first: '2025-03-01', last: '2027-02-28' })], '2027-03-05');
    expect(now).toMatchObject({ key: 'gone:김보기', lost: '2027-03-01', due: '2027-03-15', rest: '2027-03-15', months: ['2027-01', '2027-02'], won: 5000000, whole: true, ready: true });
  });

  it('마지막 날이 지나야 금액이 정해진다. 그해의 앞달이 급여대장에 없으면 알린다', () => {
    const late = one('정바다', { from: '2027-04' }, { last: '2027-05-31' });
    expect(list([late], '2027-05-31')[0]).toMatchObject({ ready: false, whole: false, months: ['2027-04', '2027-05'] });
    expect(list([one('정바다', { from: '2027-04' }, { first: '2027-04-05', last: '2027-05-31' })], '2027-06-01').find(x => x.kind === 'gone')).toMatchObject({ ready: true, whole: true });
    expect(list([one('정바다', {}, { last: '2026-12-31' })])[0]).toMatchObject({ whole: false, months: ['2026-12'], lost: '2027-01-01' }); // 11월까지의 것은 모른다
  });
});

describe('신고한 것으로 적기', () => {
  const data = reported => wages(shop([sum('김보기')], { reported }), '2026-12', { 김보기: 3000000 });
  const done = { at: '2027-02-05', won: 3000000, tax: 74350 };

  it('적은 뒤에 급여를 고치면 알린다', () => {
    const now = data({ 'tax:2026-12': done });
    expect(find(filings(now, '2027-02-05'), 'tax:2026-12')).toMatchObject({ done, moved: false });
    expect(find(filings(wages(now, '2026-12', { 김보기: 3100000 }), '2027-02-05'), 'tax:2026-12').moved).toBe(true);
  });

  it('할 것, 오래 지난 것, 아직인 것, 한 것으로 나눈다', () => {
    const now = wages(data({ 'local:2026-12': { at: '2027-02-05', won: 1, tax: 1 }, 'tax:2026-12': done }), '2027-01', { 김보기: 3000000 });
    now.people = [...now.people, one('정바다', { from: '2027-02' }, { first: '2027-02-04' })];
    const parts = day => Object.fromEntries(Object.entries(sorted(filings(now, day), day)).map(([name, list]) => [name, keys(list)]));
    expect(parts('2027-02-05')).toEqual({
      moved: ['local:2026-12'],
      todo: ['slip:2026-12', 'came:정바다', 'tax:2027-01', 'local:2027-01', 'slip:2027-02'], // 날짜가 지난 지 한 달이 안 된 것까지
      late: [],
      soon: ['tax:2027-02', 'slip:2027-03'],
      done: ['tax:2026-12'],
    });
    expect(parts('2027-03-05').late).toEqual(['slip:2026-12']);
  });

  it('저장된 것을 읽을 때 맞는 것만 남긴다', () => {
    expect(clean({ half: true, reported: { 'tax:2026-12': done, 'other:1': done, 'slip:': done, 'free:2027-01': { at: '언제', won: 1, tax: 1 }, 'gone:가': { at: '2027-02-05', won: 230000000, tax: -1 } } })).toMatchObject({
      half: true,
      reported: { 'tax:2026-12': done, 'gone:가': { at: '2027-02-05', won: 230000000, tax: -1 } },
    });
    expect(Object.keys(clean({ reported: { 'other:1': done } }).reported)).toEqual([]);
    expect(clean({})).toMatchObject({ half: false, reported: {} });
  });
});

describe('2월에 하는 지난해 연말정산 (A04)', () => {
  const STAFF = { way: 'month', pay: 2500000, hours: FULL };
  const yearly = { on: true, own: true, won: 30000000, free: 2400000, tax: -150000, local: -15000 };
  const list = (more = {}, change = {}, day = '2027-12-05') => {
    const data = shop([one('한여름', STAFF, { first: '2024-03-04' }), one('이하늘', STAFF, { first: '2024-03-04' })], more);
    setEntry(data, '한여름', '2027-02', { yearly: { ...yearly, ...change } });
    return filings(data, day);
  };
  const SAME = { payday: { next: false, day: 25 } };
  const OWN = 'tax:2027-02+2027-02';

  it('급여를 같은 달에 주면 2월 급여의 신고서에 함께 적는다', () => {
    const feb = find(list(SAME), 'tax:2027-02');
    expect(feb).toMatchObject({ due: '2027-03-10', from: '2027-02', to: '2027-02', year: { many: 1, gross: 32400000, tax: -150000, local: -15000 }, work: { many: 2, tax: 71200 }, tax: -78800, won: 37400000 });
    expect(find(list(SAME), 'tax:2027-03').flow).toMatchObject({ before: 78800, used: 71200, over: 7600 });
    expect(find(list(SAME), 'local:2027-02')).toMatchObject({ flow: { due: 7120, back: 15000, used: 7120, over: 7880 } });
    expect(keys(list(SAME))).not.toContain(OWN);
  });
  it('2월 급여를 3월에 주어도 연말정산은 2월에 한 것으로 3월 10일까지 따로 신고하고, 남은 돈은 다음 달로 넘긴다', () => {
    const now = list();
    expect(find(now, OWN)).toMatchObject({ due: '2027-03-10', from: '2027-02', to: '2027-02', months: [], work: false, year: { tax: -150000 }, won: 32400000, tax: -150000 });
    expect(find(now, 'tax:2027-02')).toMatchObject({ due: '2027-04-12', year: false, tax: -78800, flow: { before: 150000, used: 71200, over: 78800 } });
    expect(find(now, 'tax:2027-01')).toMatchObject({ due: '2027-03-10', tax: 71200 });
    expect(find(now, 'local:2027-02+2027-02')).toMatchObject({ won: 0, tax: -15000 });
    expect(find(list({}, {}, '2027-02-27'), OWN).ready).toBe(false);
    expect(find(list({}, {}, '2027-02-28'), OWN).ready).toBe(true);
  });
  it('더 뗀 세금은 내고, 0원이어도 신고는 한다', () => {
    expect(['tax', 'local'].map(kind => find(list({}, { tax: 30000, local: 3000 }), `${kind}:2027-02+2027-02`).tax)).toEqual([30000, 3000]);
    const zero = list({}, { tax: 0, local: 0 });
    expect([find(zero, OWN).tax, find(zero, 'local:2027-02+2027-02')]).toEqual([0, undefined]);
  });
  it('반년마다 내면 상반기에 넣고, 넣지 않으면 나오지 않는다', () => {
    expect(find(list({ half: true }), 'tax:2027h1')).toMatchObject({ year: { many: 1, tax: -150000 } });
    expect(list({}, { on: false }).some(x => x.year)).toBe(false);
  });
});
