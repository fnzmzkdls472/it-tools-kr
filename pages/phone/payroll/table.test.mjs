// 엑셀로 보내는 급여대장. 식을 하나씩 셈해서 적어 둔 값과 같은지, 식이 제 줄을 가리키는지 본다
import { Blob as NodeBlob } from 'node:buffer';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sheets } from '../core/read-xlsx.mjs';
import { MADE, WHEN, example } from './example.js';
import { clean, monthOf, newPerson, newTerms } from './model.js';
import { workbook } from './table.js';

beforeAll(() => {
  vi.stubGlobal('Blob', NodeBlob);
});
const book = (data = example, when = WHEN) => sheets(workbook(data, when, MADE, new Date(2027, 1, 8, 18, 0)));
const hours = (...list) => list.map(x => x * 60);

// 이 파일에 쓰는 식만 셈한다: SUM(A1:B2), A1-B1, COUNTIF(범위,칸), SUMIF(범위,칸,범위)
function solve(cells, f) {
  const plain = f.replace(/\$/g, '');
  const at = key => (typeof cells[key] === 'object' ? solve(cells, cells[key].f) : cells[key]);
  const column = name => [...name].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  const name = n => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);
  const range = (text) => {
    const [, a, b, c, d] = text.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    return Array.from({ length: d - b + 1 }, (_, y) => Array.from({ length: column(c) - column(a) + 1 }, (_, x) => `${name(column(a) + x)}${Number(b) + y}`)).flat();
  };
  const sum = list => list.reduce((x, y) => x + (Number(y) || 0), 0);
  const [, what, inside] = plain.match(/^(SUM|COUNTIF|SUMIF)\((.*)\)$/) ?? [];
  if (!what) {
    const [a, b] = plain.split('-');
    return at(a) - at(b);
  }
  const [first, key, last] = inside.split(',');
  return what === 'SUM'
    ? sum(range(first).map(at))
    : what === 'COUNTIF'
      ? range(first).filter(x => at(x) === at(key)).length
      : sum(range(last).map((x, i) => (at(range(first)[i]) === at(key) ? at(x) : 0)));
}
const wrong = cells => Object.entries(cells).filter(([, x]) => typeof x === 'object' && Math.abs(solve(cells, x.f) - x.v) > 1e-9).map(([key, x]) => [key, x.f, x.v, solve(cells, x.f)]);

const many = clean({
  shop: '보기카페',
  rules: [{ from: '2026-12', five: true, split: 6 }],
  people: [
    newPerson({ id: 'a', name: '정바다', marks: { '2027-01-06': { kind: 'work', minutes: 300 }, '2027-01-12': { kind: 'gone' }, '2027-01-14': { kind: 'off' }, '2027-01-19': { kind: 'work', minutes: 540 } }, terms: [{ ...newTerms('2026-12'), pay: 10700, hours: hours(0, 5, 0, 5, 0, 5, 0) }] }),
    newPerson({ id: 'b', name: '이하늘', terms: [{ ...newTerms('2026-12'), way: 'month', pay: 2500000, meal: 250000, hours: hours(8, 8, 8, 8, 8, 0, 0) }] }),
    newPerson({ id: 'c', name: '박구름', terms: [{ ...newTerms('2026-12'), pay: 12000, hours: hours(0, 0, 0, 0, 0, 6, 6), cut: 'free' }] }),
    newPerson({ id: 'd', name: '최나무', terms: [{ ...newTerms('2026-12'), way: 'sum', pay: 0, cut: 'job' }] }),
  ],
  months: { '2027-01': { payday: '', who: { a: { night: 90, more: [{ what: '명절 떡값', won: 50000 }] }, c: { less: [{ what: '미리 준 돈', won: 100000 }] }, d: { sum: 1234560 } } } },
});

