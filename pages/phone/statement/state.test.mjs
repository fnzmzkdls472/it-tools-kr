import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCustomer } from './model.js';
import { dropCustomer, dropRow, inOrder, markSent, month, putRow, reviveCustomer, setMonth, store, sumOf, thisMonth } from './state.js';

const sale = (id, who, day, price) => ({ id, who, day, item: `품목${id}`, spec: '', qty: 1, price, free: true, memo: '' });
const ids = () => store.data.rows.map(row => row.id);
let a, b;

beforeAll(() => vi.useFakeTimers({ toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());
beforeEach(() => {
  vi.setSystemTime(new Date('2026-12-22T10:00:00'));
  setMonth('');
  [a, b] = ['바다횟집', '가나카페'].map(newCustomer);
  store.change((data) => {
    data.me.close = 0;
    data.customers = [a, b];
    data.rows = [sale('1', a.id, '2026-12-20', 1000), sale('2', b.id, '2026-12-20', 2000), sale('3', a.id, '2026-12-21', 3000)];
  });
});

describe('보고 있는 달', () => {
  it('고른 달은 그날만 기억하고, 날이 바뀌면 이번 달로 돌아온다', () => {
    setMonth('2026-11');
    expect([month(), thisMonth()]).toEqual(['2026-11', '2026-12']);
    vi.setSystemTime(new Date('2027-01-02T09:00:00'));
    expect([month(), thisMonth()]).toEqual(['2027-01', '2027-01']);
  });

  it('25일에 마감하면 26일부터 다음 달이다', () => {
    store.change(data => (data.me.close = 25));
    expect(thisMonth()).toBe('2026-12');
    vi.setSystemTime(new Date('2026-12-26T09:00:00'));
    expect(month()).toBe('2027-01');
  });
});

describe('줄 고치기와 되돌리기', () => {
  it('새 줄은 끝에 넣고, 되돌리면 뺀다', () => {
    const undo = putRow(sale('4', a.id, '2026-12-22', 500));
    expect(ids()).toEqual(['1', '2', '3', '4']);
    undo();
    expect(ids()).toEqual(['1', '2', '3']);
  });

  it('고친 줄은 제자리에 있고, 되돌리면 앞의 값이 된다', () => {
    const undo = putRow({ ...store.data.rows[1], price: 9 });
    expect([ids(), sumOf(b.id).due]).toEqual([['1', '2', '3'], 9]);
    undo();
    expect(sumOf(b.id).due).toBe(2000);
  });

  it('지운 줄은 되돌리면 있던 자리로 간다', () => {
    const undo = dropRow(store.data.rows[1]);
    expect(ids()).toEqual(['1', '3']);
    undo();
    expect(ids()).toEqual(['1', '2', '3']);
  });
});

describe('거래처', () => {
  it('지우면 줄도 함께 지우고, 나중에 되살리면 모두 돌아온다. 두 번 되살려도 괜찮다', () => {
    const at = dropCustomer(a.id);
    expect([store.data.customers.length, ids()]).toEqual([1, ['2']]);
    putRow(sale('5', b.id, '2026-12-22', 1));
    reviveCustomer(at);
    reviveCustomer(at);
    expect([sumOf(a.id).due, ids(), store.olds]).toEqual([4000, ['2', '5', '1', '3'], []]);
  });

  it('지운 뒤에 그 거래처가 든 파일을 불러왔으면, 되살려도 겹치지 않는다', () => {
    const file = store.text();
    const at = dropCustomer(a.id);
    putRow(sale('5', b.id, '2026-12-22', 1));
    store.load(file);
    reviveCustomer(at);
    expect([store.data.customers.length, ids()]).toEqual([2, ['1', '2', '3']]);
  });

  it('이름 순서로 늘어놓고, 보낸 날은 달마다 적고 지운다', () => {
    expect(inOrder('2026-12').map(s => s.customer.name)).toEqual(['가나카페', '바다횟집']);
    markSent(a.id, '2026-11', { day: '2026-12-01', saved: false });
    markSent(a.id, '2026-12', { day: '2026-12-22', saved: true });
    markSent(a.id, '2026-11');
    expect(sumOf(a.id).customer.sent).toEqual({ '2026-12': { day: '2026-12-22', saved: true } });
  });
});
