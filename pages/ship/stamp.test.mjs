// @vitest-environment node
// 받은 파일에 송장번호만 적어 넣는다. 다른 것은 한 글자도 바뀌지 않아야 한다
import { describe, expect, it } from 'vitest';
import { make, open } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { inside, join, read } from '../mask/try.mjs';
import { unlock } from '../office/lock.js';
import { openOle } from '../office/ole.js';
import { zip } from '../phone/core/xlsx.js';
import { stamp } from './stamp.js';

const PATH = 'xl/worksheets/sheet1.xml';
async function put(bytes, cells, path = PATH) {
  const out = join(await stamp(bytes, path, cells));
  return { out, ...await read(out) };
}
const names = bytes => Array.from(openZip(bytes).keys()).sort();
// 파일 속의 한 조각을 고쳐 다시 묶는다
function edit(bytes, changes, more = []) {
  const files = Array.from(openZip(bytes)).map(([key, file]) => [file.name, (changes[key] ?? (x => x))(new TextDecoder().decode(file.read()))]);
  return join(zip([...files, ...more], new Date(2026, 11, 24)));
}

const LIST = { 주문: { rows: [['주문번호', '받는 분', '송장번호'], [{ v: 1001, s: 1 }, '홍길동', { v: '', s: 1 }], [1002, '이두리 & <동생>'], [1003, '박셋', 5]] }, 다른: { rows: [['그대로']] } };

describe('받은 엑셀에 적기', () => {
  it('적은 칸만 바뀌고, 다른 조각은 그대로다', async () => {
    const bytes = make(LIST, { styles: ['0'] });
    const { out, value, book } = await put(bytes, [[2, 3, '568012340001'], [3, 3, '568012340002']]);
    expect([value('C2'), value('C3'), value('C4')]).toEqual(['568012340001', '568012340002', 5]);
    expect([value('A2'), value('B3'), value('A1', '다른')]).toEqual([1001, '이두리 & <동생>', '그대로']);
    expect(book.sheets.map(x => x.name)).toEqual(['주문', '다른']);
    expect(inside(out)).toContain('<c r="C2" s="1" t="inlineStr">'); // 칸의 모양은 남긴다
    const [before, after] = [bytes, out].map(x => inside(x).split(PATH)[0]);
    expect(after).toBe(before);
  });

  it('없던 칸을 끝에 늘리고, 표의 크기도 고친다', async () => {
    const bytes = make({ 주문: { ...LIST.주문, head: '<dimension ref="A1:C4"/>' } });
    const { out, value } = await put(bytes, [[1, 4, '택배사'], [1, 5, '번호'], [2, 5, '1'], [2, 4, 'CJ & <대한>']]);
    expect([value('D1'), value('E1'), value('D2'), value('E2')]).toEqual(['택배사', '번호', 'CJ & <대한>', '1']);
    expect(inside(out)).toContain('<dimension ref="A1:E4"/>');
  });

  it('글 목록을 쓰는 파일이면 목록에 더해 적는다', async () => {
    const smart = unlock(openOle(open('orders-smart.xlsx')), '1234');
    const was = await read(smart);
    const path = was.book.sheets[0].path;
    const { out, value } = await put(smart, [[3, 1, '568012340001'], [4, 1, '568012340001'], [5, 1, 'A&B']], path);
    expect([value('A3'), value('A4'), value('A5'), value('B3')]).toEqual(['568012340001', '568012340001', 'A&B', was.value('B3')]);
    expect(names(out)).toEqual(names(smart));
    const list = inside(out).match(/<si\b[\s\S]*?<\/si>/g);
    expect(list.slice(-2).map(x => x.replace(/<[^>]+>/g, ''))).toEqual(['568012340001', 'A&amp;B']); // 같은 글은 한 번만 더한다
    expect(inside(out)).not.toMatch(/<sst\b[^>]*ount=/);
  });

  it('앞에 이름이 붙은 표시(x:row)로 적힌 파일도 된다', async () => {
    const odd = edit(make(LIST, { styles: ['0'] }), {
      [PATH]: xml => xml.replace(/<(\/?)(?=[a-z])/g, '<$1x:').replace('xmlns=', 'xmlns:x='),
    });
    const { value } = await put(odd, [[2, 3, '568012340001']]);
    expect([value('A2'), value('B2'), value('C2')]).toEqual([1001, '홍길동', '568012340001']);
  });

  it('계산식이 있던 줄에 적으면 계산 차례표를 빼서, 엑셀이 다시 만들게 한다', async () => {
    const chain = edit(make({ 주문: { rows: [['번호', '송장번호'], [{ f: '1+1', v: 2 }, { f: '1+2', v: 3 }], [5]] } }), {
      'xl/_rels/workbook.xml.rels': xml => xml.replace('</Relationships>', '<Relationship Id="c9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/calcChain" Target="calcChain.xml"/></Relationships>'),
    }, [['xl/calcChain.xml', '<calcChain xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><c r="A2" i="1"/><c r="B2" i="1"/></calcChain>'], ['[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/calcChain.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.calcChain+xml"/></Types>']]);
    const { out, value, formula } = await put(chain, [[2, 2, '568012340001']]);
    expect([value('B2'), formula('B2'), formula('A2')]).toEqual(['568012340001', undefined, '=1+1']);
    expect(inside(out)).not.toMatch(/calcChain/i);
    const kept = (await put(chain, [[3, 2, '568012340001']])).out;
    expect(inside(kept)).toMatch(/calcChain/i); // 식이 없는 줄이면 그대로 둔다
  });

  it('자리가 안 적힌 칸은 차례로 세고, 파일에 없는 줄이면 멈춘다', async () => {
    const bare = edit(make(LIST), { [PATH]: xml => xml.replace(/ r="[A-Z]*\d+"/g, '') });
    const { value } = await put(bare, [[2, 3, '568012340001']]);
    expect([value('A2'), value('B2'), value('C2'), value('B4')]).toEqual([1001, '홍길동', '568012340001', '박셋']);
    await expect(stamp(make(LIST), PATH, [[9, 3, '1']])).rejects.toThrow('row');
  });

  it('넣으라고 하면 파일에 없는 줄을 제자리에 새로 넣는다', async () => {
    const bytes = make({ 주문: { rows: [['주문번호', '송장번호'], [], [1002], [], [1004]], head: '<dimension ref="A1:B5"/>' } });
    const xml = inside(join(await stamp(bytes, PATH, [[2, 2, '가'], [3, 2, '나'], [4, 2, '다'], [7, 2, '라'], [6, 2, '마']], true)));
    expect(Array.from(xml.matchAll(/<row r="(\d+)"/g), x => Number(x[1]))).toEqual([1, 2, 3, 4, 5, 6, 7]); // 차례가 어긋나면 엑셀이 열지 못한다
    expect(xml).toContain('<dimension ref="A1:B7"/>');
    const bare = edit(bytes, { [PATH]: text => text.replace(/<sheetData>[\s\S]*<\/sheetData>/, '<sheetData></sheetData>') });
    const { value } = await read(join(await stamp(bare, PATH, [[3, 1, '가']], true)));
    expect(value('A3')).toBe('가');
  });
});
