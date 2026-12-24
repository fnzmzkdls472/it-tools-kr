// @vitest-environment node
// 엑셀이 아닌 프로그램이 만든 파일을 바르게 여는지. 검사, 가리기, 살리기가 모두 이것으로 연다
import { describe, expect, it } from 'vitest';
import { cover } from '../mask/try.mjs';
import { edit, whole } from '../rescue/try.mjs';
import { EMPTY, NUMBER, TEXT, openBook } from './book.js';
import { inspect } from './inspect.js';
import { words } from './words.js';

const LIST = { 명단: { rows: [['이름', '전화', '금액'], ['홍길동', '010-1234-5678', 1000], ['김예시', '010-2345-6789', 2000], ['합계', null, { f: 'SUM(C2:C3)', v: 3000 }]] } };
const PARTS = ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels'];

describe('목록에 앞이름이 붙은 파일', () => {
  // 옛 파이썬 도구는 <Relationships> 를 <ns0:Relationships> 로 적는다. 엑셀은 그대로 연다
  const prefix = xml => xml.replace(/xmlns=/, 'xmlns:ns0=').replace(/<(\/?)(\w+)/g, '<$1ns0:$2');

  it('시트를 찾아 읽고, 가리기도 그대로 된다', async () => {
    const odd = await edit(whole(LIST), Object.fromEntries(PARTS.map(name => [name, prefix])));
    const book = await openBook(odd);
    expect(book.sheets.map(x => [x.name, x.value.length])).toEqual([['명단', 11]]);
    const { info, value, inside } = await cover(odd);
    expect(info.groups.map(x => [x.title, x.count])).toEqual([['이름', 2], ['전화', 2]]);
    expect(value('A2')).toBe('김가나');
    expect(inside).not.toMatch(/홍길동|010-1234-5678/);
  });
});

describe('시트가 빠진 파일', () => {
  it('다 본 것처럼 하지 않고, 살리는 쪽으로 보낸다', async () => {
    const torn = await edit(whole({ ...LIST, 지난해: { rows: [['가', 1]] } }), {}, ['xl/worksheets/sheet2.xml']);
    await expect(openBook(torn)).rejects.toThrow('torn');
    await expect(cover(torn)).rejects.toThrow('torn');
  });
});

describe('한 번도 계산하지 않은 파일', () => {
  // 파이썬(openpyxl)은 식 뒤에 빈 <v></v> 를 적는다. 0 이 아니라 아직 모르는 것이다
  const never = async () => edit(whole(LIST), { 'xl/worksheets/sheet1.xml': xml => xml.replace('<v>3000</v>', '<v></v>') });

  it('빈 값을 0 으로 읽지 않는다', async () => {
    const [sheet] = (await openBook(await never())).sheets;
    const at = sheet.formula.findIndex(x => x >= 0);
    expect([sheet.kind[at], sheet.value[at], sheet.waiting]).toEqual([EMPTY, '', 1]);
    expect((await openBook(whole(LIST))).sheets[0].waiting).toBe(0);
  });

  it('값은 못 보았다고 말하고, 합계가 틀렸다고 하지 않는다', async () => {
    const report = await inspect(await never());
    expect(report.waiting).toBe(true);
    expect(words(report).map(x => x.id)).not.toEqual(expect.arrayContaining(['differs']));
  });

  it('빈 글자가 나온 식과 숫자 0 은 그대로 읽는다', async () => {
    const both = await edit(whole({ 장부: { rows: [[{ f: 'IF(1=2,1,"")', v: '' }, { f: '1-1', v: 0 }]] } }), { 'xl/worksheets/sheet1.xml': xml => xml });
    const [sheet] = (await openBook(both)).sheets;
    expect([sheet.kind, sheet.value, sheet.waiting]).toEqual([[TEXT, NUMBER], ['', 0], 0]);
  });
});
