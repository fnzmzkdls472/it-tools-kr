// @vitest-environment node
// 새 파일로 적기(.xlsx, .xls, CSV)와 쇼핑몰에 한꺼번에 올리는 양식
import { describe, expect, it } from 'vitest';
import { join, read } from '../mask/try.mjs';
import { openOle } from '../office/ole.js';
import { readXls } from '../office/xls.js';
import { read as letters } from '../rescue/letters.js';
import { csv, sheetFile, widths } from './out.js';
import { tableOf } from './table.js';
import { fillUpload, smartForm, uploadOf } from './upload.js';

const ROWS = [['받는 분', '번호', '수량'], ['홍길동', '0012', 2], ['이두리, "동생"', '', 1]];
const bytes = made => join(made.parts);

describe('새 파일', () => {
  it('새 엑셀: 글로 적은 번호의 0이 남고, 줄과 칸을 얼려 두지 않는다', async () => {
    const { value, book } = await read(bytes(await sheetFile({ sheet: '접수', rows: ROWS })));
    expect(book.sheets[0].name).toBe('접수');
    expect([value('A3'), value('B2'), value('C2')]).toEqual(['이두리, "동생"', '0012', 2]);
  });

  it('옛 엑셀: 들어가지 않으면 만들지 않는다', async () => {
    const [{ name, rows }] = readXls(openOle(bytes(await sheetFile({ sheet: '접수', rows: ROWS, type: 'xls' })))).sheets;
    expect([name, rows[1]]).toEqual(['접수', ['홍길동', '0012', 2]]);
    expect(await sheetFile({ sheet: '접수', rows: Array.from({ length: 65537 }, () => ['가']), type: 'xls' })).toBeUndefined();
    expect(await sheetFile({ sheet: '접수', rows: [Array.from({ length: 257 }, () => '가')], type: 'xls' })).toBeUndefined();
  });

  it('CSV: 받은 방식 그대로 적고, 옛 방식에 없는 글자를 센다', async () => {
    const want = '받는 분,번호,수량\r\n홍길동,0012,2\r\n"이두리, ""동생""",,1\r\n';
    expect(letters(bytes(csv(ROWS)))).toMatchObject({ text: want, code: 'utf-8', bom: true });
    expect(letters(bytes(csv(ROWS, { bom: false })))).toMatchObject({ text: want, bom: false });
    expect(letters(bytes(await sheetFile({ rows: ROWS, type: 'csv', csv: { code: 'cp949' } })))).toMatchObject({ text: want, code: 'cp949' });
    expect(csv([['홍길동 😊']], { code: 'cp949' }).lost).toBeGreaterThan(0);
    expect(letters(bytes(csv(ROWS, { sign: '\t' }))).text).toBe('받는 분\t번호\t수량\r\n홍길동\t0012\t2\r\n"이두리, ""동생"""\t\t1\r\n');
  });

  it('칸의 넓이는 글에 맞추되 너무 넓히지 않는다', () => {
    expect(widths([['가', '긴 이름이 든 칸', '가'.repeat(80)], ['123456789']])).toEqual([9, 15, 44]);
    expect(widths([])).toEqual([6]);
  });
});

describe('쇼핑몰에 올리는 양식', () => {
  const LINE = { no: '2026122499', order: '20261224', name: '홍길동', way: '', courier: '', item: '귤', option: '로얄과', qty: 2, code: 'M1' };
  const form = (rows, how) => uploadOf(tableOf([{ name: '양식', state: 'visible', rows }]), how);

  it('스마트스토어의 네 칸', () => {
    expect(fillUpload(smartForm(), [{ line: LINE, track: '568012340001' }], { courier: 'CJ대한통운' })).toEqual([['상품주문번호', '배송방법', '택배사', '송장번호'], ['2026122499', '택배,등기,소포', 'CJ대한통운', '568012340001']]);
    expect(smartForm()).toMatchObject({ type: 'xls', sheet: '발송처리' });
  });

  it('넣은 양식의 칸 차례를 따르고, 늘 같은 말은 본보기 줄에서 배운다', () => {
    const one = form([['송장번호', '배송방법', '상품주문번호', '택배사', '발송 구분', '수령인'], ['123412341234', '택배', '1', '한진택배', '일반', '김하나'], ['123412341235', '택배', '2', '한진택배', '일반', '이둘']], { type: 'xls' });
    expect(one).toMatchObject({ type: 'xls', sheet: '양식' });
    expect(fillUpload(one, [{ line: LINE, track: '568012340001' }], { courier: 'CJ대한통운' })[1]).toEqual(['568012340001', '택배', '2026122499', 'CJ대한통운', '일반', '홍길동']);
    expect(JSON.stringify(one)).not.toMatch(/김하나|이둘/);
  });

  it('주문 파일에 적힌 배송방법과 택배사가 있으면 그것을 쓴다', () => {
    const line = { ...LINE, way: '직접전달', courier: '한진택배' };
    expect(fillUpload(form([['상품주문번호', '배송방법', '택배사', '송장번호']]), [{ line, track: '1' }])[1]).toEqual(['2026122499', '직접전달', '한진택배', '1']);
  });
});
