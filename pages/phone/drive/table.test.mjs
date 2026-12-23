// 엑셀로 보내는 운행기록부. 식이 가리키는 칸과, 적어 둔 값이 맞는지
import { Blob as NodeBlob } from 'node:buffer';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sheets } from '../core/read-xlsx.mjs';
import { example } from './example.js';
import { rowsOf, sumOf } from './model.js';
import { workbook } from './table.js';

beforeAll(() => {
  vi.stubGlobal('Blob', NodeBlob);
});
const [car] = example.cars;
const book = (data, range, one = car) => sheets(workbook(data, one, range, new Date(2027, 0, 31, 18, 0)));
const trip = (day, from, to, more) => ({ id: day, car: car.id, day, wrote: 0, who: '김하늘', from, to, go: 0, work: to - from, by: 'odo', memo: '', ...more });

describe('엑셀 운행기록부', () => {
  it('한 달이면 시트가 하나다. 운행마다 한 줄이고 맨 아래에 합계가 있다', async () => {
    const list = await book(example, '2027-01');
    const [{ name, cells, nums }] = list;
    const rows = rowsOf(example, car.id, '2027-01');
    const sum = sumOf(rows);
    expect([list.length, name, cells.A1]).toEqual([1, '00가 0000', '업무용승용차 운행기록부']);
    expect([cells.B3, cells.E3, cells.H3, cells.B4, cells.E4]).toEqual(['2027. 1. 1. ~ 1. 31.', '보기상사', '000-00-00000', car.kind, '00가 0000']);
    expect(cells.H4).toEqual({ f: 'IF(E35=0,0,(F35+G35)/E35)', v: sum.use / sum.all });
    expect([cells.A8, cells.B8, cells.C8, cells.D8, cells.E8, cells.F8, cells.G8, cells.H8]).toEqual([46391, '김하늘', 45120, 45144, { f: 'D8-C8', v: 24 }, 24, 0, '출퇴근']);
    expect([cells.E35, cells.F35, cells.G35]).toEqual([{ f: 'SUM(E8:E34)', v: sum.all }, { f: 'SUM(F8:F34)', v: sum.go }, { f: 'SUM(G8:G34)', v: sum.work }]);
    expect([cells.C37, cells.C38, cells.C39]).toEqual([{ f: 'E35', v: sum.all }, { f: 'F35+G35', v: sum.use }, { f: 'IF(C37=0,0,C38/C37)', v: sum.use / sum.all }]);
    expect([nums.C8, nums.F8, nums.H4]).toEqual(['#,##0', '#,##0;-#,##0;', '0.0%']); // 소수가 없으면 점을 보이지 않는다
  });

  it('여러 달이면 달마다 더한 시트가 붙는다. 운행이 없는 달은 넣지 않는다', async () => {
    const data = { ...example, trips: [trip('2027-01-05', 100, 138.5), trip('2027-03-02', 138.5, 200), trip('2027-03-31', 200, 260, { work: 0, go: 40 })] };
    const [log, months] = await book(data, '2027');
    expect([log.nums.C8, months.name, months.cells.A1]).toEqual(['#,##0.0', '달마다 합계', `${car.plate} ${car.kind} 달마다 합계`]);
    expect([months.cells.A4, months.cells.A5, months.cells.A6]).toEqual([46388, 46447, '합계']);
    expect(months.cells.B5).toEqual({ f: 'SUMIFS(\'00가 0000\'!$E$8:$E$10,\'00가 0000\'!$A$8:$A$10,">="&A5,\'00가 0000\'!$A$8:$A$10,"<"&EDATE(A5,1))', v: 121.5 });
    expect([months.cells.C5.v, months.cells.D5.v, months.cells.E5]).toEqual([40, 61.5, { f: 'C5+D5', v: 101.5 }]);
    expect(months.cells.B6).toEqual({ f: 'SUM(B4:B5)', v: 160 });
  });

  it('차 번호에 따옴표나 못 쓰는 글자가 있어도 식이 제 시트를 가리킨다', async () => {
    const odd = { ...car, plate: '김\'s [트럭]' };
    const [log, months] = await book({ ...example, trips: [trip('2027-01-05', 0, 10), trip('2027-02-05', 10, 20)] }, '2027', odd);
    expect(log.name).toBe('김\'s 트럭');
    expect(months.cells.B4.f).toContain('SUMIFS(\'김\'\'s 트럭\'!$E$8:$E$9,');
  });
});
