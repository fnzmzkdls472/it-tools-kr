import { describe, expect, it } from 'vitest';
import { cards, found, times } from './make.mjs';

const TABLE = { rows: [['품목', '단가'], ['대파', 2500], ['양파', 21000], ['두부', 1400], ['계란', 7800], ['무', 900], ['당근', 1200]] };
const LOOK = 'VLOOKUP(A2,단가표!$A$2:$B$7,2,FALSE)';

// 주문 시트의 A2 에 want 를 적고 B2 에서 찾는다. C2 는 B2 를 보아서 함께 오류가 된다
const lookup = (want, table = TABLE, f = LOOK) => ({ 주문: { rows: [['품목', '단가', '금액'], [want, { f, e: '#N/A' }, { f: 'B2*3', e: '#N/A' }]] }, 단가표: table });
async function one(sheets, more) {
  const list = (await cards(sheets, more)).filter(x => x.rank > 1);
  expect(list.map(x => x.title)).toHaveLength(1);
  return list[0];
}

describe('찾는 식이 #N/A 인 까닭', () => {
  it.each([
    ['띄어쓰기가 붙은 것', lookup('대파 '), '#N/A 띄어쓰기가 달라서 못 찾습니다', '=VLOOKUP(TRIM(A2),단가표!$A$2:$B$7,2,FALSE)'],
    ['가운데 띄어쓰기가 둘인 것', lookup('국산  대파', { rows: [['품목', '단가'], ['국산 대파', 1], ['양파', 2]] }), '#N/A 띄어쓰기가 달라서 못 찾습니다', '=VLOOKUP(TRIM(A2),단가표!$A$2:$B$7,2,FALSE)'],
    ['웹에서 따라온 띄어쓰기. TRIM 으로는 안 떨어진다', lookup('대파\u00A0'), '#N/A 띄어쓰기가 달라서 못 찾습니다', '=VLOOKUP(TRIM(SUBSTITUTE(A2,UNICHAR(160)," ")),단가표!$A$2:$B$7,2,FALSE)'],
    ['표 쪽에 붙은 띄어쓰기는 식으로 고칠 수 없다', lookup('대파', { rows: [['품목', '단가'], ['대파 ', 1], ['양파', 2]] }), '#N/A 띄어쓰기가 달라서 못 찾습니다', undefined],
    ['적은 것은 숫자, 표는 글자', lookup(1001, { rows: [['번호', '단가'], ['1001', 1], ['1002', 2]] }), '#N/A 하나는 숫자, 하나는 글자라서 못 찾습니다', '=VLOOKUP(A2&"",단가표!$A$2:$B$7,2,FALSE)'],
    ['적은 것은 글자, 표는 숫자', lookup('1001', { rows: [['번호', '단가'], [1001, 1], [1002, 2]] }), '#N/A 하나는 숫자, 하나는 글자라서 못 찾습니다', '=VLOOKUP(VALUE(A2),단가표!$A$2:$B$7,2,FALSE)'],
    ['(주)가 붙은 것', lookup('한빛식당', { rows: [['거래처', '단가'], ['(주)한빛식당', 1], ['두리분식', 2]] }), '#N/A 조금 다르게 적혀 있어서 못 찾습니다', undefined],
    ['범위 밖에 있는 것', lookup('당근', TABLE, 'VLOOKUP(A2,단가표!$A$2:$B$5,2,FALSE)'), '#N/A 찾는 말이 표 범위 밖에 있습니다', '=VLOOKUP(A2,단가표!$A$2:$B$7,2,FALSE)'],
    ['정말 없는 것', lookup('고추'), '#N/A 표에 없는 말입니다', '=IFERROR(VLOOKUP(A2,단가표!$A$2:$B$7,2,FALSE),"")'],
    ['아직 안 적은 줄', lookup(null), '#N/A 찾을 말이 비어 있습니다', '=IF(A2="","",VLOOKUP(A2,단가표!$A$2:$B$7,2,FALSE))'],
  ])('%s', async (_, sheets, title, to) => {
    const card = await one(sheets);
    expect(card.title).toBe(title);
    expect(card.swap?.to).toBe(to);
    expect(card.places.map(x => x.copy)).toEqual(['주문!B2']); // 번져 간 C2 는 세지 않는다
    expect(card.lines.join('\n')).toContain('다른 칸 1곳도 오류가 되었습니다');
    expect(card.link.href).toMatch(/^\/guide\/vlookup-na-error#/);
  });

  it('웹에서 따라온 띄어쓰기는 Ctrl+H 에 쳐도 안 찾아진다고 알려 준다', async () => {
    const card = await one(lookup('대파\u00A0'));
    expect(card.fix.join('\n')).toContain('웹에서 따라온 띄어쓰기');
    expect(card.places[0].text).toContain('␣');
  });

  it('INDEX 와 MATCH 로 찾아도 같다', async () => {
    const card = await one(lookup('대파 ', TABLE, 'INDEX(단가표!$B$2:$B$7,MATCH(A2,단가표!$A$2:$A$7,0))'));
    expect(card.swap.to).toBe('=INDEX(단가표!$B$2:$B$7,MATCH(TRIM(A2),단가표!$A$2:$A$7,0))');
  });

  it('한 줄의 단가, 규격을 저마다 못 찾은 것은 한 번만 말한다', async () => {
    const table = { rows: [['품목', '단가', '규격'], ['대파', 1, '단'], ['양파', 2, 'kg'], ['무', 3, '개']] };
    const look = n => ({ f: `VLOOKUP($A2,단가표!$A$2:$C$7,${n},FALSE)`, e: '#N/A' });
    const card = await one({ 주문: { rows: [['품목', '단가', '규격'], ['고추', look(2), look(3)]] }, 단가표: table });
    expect(card.places.map(x => x.at)).toEqual(['B2', 'C2']);
  });
});

describe('그 밖의 오류', () => {
  it.each([
    ['글자가 섞인 셈', { 표: { rows: [['2,500원', 3, { f: 'A1*B1', e: '#VALUE!' }]] } }, '#VALUE! 계산하는 칸에 글자가 들어 있습니다', undefined],
    ['띄어쓰기만 든 칸', { 표: { rows: [[' ', 3, { f: 'A1*B1', e: '#VALUE!' }]] } }, '#VALUE! 계산하는 칸에 글자가 들어 있습니다', undefined],
    ['0 으로 나눔', { 표: { rows: [[100, 0, { f: 'A1/B1', e: '#DIV/0!' }]] } }, '#DIV/0! 0이나 빈칸으로 나누고 있습니다', '=IF(B1=0,"",A1/B1)'],
    ['빈칸으로 나눔', { 표: { rows: [[100, null, { f: 'A1/B1', e: '#DIV/0!' }]] } }, '#DIV/0! 0이나 빈칸으로 나누고 있습니다', '=IF(B1=0,"",A1/B1)'],
    ['숫자가 없는 평균', { 표: { rows: [['가', '나', { f: 'AVERAGE(A1:B1)', e: '#DIV/0!' }]] } }, '#DIV/0! 평균을 낼 숫자가 없습니다', '=IFERROR(AVERAGE(A1:B1),"")'],
    ['지워진 칸', { 표: { rows: [[1, { f: 'SUM(A1,#REF!)', e: '#REF!' }]] } }, '#REF! 식이 보던 칸이 지워졌습니다', undefined],
    ['표에 없는 열', { 표: { rows: [['가', 1, { f: 'VLOOKUP("가",A1:B1,3,FALSE)', e: '#REF!' }]] } }, '#REF! 표에 없는 열을 가져오려고 합니다', undefined],
    ['틀린 함수 이름', { 표: { rows: [[1, 2, { f: 'SUMM(A1:B1)', e: '#NAME?' }]] } }, '#NAME? 엑셀에 없는 함수입니다', '=SUM(A1:B1)'],
    ['따옴표가 빠진 글자', { 표: { rows: [['완료', { f: 'IF(A1=완료,1,0)', e: '#NAME?' }]] } }, '#NAME? 없는 이름을 쓰고 있습니다', undefined],
    ['옛 엑셀에 없는 함수', { 표: { rows: [['가', { f: '_xlfn.XLOOKUP(A1,A1:A2,A1:A2)', e: '#NAME?' }]] } }, '#NAME? 지금 엑셀에 없는 함수일 수 있습니다', undefined],
    ['쉼표가 빠진 두 범위', { 표: { rows: [[1, 2, { f: 'SUM(A1 B1)', e: '#NULL!' }]] } }, '#NULL! 범위 사이에 쉼표가 없습니다', undefined],
    ['값으로 붙은 오류', { 표: { rows: [[{ e: '#N/A' }, { f: 'A1+1', e: '#N/A' }]] } }, '#N/A 오류가 값으로 붙어 있습니다', undefined],
    ['다른 파일에서 온 오류', { 표: { rows: [[{ f: '[1]단가!$B$2', e: '#REF!' }]] } }, '#REF! 다른 파일에서 온 오류입니다', undefined],
  ])('%s', async (_, sheets, title, to) => {
    const list = (await cards(sheets, { links: title.includes('다른 파일') ? ['단가표.xlsx'] : [] })).filter(x => x.rank > 1 && x.id === 'error');
    expect(list.map(x => x.title)).toEqual([title]);
    expect(list[0].swap?.to).toBe(to);
  });

  it('새 엑셀의 오류는 #VALUE! 로 적혀 있어도 진짜 이름으로 말한다', async () => {
    const R = 'http://schemas.microsoft.com/office/spreadsheetml/2017/richdata';
    const sheets = { 명단: { rows: [['가', { f: '_xlfn._xlws.FILTER(A1:A2,A1:A2="나")', e: '#VALUE!', vm: 1 }, { f: 'B1&"님"', e: '#VALUE!', vm: 1 }, { f: '_xlfn.UNIQUE(A1:A2)', e: '#VALUE!', vm: 2 }, { e: '#VALUE!', vm: 3 }]] } };
    const list = (await cards(sheets, {
      near: [['sheetMetadata', 'metadata.xml'], ['rdRichValue', 'richData/rdrichvalue.xml'], ['rdRichValueStructure', 'richData/rdrichvaluestructure.xml']],
      more: [
        ['xl/metadata.xml', `<metadata><metadataTypes><metadataType name="XLDAPR"/><metadataType name="XLRICHVALUE"/></metadataTypes><futureMetadata name="XLDAPR"><bk/></futureMetadata><futureMetadata name="XLRICHVALUE">${[0, 1, 2].map(i => `<bk><extLst><ext><xlrd:rvb i="${i}"/></ext></extLst></bk>`).join('')}</futureMetadata><valueMetadata>${[0, 1, 2].map(i => `<bk><rc t="2" v="${i}"/></bk>`).join('')}</valueMetadata></metadata>`],
        ['xl/richData/rdrichvalue.xml', `<rvData xmlns="${R}"><rv s="0"><v>13</v><v>1</v></rv><rv s="1"><v>1</v><v>8</v></rv><rv s="2"><v>0</v><v>5</v></rv></rvData>`],
        ['xl/richData/rdrichvaluestructure.xml', `<rvStructures xmlns="${R}"><s t="_error"><k n="errorType" t="i"/><k n="subType" t="i"/></s><s t="_error"><k n="colOffset" t="i"/><k n="errorType" t="i"/></s><s t="_localImage"><k n="_rvRel:LocalImageIdentifier" t="i"/><k n="CalcOrigin" t="i"/></s></rvStructures>`],
      ],
    }));
    expect(list.map(x => x.title)).toEqual(['#CALC! 계산할 것이 하나도 없습니다', '#SPILL! 결과를 펼칠 자리가 막혀 있습니다']); // 칸 안에 넣은 그림(셋째)은 오류가 아니다
    expect(list[0].places.map(x => x.at)).toEqual(['B1']);
  });

  it('열 칸에 번진 오류도 시작한 한 칸만 말한다', async () => {
    const rows = [['가', { e: '#N/A', f: 'VLOOKUP("나",A1:A1,1,0)' }], ...times(10, r => [r, { f: `B${r}+A${r + 1}`, e: '#N/A' }])];
    const [error] = await found({ 표: { rows } });
    expect([error.id, error.count, error.starts, error.groups.length]).toEqual(['error', 11, 1, 1]);
    expect(error.groups[0]).toMatchObject({ why: 'none', follow: 10 });
  });
});
