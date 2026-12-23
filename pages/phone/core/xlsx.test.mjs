// 엑셀 파일이 제대로 묶이는지. 진짜 프로그램에서 열리는지는 LibreOffice 와 openpyxl 로 따로 본다
import { Blob as NodeBlob } from 'node:buffer';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sheets, unzip } from './read-xlsx.mjs';
import { TYPE, letter, serial, sheetNames, xlsx } from './xlsx.js';

beforeAll(() => {
  vi.stubGlobal('Blob', NodeBlob); // jsdom 의 Blob 은 내용을 읽지 못한다
});
const NOW = new Date(2027, 0, 8, 22, 10, 30);
const one = (rows, more) => xlsx([{ name: '표', cols: [10, 20], rows, ...more }], NOW);

describe('엑셀 파일', () => {
  it('엑셀이 찾는 파일이 모두 있고, 묶음이 어긋나지 않는다', async () => {
    const blob = one([{ cells: ['가'] }]);
    expect(blob.type).toBe(TYPE);
    expect(Object.keys(await unzip(blob))).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/worksheets/sheet1.xml', 'xl/styles.xml', 'xl/sharedStrings.xml']);
  });

  it('글, 숫자, 날짜, 식을 제 칸에 적는다', async () => {
    const [{ name, cells, nums }] = await sheets(one([
      { cells: ['보기상사 <본점> & "창고"', 12.5] },
      { h: 30, cells: [null, ['', { line: 'C4D3EA' }], [{ day: '2027-01-08' }, { num: 'yyyy-mm-dd' }], [{ f: 'SUM(B1:B1)&"<"', v: '12.5<' }, { bold: true }], { f: 'B1*2', v: 25 }] },
    ]));
    expect(name).toBe('표');
    expect(cells).toEqual({ A1: '보기상사 <본점> & "창고"', B1: 12.5, C2: 46395, D2: { f: 'SUM(B1:B1)&"<"', v: '12.5<' }, E2: { f: 'B1*2', v: 25 } });
    expect([nums.B1, nums.C2]).toEqual(['', 'yyyy-mm-dd']);
  });

  it('같은 글과 같은 모양은 한 번만 적는다', async () => {
    const look = { bold: true, fill: 'E9F0FB' };
    const files = await unzip(one(Array.from({ length: 50 }, () => ({ cells: [['출퇴근', look], ['출퇴근', { ...look }]] }))));
    expect(files['xl/sharedStrings.xml']).toContain('count="100" uniqueCount="1"');
    expect(files['xl/styles.xml']).toContain('<cellXfs count="2">');
  });

  it('엑셀이 열지 못하는 글자는 빼고, 줄바꿈과 빈칸은 지킨다', async () => {
    const [{ cells }] = await sheets(one([{ cells: ['가\u0000나\u0007다', ' 두 줄\n입니다 '] }]));
    expect(cells).toEqual({ A1: '가나다', B1: ' 두 줄\n입니다 ' });
  });

  it('붙박이 줄, 합친 칸, 쪽마다 찍을 줄, 가로 인쇄', async () => {
    const blob = xlsx([{ name: '첫째', cols: [10], rows: [{ cells: ['가'] }] }, { name: '김\'s 표', cols: [10], rows: [{ cells: ['나'] }], merges: ['A1:B1', 'A2:A3'], freeze: 2, repeat: [1, 2], wide: true }], NOW);
    const files = await unzip(blob);
    expect(files['xl/worksheets/sheet1.xml']).not.toMatch(/<pane|<mergeCells|landscape/);
    expect(files['xl/worksheets/sheet2.xml']).toContain('<mergeCells count="2"><mergeCell ref="A1:B1"/><mergeCell ref="A2:A3"/></mergeCells>');
    expect(files['xl/worksheets/sheet2.xml']).toContain('ySplit="2" topLeftCell="A3"');
    expect(files['xl/worksheets/sheet2.xml']).toContain('orientation="landscape"');
    expect(files['xl/workbook.xml']).toContain('localSheetId="1">\'김\'\'s 표\'!$1:$2</definedName>');
    expect((await sheets(blob)).map(({ name }) => name)).toEqual(['첫째', '김\'s 표']);
  });

  it('칸 이름과 날짜 번호', () => {
    expect([0, 25, 26, 51, 52, 701, 702].map(letter)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
    expect(['1900-03-01', '2026-12-31', '2027-01-01'].map(serial)).toEqual([61, 46387, 46388]);
  });

  it('시트 이름에 못 쓰는 글자를 빼고, 길이를 맞추고, 겹치지 않게 한다', () => {
    expect(sheetNames(['00가 0000', '12/31 [창고]: 끝?', '', '\'따옴표\'', '00가 0000', '가'.repeat(40)])).toEqual(['00가 0000', '12 31 창고 끝', '시트', '따옴표', '00가 0000 2', '가'.repeat(27)]);
  });
});
