// @vitest-environment node
// 우리 엑셀을 여러 방법으로 망가뜨리고 살린다. 살린 칸은 원래 칸과 같아야 하고, 잃은 것은 잃었다고 말해야 한다
import { beforeAll, describe, expect, it } from 'vitest';
import { openBook } from '../check/book.js';
import { open } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { join } from '../mask/try.mjs';
import { ahead, compare, countOf, edit, placeOf, put, rescue, whole } from './try.mjs';
import { losses, reasons, rebuild, refusal } from './words.js';

const QUOTE = 'quote-sample.xlsx';
let good, was, cells, sheets;
beforeAll(async () => {
  good = open(QUOTE);
  was = await openBook(good);
  cells = countOf(was);
  sheets = Array.from(openZip(good).values(), x => x.name).filter(x => /worksheets\/sheet/.test(x)).sort();
});
const told = info => ({ why: reasons(info), lost: losses(info) });

describe('멀쩡한 파일', () => {
  it('깨진 곳이 없다고 하고, 다시 묶어도 칸과 식이 그대로다', async () => {
    const one = await rescue(good);
    expect(one.info).toMatchObject({ is: 'book', fine: true, right: '', words: 0, macro: false });
    const { book, name } = await one.open();
    expect(name).toBe('장부 (고침).xlsx');
    expect(compare(was, book)).toMatchObject({ same: cells, slips: 0, other: [] });
  });

  it('이름만 틀렸으면 맞는 이름을 알려 준다', async () => {
    expect((await rescue(good, '장부.xls')).info).toMatchObject({ fine: true, right: 'xlsx' });
    expect((await rescue(good, '장부')).info).toMatchObject({ fine: true, right: '' }); // 이름에 끝이 없으면 고치라고 하지 않는다
  });

  it('옛 파이썬 프로그램이 앞에 이름을 붙여 적은 목록도 읽는다', async () => {
    const prefix = xml => xml.replace(/xmlns=/, 'xmlns:ns0=').replace(/<(\/?)(\w+)/g, '<$1ns0:$2');
    const odd = await edit(whole({ 장부: { rows: [['품목', '값'], ['가', 1], ['나', { f: 'B2*2', v: 2 }]] } }), { '[Content_Types].xml': prefix, '_rels/.rels': prefix, 'xl/_rels/workbook.xml.rels': prefix });
    expect((await openBook(odd)).sheets.map(x => [x.name, x.value.length])).toEqual([['장부', 6]]);
    const one = await rescue(odd);
    expect(one.info).toMatchObject({ fine: true });
    expect((await one.open()).formula('B3')).toBe('=B2*2');
  });
});

