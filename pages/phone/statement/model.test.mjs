import { describe, expect, it, vi } from 'vitest';
import demo from '../../demo.json';
import { moveDay } from '../core/day.js';
import { example } from './example.js';
import { already, amounts, clean, empty, knownItems, lastTime, monthOf, newId, period, sums } from './model.js';

const out = { vat: 'out', up: false };
const shop = { id: 'a', name: '가나카페', first: 0 };
const sale = (day, qty, price, more = {}) => ({ id: `${day}${qty}`, who: 'a', day, item: '원두', spec: '', qty, price, free: false, memo: '', ...more });
const paid = (day, got) => ({ id: `p${day}${got}`, who: 'a', day, got, memo: '' });
const make = (rows, me = {}, first = 0) => ({ ...empty(), me: { ...empty().me, ...me }, customers: [{ ...shop, first }], rows });

describe('엑셀 예시와 같은 숫자', () => {
  const all = sums(example, example.month);
  it.each(demo.customers.map((c, i) => [c.name, c, `${i}`]))('%s', (_, c, id) => {
    const s = all.get(id);
    expect(s.sales.map(row => [row.day.slice(5), row.qty, row.price, row.supply, row.tax])).toEqual(c.lines.map(l => [l.d, l.q, l.p, l.s, l.t]));
    expect({ supply: s.supply, tax: s.tax, total: s.total, before: s.before, paid: s.paid, due: s.due })
      .toEqual({ supply: c.supply, tax: c.tax, total: c.total, before: c.before, paid: c.paid, due: c.due });
  });
});

describe('엑셀 빈 파일과 같은 처음 값', () => {
  it('별도, 반올림, 말일 마감이고 여섯 줄의 합계가 엑셀과 같다', () => {
    const { vat, up, close } = empty().me;
    expect({ vat, up, close }).toEqual({ vat: 'out', up: true, close: 0 });
    const rows = [[2.35, 12900], [1.7, 8950], [3, 2155], [0.85, 23900], [4.2, 6780], [7, 1235]].map(([qty, price], i) => sale(`2026-12-0${i + 1}`, qty, price));
    expect(sums(make(rows), '2026-12').get('a').total).toBe(120377); // 엑셀판을 계산한 값. 버림이면 120,371 이다
  });
});

describe('줄 금액', () => {
  it('소수 수량', () => {
    expect(amounts({ qty: 0.5, price: 13333 }, out)).toEqual({ supply: 6667, tax: 666, total: 7333 });
    expect(amounts({ qty: 1.005, price: 1000 }, out).supply).toBe(1005);
  });

  it('반품은 부호만 다르고 크기가 같다', () => {
    for (const vat of ['out', 'in', 'none']) {
      for (const up of [false, true]) {
        const [a, b] = [2.5, -2.5].map(qty => amounts({ qty, price: 12345 }, { vat, up }));
        expect([b.supply, b.tax, b.total].map(x => 0 - x)).toEqual([a.supply, a.tax, a.total]);
      }
    }
  });
});

describe('기간', () => {
  it('말일 마감', () => {
    expect(period('2026-12', 0)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(period('2028-02', 0)).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthOf('2026-12-31', 0)).toBe('2026-12');
  });

  it('25일 마감', () => {
    expect(period('2026-12', 25)).toEqual({ from: '2026-11-26', to: '2026-12-25' });
    expect(period('2027-01', 25)).toEqual({ from: '2026-12-26', to: '2027-01-25' });
    expect(['2026-12-25', '2026-12-26', '2026-11-26'].map(day => monthOf(day, 25))).toEqual(['2026-12', '2027-01', '2026-12']);
  });

  it('28일 마감에서 2월 다음 달은 3월 1일부터다', () => {
    expect(period('2027-03', 28)).toEqual({ from: '2027-03-01', to: '2027-03-28' });
  });

  it('어떤 날이든 그날이 든 달의 기간 안에 있다', () => {
    for (let close = 0; close <= 28; close++) {
      for (let day = '2026-12-01'; day < '2028-03-05'; day = moveDay(day, 1)) {
        const { from, to } = period(monthOf(day, close), close);
        expect(from <= day && day <= to, `${day} ${close}`).toBe(true);
      }
    }
  });
});