describe('엑셀 급여대장', () => {
  it('이름이 길면 이름 칸을 넓힌다. 옆 칸에 가려지지 않아야 한다', async () => {
    const widths = async (name) => {
      const list = await book(clean({ ...example, people: example.people.map((x, i) => (i ? x : { ...x, name })) }));
      return list.map(({ doc }) => Number(doc.querySelector('cols col').getAttribute('width')));
    };
    expect(await widths('정바다')).toEqual([18, 18]);
    expect(await widths('나'.repeat(20))).toEqual([41, 41]);
    expect(await widths('NGUYEN THI THANH HOA')).toEqual([31, 31]);
  });

  it('한 분이 한 줄이고, 없는 항목은 칸을 만들지 않는다', async () => {
    const [{ name, cells, nums }, days] = await book();
    expect([name, days.name]).toEqual(['2027년 1월 급여대장', '날마다 일한 시간']);
    expect([cells.A1, cells.A2]).toEqual(['2027년 1월 급여대장', '보기카페, 급여 주는 날 2027년 2월 10일, 2027년 2월 8일에 만듦']);
    const heads = 'ABCDEFGHIJKLMNOPQRSTUV'.split('').map(x => cells[`${x}5`] || cells[`${x}4`]).filter(Boolean);
    expect(heads.map(x => x.replaceAll('\u00A0', ' '))).toEqual(['이름', '소득 종류', '시급·월급', '일한 날', '일한 시간', '기본급 (월급)', '주휴수당', '식대', '지급액 계', '국민연금', '건강보험', '장기요양보험', '고용보험', '소득세', '지방소득세', '공제액 계', '실지급액', '사장님이 낼 보험료']);
    expect(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(x => cells[`${x}6`])).toEqual(['정바다', '근로소득', 10700, 13, 65 / 24, 695500, 160500, 0]);
    expect(cells.I6).toEqual({ f: 'SUM(F6:H6)', v: 856000 });
    expect(cells.P6).toEqual({ f: 'SUM(J6:O6)', v: 84620 });
    expect(cells.Q6).toEqual({ f: 'I6-P6', v: 771380 });
    expect([nums.C6, nums.E6, nums.Q9]).toEqual(['#,##0;-#,##0;', '[h]:mm;;', '#,##0;-#,##0;0']);
    expect([cells.A9, cells.Q9.f]).toEqual(['합계 3명', 'SUM(Q6:Q8)']);
    expect([cells.A11, cells.A12, cells.B12, cells.C12]).toEqual(['소득 종류', '근로소득', { f: 'COUNTIF($B$6:$B$8,$A12)', v: 3 }, { f: 'SUMIF($B$6:$B$8,$A12,I$6:I$8)', v: monthOf(example, WHEN).gross }]);
  });

  it('여러 가지가 섞인 달에도 모든 식이 적어 둔 값과 같다', async () => {
    const [main, days] = await book(many);
    expect([wrong(main.cells), wrong(days.cells)]).toEqual([[], []]);
    const all = monthOf(many, WHEN);
    const { cells } = main;
    expect(['연장', '야간'].map(x => Object.values(cells).includes(x))).toEqual([true, true]);
    expect(Object.values(cells).includes('휴일')).toBe(false); // 휴일에 일한 분이 없다
    const [net, boss] = ['실지급액', '사장님이 낼 보험료'].map(x => Object.keys(cells).find(key => cells[key] === x).replace(/\d+/, ''));
    expect([cells[`${net}10`].v, cells[`${boss}10`].v]).toEqual([all.net, all.boss]);
    expect([cells.A13, cells.B13.v, cells.C13.v, cells.D13.v, cells.A14, cells.B14.v, cells.C14.v, cells.D14.v]).toEqual(['근로소득', 3, all.kinds[0].gross, all.kinds[0].tax, '사업소득(프리랜서)', 1, all.kinds[1].gross, all.kinds[1].tax]);
    expect(days.cells.A7).toBeUndefined(); // 금액을 직접 적는 분은 일한 시간이 없다
    expect([days.cells.G4, days.cells.M4, days.cells.O4, days.cells.T4, days.cells.AG4.v]).toEqual([5 / 24, '결근', '쉼', 9 / 24, 64 / 24]);
    expect([days.cells.B3, days.cells.B5]).toEqual(['1\n금', '유급']); // 5명 이상이면 새해 첫날은 쉬고 돈을 준다
  });

  it('연말정산을 넣은 분이 있으면 칸이 생기고, 소득 종류마다 더한 표에는 넣지 않았다고 적는다', async () => {
    const sky = settle => clean({ ...many, people: many.people.map(x => (x.id === 'b' ? { ...x, first: '2024-03-04', last: '2027-01-31', quit: { settle } } : x)) });
    const [{ cells }] = await book(sky(true));
    const column = name => Object.keys(cells).find(key => cells[key] === name)?.replace(/\d+/, '');
    expect(wrong(cells)).toEqual([]);
    expect(['연말정산 소득세', '연말정산 지방소득세'].map(x => cells[`${column(x)}7`])).toEqual([-37310, -3730]); // 식대 가운데 5만 원에는 세금이 붙는다. 한 달치 급여라 뗀 세금을 모두 돌려준다
    expect(cells[`${column('실지급액')}7`].v).toBe(monthOf(many, WHEN).rows[1].now.net + 41040);
    const words = '소득 종류마다 더한 소득세와 지방소득세에는 연말정산으로 돌려주거나 더 뗀 세금(이하늘 -41,040원)을 넣지 않았습니다.';
    expect(Object.values(cells)).toContain(words);
    const [{ cells: plain }] = await book(sky({ tax: 0, local: 0 }));
    expect(Object.values(plain).filter(x => /연말정산/.test(x))).toEqual([]);
  });

  it('모두 떼는 돈이 없고 금액만 적는 가게는 시트가 하나다', async () => {
    const data = clean({ people: [newPerson({ id: 'd', name: '최나무', terms: [{ ...newTerms('2026-12'), way: 'sum', pay: 0, cut: 'none' }] })], months: { '2027-01': { who: { d: { sum: 500000 } } } } });
    const list = await book(data);
    const [{ cells }] = list;
    expect([list.length, wrong(cells), cells.A2]).toEqual([1, [], '급여 주는 날 2027년 2월 10일, 2027년 2월 8일에 만듦']);
    expect(Object.entries(cells).filter(([key]) => /^[A-Z]+6$/.test(key)).map(([, x]) => x.v ?? x)).toEqual(['최나무', '근로소득', 0, 500000, 500000, 0, 500000, 0]);
  });

  it('스무 분이어도 식이 맞는다', async () => {
    const data = clean({ ...many, people: Array.from({ length: 20 }, (_, i) => ({ ...many.people[i % 3], id: `x${i}`, name: `직원${i}` })) });
    const [main, days] = await book(data, '2027-02');
    expect([wrong(main.cells), wrong(days.cells)]).toEqual([[], []]);
    expect([main.cells.A26, days.cells.AD4.f]).toEqual(['합계 20명', 'SUM(B4:AC4)']);
  });
});