describe('끊긴 파일', () => {
  it('차례표만 사라졌으면 모든 칸이 살아난다', async () => {
    const files = Array.from(openZip(good).keys());
    const end = Math.max(...files.map(name => placeOf(good, name)[1]));
    const one = await rescue(good.subarray(0, end));
    expect(one.info).toMatchObject({ short: true, fine: false, words: 0 });
    expect(told(one.info)).toEqual({ why: ['파일의 끝부분이 없습니다. 내려받거나 복사하다 끊긴 파일이 이렇습니다.'], lost: [] });
    expect(compare(was, (await one.open()).book)).toMatchObject({ same: cells, other: [] });
  });

  it('마지막 시트 가운데서 끊기면 거기까지 살리고, 몇 번째 줄까지인지 말한다', async () => {
    const full = open('torn.xlsx');
    const one = await rescue(full, '매출 장부.xlsx.crdownload');
    const { why, lost } = told(one.info);
    expect(why).toEqual(['내려받다 만 파일입니다. 이름에 그 표시가 붙어 있습니다.', '파일의 끝부분이 없습니다. 내려받거나 복사하다 끊긴 파일이 이렇습니다.']);
    expect(lost).toEqual(['‘거래처별 합계’ 시트는 6번째 줄까지만 남았습니다. 그 뒤는 파일에 없습니다.', '읽을 수 없는 곳 1군데는 뺐습니다.']);
    expect(one.info.sheets.map(x => x.name)).toEqual(['매출', '거래처', '품목', '거래처별 합계']);
    expect(one.info.sheets.reduce((n, x) => n + x.filled, 0)).toBe(646); // 안내 글의 그림(xl-found-repair.webp)과 같은 수
    const { formula, value } = await one.open();
    expect(formula('F2')).toBe('=D2*E2');
    expect(value('B2')).toBe('가나상회');
  });

  it('받다 만 자리가 어디든 틀린 칸은 담지 않는다', async () => {
    for (const part of [0.35, 0.5, 0.65, 0.8, 0.95]) {
      const some = good.subarray(0, Math.floor(good.length * part));
      const one = await rescue(some);
      expect(one.info).toMatchObject({ is: 'book', short: true });
      expect(compare(was, (await one.open()).book).other, String(part)).toEqual([]);
    }
  });

  it('시트까지 못 받았으면 되살릴 것이 없다고 하고, 있던 시트의 이름을 알려 준다', async () => {
    const real = await ahead(good, '[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml');
    const [, end] = placeOf(real, 'xl/workbook.xml');
    const { info } = await rescue(real.subarray(0, end));
    expect(info).toMatchObject({ is: 'shut', why: 'gone' });
    expect(info.names).toEqual(was.sheets.map(x => x.name));
    expect(refusal(info).text[0]).toContain(`이런 시트가 있던 파일입니다: ${was.sheets.slice(0, 5).map(x => x.name).join(', ')}`);
  });
});