describe('한 달 합계', () => {
  it('전에 못 받은 돈을 넘기고 받은 돈을 뺀다', () => {
    const data = make([sale('2026-10-05', 1, 1000), paid('2026-11-03', 500), sale('2026-11-30', 2, 1000), sale('2026-12-01', 3, 1000), paid('2026-12-31', 700), sale('2027-01-01', 9, 9000)], {}, 10000);
    const s = sums(data, '2026-12').get('a');
    expect([s.before, s.total, s.paid, s.due]).toEqual([10000 + 1100 - 500 + 2200, 3300, 700, 15400]);
    expect(sums(data, '2027-01').get('a').before).toBe(s.due);
  });

  it('25일 마감이면 26일은 다음 달이다', () => {
    const data = make([sale('2026-11-25', 1, 100), sale('2026-11-26', 1, 1000), sale('2026-12-25', 1, 1000), sale('2026-12-26', 1, 10000)], { close: 25, vat: 'none' });
    const s = sums(data, '2026-12').get('a');
    expect([s.before, s.total, s.sales.length]).toEqual([100, 2000, 2]);
  });

  it('날짜순으로 늘어놓고, 같은 날은 적은 순서대로 둔다', () => {
    const data = make([sale('2026-12-09', 1, 1), sale('2026-12-02', 2, 1), sale('2026-12-09', 3, 1), sale('2026-12-01', 4, 1)]);
    expect(sums(data, '2026-12').get('a').sales.map(row => row.qty)).toEqual([4, 2, 1, 3]);
  });

  it('더 받았으면 0 보다 작다', () => {
    expect(sums(make([sale('2026-12-01', 1, 1000), paid('2026-12-02', 5000)]), '2026-12').get('a').due).toBe(-3900);
  });

  it('기간이 끝난 뒤에 받은 돈은, 그때까지 못 받은 돈을 갚은 만큼 뺀다', () => {
    const rows = [sale('2026-12-10', 1, 1000), paid('2026-12-20', 100), sale('2027-01-03', 5, 1000)];
    const late = (...more) => {
      const s = sums(make([...rows, ...more]), '2026-12').get('a');
      return [s.late, s.due, s.after.map(row => [row.day, row.used])];
    };
    expect(late()).toEqual([0, 1000, []]);
    expect(late(paid('2027-01-05', 400))).toEqual([400, 600, [['2027-01-05', 400]]]);
    // 먼저 받은 것부터 쓰고, 다 갚고 남는 돈은 다음 달 몫이다
    expect(late(paid('2027-02-02', 700), paid('2027-01-05', 800))).toEqual([1000, 0, [['2027-01-05', 800], ['2027-02-02', 200]]]);
    expect(late(paid('2027-01-05', 9000), paid('2027-01-06', 9000))).toEqual([1000, 0, [['2027-01-05', 1000]]]);
    // 돌려준 돈이 있으면 그만큼 다시 받을 돈이 된다
    expect(late(paid('2027-01-05', 600), paid('2027-01-06', -100))).toEqual([500, 500, [['2027-01-05', 600], ['2027-01-06', -100]]]);
    // 다음 달에서는 전에 못 받은 돈에서 이번 달에 받은 돈을 뺀다
    const next = sums(make([...rows, paid('2027-01-05', 400)]), '2027-01').get('a');
    expect([next.before, next.paid, next.late, next.due]).toEqual([1000, 400, 0, 6100]);
  });

  it('더 받아 둔 돈이 있으면 뒤에 받은 돈을 더하지 않는다', () => {
    const s = sums(make([sale('2026-12-01', 1, 1000), paid('2026-12-02', 5000), paid('2027-01-02', 300)]), '2026-12').get('a');
    expect([s.late, s.due]).toEqual([0, -3900]);
  });

  it('면세 금액을 따로 센다', () => {
    const s = sums(make([sale('2026-12-01', 1, 1000), sale('2026-12-01', 2, 500, { free: true })]), '2026-12').get('a');
    expect([s.supply, s.free, s.tax]).toEqual([2000, 1000, 100]);
  });
});

