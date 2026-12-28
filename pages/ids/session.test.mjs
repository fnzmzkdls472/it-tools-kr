// 파일을 읽고, 그 파일의 빈 칸에 결과를 적어 돌려준다. 번호는 모두 지어낸 것이다
import { Blob } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';
import { make, open } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { xls } from '../office/xls-write.js';
import { readFile } from '../ship/read.js';
import { fresh, session } from './session.js';

vi.stubGlobal('Blob', Blob);
const bytesOf = async parts => new Uint8Array(await new Blob(parts).arrayBuffer());
const text = list => new TextEncoder().encode(list.map(x => x.join(',')).join('\r\n'));
const ROWS = [['상호', '사업자등록번호'], ['별빛상사', '000-12-34560'], ['하늘공방', '000-12-34561']];
const plan = [{ sheet: 0, head: 0, cells: [[0, 2, '검사 결과'], [1, 2, '맞음'], [2, 2, '확인: 검사 숫자가 맞지 않습니다']] }];
const DONE = [['상호', '사업자등록번호', '검사 결과'], ['별빛상사', '000-12-34560', '맞음'], ['하늘공방', '000-12-34561', '확인: 검사 숫자가 맞지 않습니다']];

describe('결과 적기', () => {
  it('엑셀은 원래 파일에 적는다. 다른 시트와 모양, 식은 그대로다', async () => {
    const before = make({ 명단: { rows: [...ROWS, [null, null, null, { f: 'COUNTA(B2:B3)', v: 2 }]], head: '<cols><col min="1" max="1" width="30" customWidth="1"/></cols>' }, 다른것: { rows: [['그대로', 1]] } });
    const s = await session(before, { name: '명단.xlsx' });
    expect(s.info.type).toBe('xlsx');
    const made = await s.make({ plans: plan });
    expect(made.kept).toBe(true);
    const after = await bytesOf(made.parts);
    const again = await session(after, { name: '명단.xlsx' });
    expect(again.info.sheets[0].rows.slice(0, 3).map(x => x.slice(0, 3))).toEqual(DONE);
    expect(again.info.sheets[1].rows).toEqual([['그대로', 1]]);
    const read = zip => Array.from(openZip(zip).entries());
    const [names, more] = [before, after].map(zip => read(zip).map(([name]) => name));
    expect(more).toEqual(names);
    const sheet = new TextDecoder().decode(openZip(after).get('xl/worksheets/sheet1.xml').read());
    expect([sheet.includes('COUNTA(B2:B3)'), sheet.includes('width="30"')]).toEqual([true, true]);
  });

  it('번호가 든 칸도 작업자가 찾아서 보낸다. 칸이 많은 파일에서 화면이 멈추지 않는다', async () => {
    const { info } = await session(make({ 명단: { rows: ROWS } }), { name: '명단.xlsx' });
    const { found, others, tried } = structuredClone(info).found; // 작업자가 화면에 보낼 때처럼 베낀다
    expect([found.map(x => [x.sheet, x.col, x.kind, x.rows.length]), others, tried]).toEqual([[[0, 1, 'biz', 2]], [], new Set()]);
  });

  it('시트 둘에 함께 적는다', async () => {
    const s = await session(make({ 가: { rows: ROWS }, 나: { rows: ROWS } }), { name: '명단.xlsx' });
    const again = await session(await bytesOf((await s.make({ plans: [plan[0], { ...plan[0], sheet: 1 }] })).parts), { name: '명단.xlsx' });
    expect(again.info.sheets.map(x => x.rows)).toEqual([DONE, DONE]);
  });

  it('CSV와 붙여 넣은 표는 새 엑셀로 준다. 맨 앞의 0이 남는다', async () => {
    const rows = [['이름', '사업자번호'], ['별빛상사', '0001234560'], ['하늘공방', '0001234561']];
    const s = await session(text(rows), { name: '명단.csv' });
    expect(s.info.type).toBe('csv');
    const again = await session(await bytesOf((await s.make({ plans: plan })).parts), { name: '명단.xlsx' });
    expect(again.info.sheets[0].rows.map(x => x[1])).toEqual(['사업자번호', '0001234560', '0001234561']);
    const pasted = await session(await bytesOf((await fresh([{ name: '', rows }], plan)).parts), { name: '명단.xlsx' });
    expect(pasted.info.sheets[0].rows[1]).toEqual(['별빛상사', '0001234560', '맞음']);
  });

  it('옛 엑셀도 새 엑셀로 준다. 거기에는 숨긴 칸이 없으니 숨긴 자리를 건너뛰지 않는다', async () => {
    const bytes = xls([{ name: '명단', rows: ROWS, head: 0, wide: [18, 18] }]);
    const at = Array.from(bytes, (_, i) => i).filter(i => [0x7D, 0, 12, 0, 1, 0, 1, 0].every((x, k) => bytes[i + k] === x)); // 둘째 칸의 너비를 적은 곳
    expect(at).toHaveLength(1);
    bytes[at[0] + 12] |= 1;
    expect((await readFile(bytes, { name: '명단.xls' })).sheets[0].shut).toEqual([[2, 2]]);
    const s = await session(bytes, { name: '명단.xls' });
    expect([s.info.type, s.info.own, s.info.sheets[0].shut]).toEqual(['xls', false, []]);
  });

  it('CSV의 금액은 숫자로 옮긴다. 번호와 코드, 글이 섞인 칸은 글 그대로다', async () => {
    const rows = [['상호', '사업자번호', '공급가액', '거래처코드', '비고 금액'], ['별빛상사', '0001234560', '"1,200,000"', '0012', '100'], ['하늘공방', '0001234561', '-3500', '0013', '없음'], ['구름식품', '0008100009', '0', '0014', '']];
    const s = await session(text(rows), { name: '명단.csv' });
    const again = await session(await bytesOf((await s.make({ plans: [{ sheet: 0, head: 0, cells: [[0, 5, '검사 결과'], [1, 5, '맞음']] }] })).parts), { name: '명단.xlsx' });
    expect(again.info.sheets[0].rows.map(x => [1, 2, 3, 4].map(i => x[i] ?? ''))).toEqual([['사업자번호', '공급가액', '거래처코드', '비고 금액'], ['0001234560', 1200000, '0012', '100'], ['0001234561', -3500, '0013', '없음'], ['0008100009', 0, '0014', '']]);
  });

  it('원 표시가 붙은 금액, 쉼표를 찍은 칸, 0을 줄표로 적은 칸도 숫자로 옮긴다. 계좌번호와 날짜는 글 그대로다', async () => {
    const rows = [
      ['사업자번호', '배달료', '실지급액', '전월미수', '원천세(3.3%)', '출자좌수', '12월', '계좌번호', '급여통장', '매출일', '비고'],
      ['0001234560', '"312,000"', '"₩299,208"', '6171000', '"-10,296"', '100', '"3,300"', '110123000000', '110123000000', '20261226', '1'],
      ['0001234561', '0', '"\\ 1,000"', ' - ', '-2496', '0', '80', '110123000001', '110123000001', '20261201', '없음'],
    ];
    const s = await session(text(rows), { name: '정산.csv' });
    const again = await session(await bytesOf((await s.make({ plans: [{ sheet: 0, head: 0, cells: [[0, 11, '검사 결과'], [1, 11, '맞음']] }] })).parts), { name: '정산.xlsx' });
    expect(again.info.sheets[0].rows.slice(1).map(x => x.slice(1, 11))).toEqual([
      [312000, 299208, 6171000, -10296, 100, 3300, '110123000000', '110123000000', '20261226', '1'],
      [0, 1000, ' - ', -2496, 0, 80, '110123000001', '110123000001', '20261201', '없음'],
    ]);
  });

  it('번호가 없는 시트도 함께 옮기고, 숨긴 시트와 빈 시트는 옮기지 않는다', async () => {
    const sheets = [{ name: '명단', state: 'visible', rows: ROWS }, { name: '안내', state: 'visible', rows: [['분기마다 봅니다']] }, { name: '옛것', state: 'hidden', rows: ROWS }, { name: '빈것', state: 'visible', rows: [['', '']] }];
    const { info } = await session(await bytesOf((await fresh(sheets, plan)).parts), { name: '명단.xlsx' });
    expect(info.sheets.map(x => [x.name, x.rows.length])).toEqual([['명단', 3], ['안내', 1]]);
  });

  it('파일에 없던 줄에도 적는다', async () => {
    const s = await session(make({ 명단: { rows: [ROWS[0], [], ROWS[1]] } }), { name: '명단.xlsx' });
    const again = await session(await bytesOf((await s.make({ plans: [{ sheet: 0, head: 0, cells: [[0, 2, '검사 결과'], [1, 2, '비어 있음'], [2, 2, '맞음'], [4, 2, '비어 있음']] }] })).parts), { name: '명단.xlsx' });
    expect(again.info.sheets[0].rows.map(x => x[2] ?? '')).toEqual(['검사 결과', '비어 있음', '맞음', '', '비어 있음']);
  });

  it('원래 줄을 고치지 않는다', async () => {
    const sheets = [{ name: '명단', rows: ROWS.map(x => x.slice()) }];
    await fresh(sheets, plan);
    expect(sheets[0].rows).toEqual(ROWS);
  });
});

describe('읽지 못한 것', () => {
  it('까닭을 돌려준다', async () => {
    expect((await session(make({ 빈것: { rows: [] } }), { name: '빈것.xlsx' })).info.shut).toBeTruthy();
    expect((await session(new Uint8Array([1, 2, 3, 4]), { name: '사진.jpg' })).info.shut).toBeTruthy();
    const locked = open('orders-smart.xlsx');
    expect((await session(locked, { name: '주문.xlsx' })).info.shut).toBe('password');
    expect((await session(locked, { name: '주문.xlsx', password: '0' })).info.shut).toBe('wrong');
    const cut = make({ 명단: { rows: ROWS } }); // 받다가 끊긴 엑셀
    expect((await session(cut.slice(0, cut.length * 0.6), { name: '명단.xlsx' })).info.shut).toBe('torn');
  });
});