describe('조각이 사라지거나 상한 파일', () => {
  it('앞에 다른 글이 끼어 있어도 연다', async () => {
    const one = await rescue(join([new TextEncoder().encode('\r\n<!-- 오류 -->\r\n'), good]));
    expect(told(one.info).why).toEqual(['파일 맨 앞에 다른 글이 끼어 있어서 엑셀이 알아보지 못했습니다.']);
    expect(compare(was, (await one.open()).book)).toMatchObject({ same: cells, other: [] });
  });

  it('무엇이 들었는지 적은 목록이 없어도 다 살린다', async () => {
    for (const name of ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels']) {
      const one = await rescue(await edit(good, {}, [name]));
      expect(one.info.fine, name).toBe(false);
      expect(told(one.info).why, name).toContain('파일 안에 무엇이 들었는지 적어 둔 목록이 없거나 틀렸습니다.');
      expect(compare(was, (await one.open()).book), name).toMatchObject({ same: cells, other: [] });
    }
  });

  it('통합 문서 조각이 없으면 시트 이름을 문서 정보에서 찾고, 그것도 없으면 번호로 적는다', async () => {
    const one = await rescue(await edit(good, {}, ['xl/workbook.xml']));
    expect(one.info.sheets.map(x => x.name)).toEqual(was.sheets.map(x => x.name));
    expect(told(one.info).why).toContain('시트의 이름과 차례를 적어 둔 조각이 없거나 상했습니다.');
    const two = await rescue(await edit(good, {}, ['xl/workbook.xml', 'docProps/app.xml']));
    expect(two.info.sheets.map(x => x.name)).toEqual(was.sheets.map((_, i) => `시트 ${i + 1}`));
    expect(told(two.info).lost).toContain(`시트 ${was.sheets.length}장은 이름이 사라져서 ‘시트 1’처럼 번호로 적었습니다.`);
    expect(compare(was, (await two.open()).book).other).toEqual([]);
  });

  it('글자를 모아 둔 조각이 없으면 번호로 적는다. 번호가 같으면 같은 글자다', async () => {
    const one = await rescue(await edit(good, {}, ['xl/sharedStrings.xml']));
    const { book } = await one.open();
    const { same, slips, other } = compare(was, book);
    expect(other).toEqual([]);
    expect(slips).toBeGreaterThan(50);
    expect(same + slips).toBe(cells);
    const lost = told(one.info).lost.find(x => x.includes('글자가 든 칸'));
    expect(lost).toMatch(/^글자가 든 칸 [\d,]+개는 글자가 사라져서 〔글자 \d+〕 처럼 번호로 적었습니다\. 번호가 같으면 같은 글자입니다\.$/);
    // 번호가 같은 칸은 원래도 같은 글자였다
    const [pairs, before] = [new Map(), new Map()];
    was.sheets.forEach(s => s.value.forEach((x, i) => before.set(`${s.name} ${s.row[i]} ${s.col[i]}`, x)));
    book.sheets.forEach(s => s.value.forEach((x, i) => String(x).startsWith('〔글자') && pairs.set(x, (pairs.get(x) ?? new Set()).add(before.get(`${s.name} ${s.row[i]} ${s.col[i]}`)))));
    expect(Array.from(pairs.values()).every(x => x.size === 1)).toBe(true);
  });

  it('모양 조각이 없으면 값과 식만 살리고, 날짜가 숫자로 보인다고 말한다', async () => {
    const one = await rescue(await edit(good, {}, ['xl/styles.xml']));
    expect(told(one.info)).toMatchObject({ why: expect.arrayContaining(['칸의 모양을 적어 둔 조각이 파일에 없거나 모자랍니다.']), lost: expect.arrayContaining([expect.stringContaining('날짜가 46380 같은 숫자로 보이면')]) });
    expect(compare(was, (await one.open()).book)).toMatchObject({ same: cells, other: [] });
  });

  it('시트 하나가 없으면 그 시트를 보던 식을 값으로 적는다', async () => {
    const file = whole({
      장부: { rows: [['합계', { f: '단가!B2+1', v: 101 }], ['그대로', { f: 'B1*2', v: 202 }], ['이름', { f: '기준', v: 100 }]] },
      단가: { rows: [['품목', '값'], ['가', 100]] },
    }, { names: { 기준: '단가!$B$2', 칸: '장부!$B$1' } });
    const one = await rescue(await edit(file, {}, ['xl/worksheets/sheet2.xml']));
    const { why, lost } = told(one.info);
    expect(why).toContain('시트가 적혀 있던 조각이 파일에 없습니다.');
    expect(lost).toEqual(['되살리지 못한 시트: 단가', '계산식 2개는 사라진 것을 가리키고 있어서, 마지막에 계산된 값으로 적었습니다.']);
    const { value, formula, book } = await one.open();
    expect(['B1', 'B2', 'B3'].map(at => [value(at), formula(at)])).toEqual([[101, undefined], [202, '=B1*2'], [100, undefined]]);
    expect(book.names.map(x => x.name)).toEqual(['칸']);
  });

  it('시트의 글이 가운데서 끊기면 앞줄은 모두 그대로 둔다', async () => {
    const [first] = sheets;
    const one = await rescue(await edit(good, { [first]: xml => xml.slice(0, xml.indexOf('</row>', xml.length * 0.5) + 20) }));
    const { book } = await one.open();
    expect(compare(was, book).other).toEqual([]);
    expect(told(one.info).lost[0]).toMatch(/시트는 \d+번째 줄까지만 남았습니다/);
    const [old, now] = [was, book].map(x => x.sheets[0]);
    expect(now.value.length).toBeGreaterThan(old.value.length * 0.3);
    expect(now.value.length).toBeLessThan(old.value.length);
  });

  it('가운데 바이트가 바뀌거나 0으로 비었으면 믿을 수 있는 데까지만 담는다', async () => {
    const [big] = sheets.map(name => [name, placeOf(good, name)]).sort((a, b) => (b[1][1] - b[1][0]) - (a[1][1] - a[1][0]));
    const [from, to] = big[1];
    for (const part of [0.2, 0.4, 0.6, 0.8]) {
      const at = Math.floor(from + (to - from) * part);
      for (const bad of [put(good, at, good[at] ^ 0x55, good[at + 1] ^ 0xAA), Uint8Array.from(good).fill(0, at, at + 200)]) {
        const one = await rescue(bad);
        expect(one.info.fine, String(part)).toBe(false);
        expect(compare(was, (await one.open()).book).other, String(part)).toEqual([]);
      }
    }
  });

  it('맞춤 번호만 다르고 틀린 데가 보이지 않으면, 틀린 값이 섞였을 수 있다고 말한다', async () => {
    const file = whole({ 장부: { rows: [['가', 1], ['나', 2]] } });
    const [from, to] = placeOf(file, 'xl/worksheets/sheet1.xml');
    const place = from + new TextDecoder('latin1').decode(file.subarray(from, to)).indexOf('<v>2</v>') + 3; // 줄이지 않고 담은 파일이다
    expect(file[place]).toBe(0x32);
    const one = await rescue(put(file, place, 0x37));
    expect(one.info.fine).toBe(false);
    expect((await one.open()).value('B2')).toBe(7); // 어디가 틀렸는지는 알 수 없다
    expect(told(one.info).lost.join(' ')).toMatch(/^장부: /);
    expect(told(one.info).lost.join(' ')).toContain('틀린 값이 섞여 있을 수 있으니 원래 자료와 견주어 보세요');
  });
});