describe('전에 적은 것 다시 쓰기', () => {
  const data = {
    ...empty(),
    customers: [shop, { ...shop, id: 'b' }],
    rows: [sale('2026-12-01', 5, 19000), sale('2026-12-05', 6, 20000), sale('2026-12-03', 2, 2700, { item: '우유', free: true }), sale('2026-12-09', 1, 18000, { who: 'b' }), sale('2026-12-09', 1, 4200, { who: 'b', item: '종이컵' })],
  };

  it('이 거래처에 요즘 쓴 품목이 먼저이고, 단가는 이 거래처에 마지막으로 쓴 것이다', () => {
    expect(knownItems(data, 'a').map(row => [row.item, row.price])).toEqual([['원두', 20000], ['우유', 2700], ['종이컵', 4200]]);
    expect(knownItems(data, 'b').map(row => [row.item, row.price])).toEqual([['종이컵', 4200], ['원두', 18000], ['우유', 2700]]);
  });

  it('지난번 납품은 그날보다 앞선 마지막 날의 것이다. 그날 이미 적은 것이 있어도 나온다', () => {
    expect(lastTime(data, 'a', '2026-12-20').map(row => row.qty)).toEqual([6]);
    expect(lastTime(data, 'a', '2026-12-05').map(row => row.item)).toEqual(['우유']);
    expect(lastTime(data, 'a', '2026-12-01')).toEqual([]);
    expect(lastTime(make([sale('2026-12-01', 5, 100), sale('2026-12-02', -1, 100)]), 'a', '2026-12-09').map(row => row.qty)).toEqual([5]);
  });
});

it('그날 이미 적은 품목인지 규격까지 본다', () => {
  const data = make([sale('2026-12-05', 1, 100, { spec: '1kg' }), paid('2026-12-06', 100)]);
  const is = (item, spec, day) => already(data, { who: 'a', item, spec }, day);
  expect([is('원두', '1kg', '2026-12-05'), is('원두', '', '2026-12-05'), is('원두', '1kg', '2026-12-06')]).toEqual([true, false, false]);
});

it('한꺼번에 많이 만들어도 번호가 겹치지 않는다', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  expect(new Set(Array.from({ length: 1000 }, newId)).size).toBe(1000);
  random.mockRestore();
});

describe('clean', () => {
  it('제대로 된 자료는 그대로 돌려준다', () => {
    const data = { ...make([sale('2026-12-01', -0.5, 1000), paid('2026-12-02', 5000)], { name: '예시상회', vat: 'in', close: 25 }), customers: [{ id: 'a', name: '가나카페', owner: '', number: '', address: '', trade: '', goods: '', phone: '', first: 100, sent: { '2026-12': { day: '2026-12-31', saved: false }, '2027-01': { day: '2027-02-01', saved: true } } }] };
    expect(clean(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('빠진 것은 처음 값으로 채우고 이상한 것은 뺀다', () => {
    expect(clean({})).toEqual(empty());
    const got = clean({
      me: { name: 3, vat: 'x', close: 31, photo: 'javascript:1' },
      customers: [{ id: 'a', name: '가'.repeat(99), first: '9', sent: { '2026-12': '어제', '12': { day: '2026-12-31' }, '2026-11': { day: '2026-11-30' } } }, { id: 'b', sent: 'x' }, null],
      rows: [{ who: 'a', day: '2026-12-01', got: 5 }, { who: 'z', day: '2026-12-01', got: 5 }, { who: 'a', day: '12/1', got: 5 }, 7],
    });
    expect(got.me).toEqual(empty().me);
    expect([got.customers.length, got.customers[0].name.length, got.customers[0].first, got.rows.length]).toEqual([2, 40, 0, 1]);
    expect(got.customers[1].name).toBe('이름 없음'); // 이름이 없어도 적은 줄이 딸려 있을 수 있어 버리지 않는다
    expect(got.customers.map(c => c.sent)).toEqual([{ '2026-11': { day: '2026-11-30', saved: false } }, {}]);
  });
});