describe('엑셀이 받지 않는 것', () => {
  const [sheet, NS] = ['xl/worksheets/sheet1.xml', 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'];
  const SIMPLE = { 장부: { rows: [['품목', '값'], ['가', 1], ['나', 2]] } };
  const change = async (...turns) => rescue(await edit(whole(SIMPLE), { [sheet]: xml => turns.reduce((all, [from, to]) => all.replace(from, to), xml) }));

  it('&와 제어 문자는 바로잡고, 글자는 그대로 둔다', async () => {
    const one = await change(['>가<', '>가&나\u0001<']);
    expect(told(one.info).why).toEqual(['글자 속에 엑셀이 받지 않는 기호가 있었습니다.']);
    expect((await one.open()).value('A2')).toBe('가&나');
  });

  it('겹친 셀 병합과 255자가 넘는 목록, 없는 곳을 보는 조건부 서식은 빼고 말한다', async () => {
    const long = Array.from({ length: 60 }, (_, i) => `품목 ${i}`).join(',');
    const one = await change(['</sheetData>', `</sheetData><mergeCells count="2"><mergeCell ref="A5:B6"/><mergeCell ref="B6:C7"/></mergeCells><conditionalFormatting sqref="A1"><cfRule type="expression" priority="1"><formula>없는시트!A1&gt;0</formula></cfRule></conditionalFormatting><dataValidations count="1"><dataValidation type="list" sqref="A2"><formula1>"${long}"</formula1></dataValidation></dataValidations>`]);
    expect(told(one.info)).toEqual({
      why: ['시트 1장에 엑셀의 규칙과 맞지 않는 데가 있었습니다.'],
      lost: ['‘장부’ 시트에서 뺀 것: 서로 겹친 셀 병합 1개, 255자를 넘거나 없는 곳을 가리키는 드롭다운 목록 1개, 없는 곳을 가리키는 조건부 서식 1개'],
    });
    const { parts } = await one.open();
    const xml = new TextDecoder().decode(parts.get(sheet).read());
    expect(xml).toContain('ref="A5:B6"');
    expect(xml).not.toMatch(/B6:C7|dataValidation|cfRule/);
  });

  it('사라진 그림을 가리키는 자리를 지우고, 그림을 잃었다고 말한다', async () => {
    const more = [
      ['xl/worksheets/_rels/sheet1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>'],
    ];
    const one = await rescue(whole({ 장부: { ...SIMPLE.장부, foot: `<drawing ${NS} r:id="rId1"/>` } }, { more }));
    expect(told(one.info).lost).toEqual(['되살리지 못한 것: 그림과 도형이 놓인 자리 1개']);
    const { parts, value } = await one.open();
    expect(value('B3')).toBe(2);
    expect(new TextDecoder().decode(parts.get(sheet).read())).not.toContain('<drawing');
  });

  it('표의 칸 이름이 제목 줄과 다르면 제목 줄에 맞춘다', async () => {
    const table = '<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="표1" displayName="표1" ref="A1:B3"><autoFilter ref="A1:B3"/><tableColumns count="2"><tableColumn id="1" name="물건"/><tableColumn id="2" name="값"/></tableColumns></table>';
    const more = [
      ['xl/tables/table1.xml', table],
      ['xl/worksheets/_rels/sheet1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>'],
    ];
    const file = whole({ 장부: { ...SIMPLE.장부, foot: `<tableParts ${NS} count="1"><tablePart r:id="rId1"/></tableParts>` } }, { more });
    const one = await rescue(await edit(file, { '[Content_Types].xml': xml => xml.replace('</Types>', '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/></Types>') }));
    expect(told(one.info).lost).toEqual(['표 1개는 표의 칸 이름을 시트의 제목 줄에 맞췄습니다.']);
    const { parts } = await one.open();
    expect(new TextDecoder().decode(parts.get('xl/tables/table1.xml').read())).toContain('name="품목"');
  });
});

describe('값만 담은 파일', () => {
  it('값과 숫자 모양만 옮기고 식과 그림, 이름은 뺀다', async () => {
    const one = await rescue(good);
    const { name, book, parts } = await one.open('bare');
    expect(name).toBe('장부 (값만).xlsx');
    const { same, raw, other, forms } = compare(was, book);
    expect([other, forms]).toEqual([[], 0]);
    expect(same + raw).toBe(cells);
    expect((await one.write({ as: 'bare' })).raw).toBe(raw);
    expect(Array.from(parts.keys()).filter(x => !/^(?:\[content_types\]\.xml|_rels\/\.rels|xl\/(?:workbook|styles|sharedstrings)\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/worksheets\/sheet\d+\.xml)$/.test(x))).toEqual([]);
  });

  it('매크로가 온전하면 .xlsm 으로, 사라졌으면 빼고 담는다', async () => {
    const more = [['xl/vbaProject.bin', '매크로']];
    const file = whole({ 장부: { rows: [['가', 1]] } }, { more, near: [['../../../microsoft/vbaProject', 'vbaProject.bin']] });
    const real = await edit(file, { 'xl/_rels/workbook.xml.rels': xml => xml.replace(/Type="[^"]*vbaProject"/, 'Type="http://schemas.microsoft.com/office/2006/relationships/vbaProject"') });
    const one = await rescue(real, '장부.xlsm');
    expect(one.info.macro).toBe(true);
    const made = await one.open();
    expect(made.name).toBe('장부 (고침).xlsm');
    expect(made.parts.has('xl/vbaproject.bin')).toBe(true);
    const two = await rescue(await edit(real, {}, ['xl/vbaProject.bin']), '장부.xlsm');
    expect(two.info.macro).toBe(false);
    expect(told(two.info).lost).toContain('되살리지 못한 것: 매크로 1개');
    expect((await two.open()).name).toBe('장부 (고침).xlsx');
  });
});

describe('맡기려고 신청 칸에 미리 적는 글', () => {
  it('무엇을 살렸고 무엇을 잃었는지 적고, 시트 이름과 안에 든 것은 적지 않는다', async () => {
    const file = whole({ 홍길동: { rows: [['이름', '금액'], ['김예시', 3]] }, 박보기: { rows: [['합계', { f: 'SUM(홍길동!B:B)', v: 3 }]] } });
    const { info } = await rescue(await edit(file, {}, ['xl/worksheets/sheet1.xml']));
    const text = rebuild(info);
    expect(text.split('\n')).toEqual(['안 열리던 엑셀에서 시트 1장, 칸 2개를 살렸습니다.', '되살리지 못한 것:', '- 시트 1장', '- 계산식 1개', '', '쓰던 모양대로 다시 만들어 주세요.', '']);
    expect(text).not.toMatch(/홍길동|박보기|김예시/);
  });
});
