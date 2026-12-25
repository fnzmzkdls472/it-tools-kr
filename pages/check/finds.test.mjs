import { describe, expect, it } from 'vitest';
import { cards, found, make, times } from './make.mjs';
import { inspect } from './inspect.js';
import { before } from './words.js';

// 다 맞는 매출표: 날짜, 거래처, 수량, 단가, 금액. 4줄부터 n 줄
const SHOPS = ['한빛식당', '두리분식', '새봄김밥'];
const DAY = { styles: ['yyyy-mm-dd', '#,##0'] };
function sales(n = 12, more = {}) {
  const lines = times(n, r => [{ v: 46350 + r, s: 1 }, SHOPS[r % 3], r % 5 + 1, 1000 * r, { f: `C${r + 3}*D${r + 3}`, v: (r % 5 + 1) * 1000 * r, s: 2 }]);
  const sum = lines.reduce((all, x) => all + x[4].v, 0);
  const total = n + 5;
  return { sum, total, lines, 매출: { rows: [['12월 매출'], [], ['날짜', '거래처', '수량', '단가', '금액'], ...lines], ...more, cells: { [`A${total}`]: '합계', [`E${total}`]: { f: `SUM(E4:E${n + 3})`, v: sum, s: 2 }, ...more.cells } } };
}
const ids = async (sheets, more = DAY) => (await found(sheets, more)).filter(x => x.rank > 1).map(x => x.id);
async function one(sheets, more = DAY) {
  const list = (await cards(sheets, more)).filter(x => x.rank > 0);
  expect(list.map(x => x.title)).toHaveLength(1);
  return list[0];
}

describe('합계가 안 맞는 까닭', () => {
  it('다 맞는 표에서는 아무 말도 하지 않는다', async () => {
    expect(await ids({ 매출: sales().매출 })).toEqual([]);
  });

  it('아래에 이어 적은 줄이 합계에서 빠졌다', async () => {
    const { 매출, sum, lines } = sales();
    const left = lines.slice(-2).reduce((all, x) => all + x[4].v, 0);
    매출.cells.E17 = { f: 'SUM(E4:E13)', v: sum - left, s: 2 };
    const card = await one({ 매출 });
    expect(card).toMatchObject({ id: 'short', rank: 3, title: '합계 범위에 들지 않은 줄이 있습니다', swap: { at: 'E17', from: '=SUM(E4:E13)', to: '=SUM(E4:E15)' } });
    expect(card.lines.join('\n')).toContain('E14부터 E15까지');
    expect(card.lines.join('\n')).toContain(left.toLocaleString('en-US'));
  });

  it('줄마다 $ 로 못박아 적은 누계는 모자란 범위가 아니다', async () => {
    const line = (r, f) => [`${r}일`, r % 3 ? r * 1000 : 0, { f, v: 1 }];
    const table = by => ({ 표: { rows: [['날', '금액', '몇 번째'], ...times(12, r => line(r, by(r + 1)))] } });
    expect(await ids(table(r => `IF($B$${r}=0,0,COUNTIF($B$2:$B$${r},"<>0"))`))).toEqual([]);
    expect(await ids(table(r => `SUM($B$2:$B$${r})`))).toEqual([]);
    expect(await ids({ 표: { rows: [['날', '금액'], ...times(12, r => [`${r}일`, r * 1000])], cells: { D3: { f: 'SUM($B$2:$B$11)', v: 55000 } } } })).toEqual(['short']); // 다른 줄에 하나만 있으면 누계가 아니다
  });

  it('SUMIF 의 두 범위를 함께 늘린 식을 준다', async () => {
    const { 매출 } = sales();
    const sheets = { 매출, 거래처: { rows: [['거래처', '금액'], ...SHOPS.map((name, i) => [name, { f: `SUMIF(매출!$B$4:$B$13,A${i + 2},매출!$E$4:$E$13)`, v: 1000 }])] } };
    const card = await one(sheets);
    expect(card.swap).toMatchObject({ at: 'B2', to: '=SUMIF(매출!$B$4:$B$15,A2,매출!$E$4:$E$15)' });
    expect(card.places.map(x => x.copy)).toEqual(['거래처!B2', '거래처!B3', '거래처!B4']);
  });

  it('숫자가 글자로 들어가서 합계에서 빠졌다', async () => {
    const { 매출, sum } = sales();
    매출.cells.E8 = '25,000';
    매출.cells.E9 = '3000원';
    매출.cells.E17 = { f: 'SUM(E4:E15)', v: sum - 5000 - 12000, s: 2 };
    const list = (await cards({ 매출 }, DAY)).filter(x => x.id === 'text');
    expect(list).toHaveLength(1);
    expect(list[0].places.map(x => x.at)).toEqual(['E8', 'E9']);
    expect(list[0].lines.join('\n')).toContain('28,000');
  });

  it('소계까지 두 번 더했다', async () => {
    const lines = r => [`${r}월`, 1000 * r];
    const rows = [['달', '금액'], lines(1), lines(2), lines(3), ['1분기 소계', { f: 'SUM(B2:B4)', v: 6000 }], lines(4), lines(5), lines(6), ['2분기 소계', { f: 'SUM(B6:B8)', v: 15000 }], ['합계', { f: 'SUM(B2:B9)', v: 42000 }]];
    const card = await one({ 표: { rows } });
    expect(card).toMatchObject({ id: 'twice', swap: { at: 'B10', to: '=SUM(B5,B9)' } });
    expect(card.lines.join('\n')).toContain('21,000');
  });

  it('SUBTOTAL 로 적은 총계는 소계를 건너뛰므로 맞다', async () => {
    const rows = [['달', '금액'], ['1월', 1], ['2월', 2], ['소계', { f: 'SUBTOTAL(9,B2:B3)', v: 3 }], ['3월', 3], ['4월', 4], ['소계', { f: 'SUBTOTAL(9,B5:B6)', v: 7 }], ['합계', { f: 'SUBTOTAL(9,B2:B7)', v: 10 }]];
    expect(await ids({ 표: { rows } })).toEqual([]);
  });

  it('눈에 안 보이는 소수점 때문에 1원이 다르다', async () => {
    const rows = [['몫', '금액'], ...times(3, r => [`${r}번`, { f: '10000/3', v: 10000 / 3, s: 2 }]), ['합계', { f: 'SUM(B2:B4)', v: 10000, s: 2 }]];
    const card = await one({ 표: { rows } });
    expect(card).toMatchObject({ id: 'decimals', link: { href: '/guide/vat-one-won-difference' } });
    expect(card.lines.join('\n')).toContain('9,999');
    expect(card.swap.to).toBe('=ROUND(10000/3,0)');
  });

  it('숨긴 줄까지 더했다. 틀린 것은 아니라서 꼭 볼 것에는 넣지 않는다', async () => {
    const { 매출 } = sales(12, { hidden: [6, 7] });
    const card = await one({ 매출 });
    expect(card).toMatchObject({ id: 'hidden', rank: 1, swap: { to: '=SUBTOTAL(109,E4:E15)' } });
  });
});

describe('아래로 채운 식 가운데 혼자 다른 칸', () => {
  it('식 위에 숫자를 적었다. 식대로면 얼마인지도 말한다', async () => {
    const { 매출 } = sales();
    매출.cells.E9 = { v: 99000, s: 2 };
    매출.cells.E17 = null;
    const card = await one({ 매출 });
    expect(card).toMatchObject({ id: 'typed', rank: 3, swap: { at: 'E9', to: '=C9*D9' } });
    expect(card.lines.join('\n')).toContain('12,000');
  });

  it('맨 끝 칸에 적은 숫자도 찾는다', async () => {
    const { 매출 } = sales();
    매출.cells.E15 = { v: 1, s: 2 };
    매출.cells.E17 = null;
    expect(await one({ 매출 })).toMatchObject({ id: 'typed', swap: { at: 'E15', to: '=C15*D15' } });
  });

  it('한 줄만 식이 다르다', async () => {
    const { 매출 } = sales();
    매출.cells.E9 = { f: 'C9*D8', v: 10000, s: 2 };
    매출.cells.E17 = null;
    expect(await one({ 매출 })).toMatchObject({ id: 'differs', rank: 2, swap: { at: 'E9', from: '=C9*D8', to: '=C9*D9' } });
  });

  it('마지막 줄들에 식이 빠졌다', async () => {
    const { 매출 } = sales();
    매출.cells.E14 = null;
    매출.cells.E15 = null;
    매출.cells.E17 = null;
    const card = await one({ 매출 });
    expect(card).toMatchObject({ id: 'missing', rank: 3, swap: { at: 'E14', to: '=C14*D14' } });
    expect(card.places[0].at).toBe('E14');
  });
});

describe('찾아오는 식이 오류 없이 틀린 값을 준다', () => {
  const prices = [['품목', '단가'], ['무', 900], ['대파', 2500], ['양파', 21000], ['두부', 1400], ['계란', 7800], ['당근', 1200]];
  const goods = prices.slice(1).map(x => x[0]);
  const order = f => ({ rows: [['품목', '단가'], ...times(6, r => [goods[(r * 5) % 6], { f: f(r + 1), v: prices[(r * 5) % 6 + 1][1] }])] });

  it('$ 가 없어서 아래로 갈수록 범위가 밀린다', async () => {
    const card = await one({ 주문: order(r => `VLOOKUP(A${r},단가표!A${r}:B${r + 5},2,FALSE)`), 단가표: { rows: prices } });
    expect(card).toMatchObject({ id: 'slides', rank: 3, swap: { at: 'B2', to: '=VLOOKUP(A2,단가표!$A$2:$B$7,2,FALSE)' } });
  });

  it('마지막 자리를 비워서 비슷한 것을 찾는다', async () => {
    const card = await one({ 주문: order(r => `VLOOKUP(A${r},단가표!$A$2:$B$7,2)`), 단가표: { rows: prices } });
    expect(card).toMatchObject({ id: 'near', rank: 3, swap: { to: '=VLOOKUP(A2,단가표!$A$2:$B$7,2,0)' } });
  });

  it('구간표처럼 숫자가 차례로 적힌 표는 비슷한 것을 찾는 것이 맞다', async () => {
    const rates = { rows: [['이상', '비율'], [0, 0.01], [1000, 0.02], [5000, 0.03], [10000, 0.05]] };
    expect(await ids({ 표: { rows: [['금액', '비율'], ...times(5, r => [r * 1500, { f: `VLOOKUP(A${r + 1},비율표!$A$2:$B$5,2)`, v: 0.02 }])] }, 비율표: rates })).toEqual([]);
  });

  it('표에 같은 이름이 두 번 있고 값이 다르다', async () => {
    const card = await one({ 주문: { rows: [['품목', '단가'], ['무', { f: 'VLOOKUP(A2,단가표!$A$2:$B$8,2,FALSE)', v: 900 }]] }, 단가표: { rows: [...prices, ['무', 1100]] } });
    expect(card).toMatchObject({ id: 'doubles', rank: 2 });
    expect(card.lines.join('\n')).toContain('1,100');
  });

  it('조건을 보는 줄과 더하는 줄이 한 줄 어긋났다', async () => {
    const { 매출 } = sales();
    매출.cells.E17 = null;
    const card = await one({ 매출, 거래처: { rows: [['한빛식당', { f: 'SUMIF(매출!$B$4:$B$15,A1,매출!$E$3:$E$14)', v: 1 }]] } });
    expect(card).toMatchObject({ id: 'askew', rank: 3, swap: { to: '=SUMIF(매출!$B$4:$B$15,A1,매출!$E$4:$E$15)' } });
  });
});

describe('글자 때문에 틀리는 것', () => {
  it('식이 글자로 들어갔다', async () => {
    expect(await one({ 표: { rows: [[1, 2, '=A1+B1']] } })).toMatchObject({ id: 'astext', rank: 3 });
  });

  it('같은 거래처를 조금씩 다르게 적었다', async () => {
    const { 매출 } = sales();
    매출.cells.B9 = '한빛 식당';
    매출.cells.B12 = '(주)한빛식당';
    const card = await one({ 매출 });
    expect(card).toMatchObject({ id: 'spelling', rank: 2 });
    expect(card.lines.join('\n')).toMatch(/한빛 식당.*1곳/);
  });

  it('날짜가 글자로 적혔다', async () => {
    const { 매출 } = sales();
    매출.cells.A9 = '2026.12.5';
    expect(await one({ 매출 })).toMatchObject({ id: 'dates', rank: 2 });
  });

  it('생년월일을 모두 글자로 적은 것은 짚지 않는다. 날짜와 섞여 있으면 짚는다', async () => {
    const people = days => ({ 명부: { rows: [['이름', '생년월일이나 사번', '회비'], ...days.map((x, i) => [`회원${i + 1}`, x, 30000 + i])] } });
    const texts = times(7, n => `199${n}-0${n}-1${n}`);
    expect(await ids(people(texts))).toEqual([]);
    expect(await ids(people(times(7, n => 19900100 + n)))).toEqual([]);
    expect(await ids({ 명부: { rows: people(texts).명부.rows.map((row, i) => i ? row : ['이름', '가입한 날', '회비']) } })).toEqual(['dates']);
    expect(await ids(people([...texts.slice(0, 3), ...times(4, n => ({ v: 33000 + n, s: 1 }))]), DAY)).toEqual(['dates']);
    // 장부의 이름에 든 '생일' 은 그 칸의 제목이 아니다
    expect(await ids({ 주문: { rows: [['12월 생일케이크 주문 장부'], ['찾는 날', '이름', '금액'], ...times(7, n => [`2026.12.1${n}`, `손님${n}`, 30000 + n])] } })).toEqual(['dates']);
  });

  it('열여섯 자리 번호의 끝자리가 바뀌었다', async () => {
    expect(await one({ 표: { rows: [['번호'], [1234567890123450], ['2']] } })).toMatchObject({ id: 'long', rank: 2 });
  });
});

describe('계산이 안 되거나 느린 까닭', () => {
  it('계산이 수동이다', async () => {
    expect(await one({ 표: { rows: [[1]] } }, { calc: 'calcMode="manual"' })).toMatchObject({ id: 'manual', rank: 3, link: { href: '/guide/excel-total-is-wrong#manual' } });
  });

  it('식을 그대로 보이게 해 두었다', async () => {
    expect(await one({ 표: { rows: [[1]], head: '<sheetViews><sheetView showFormulas="1" workbookViewId="0"/></sheetViews>' } })).toMatchObject({ id: 'showing', rank: 2 });
  });

  it('쓰지 않는 빈 줄에 모양이 남아 있다', async () => {
    const cells = Object.fromEntries(times(6000, r => [`A${r + 10}`, { s: 1 }]));
    const card = await one({ 표: { rows: [[1], [2]], cells } });
    expect(card).toMatchObject({ id: 'blanks', rank: 2 });
    expect(card.lines.join('\n')).toContain('2줄에서 끝나는데');
    expect(card.lines.join('\n')).toContain('6,010줄');
  });

  it('조건부 서식이 잘게 쪼개져 있다', async () => {
    const foot = times(120, r => `<conditionalFormatting sqref="A${r}"><cfRule type="expression"><formula>A1&gt;1</formula></cfRule></conditionalFormatting>`).join('');
    expect(await one({ 표: { rows: [[1]], foot } })).toMatchObject({ id: 'rules', rank: 2 });
  });

  it('열 전체를 보는 SUMPRODUCT', async () => {
    const card = await one({ 표: { rows: times(60, r => [r, { f: `SUMPRODUCT((A:A=A${r})*(A:A))`, v: r }]) } });
    expect(card).toMatchObject({ id: 'slow', rank: 2 });
    expect(card.lines.join('\n')).toContain('1억');
  });

  it('아무 칸이나 고쳐도 다시 계산하는 식이 많다', async () => {
    expect(await one({ 표: { rows: times(3000, r => [r, { f: `TODAY()-A${r}`, v: r }]) } })).toMatchObject({ id: 'always', rank: 2 });
  });

  it('다른 파일과 이어진 칸, 이름, 유효성 검사를 모두 댄다', async () => {
    const foot = '<dataValidations count="1"><dataValidation type="list" sqref="C1:C9"><formula1>[2]명단!$A$1:$A$9</formula1></dataValidation></dataValidations>';
    const card = await one({ 원장: { rows: [[{ f: '[1]단가!$B$2', v: 1 }]], foot } }, { links: ['2025 단가표.xlsx', '거래처 명단(옛).xlsx'], names: { 거래처목록: '[2]명단!$A$1:$A$9' } });
    expect(card).toMatchObject({ id: 'links', title: '다른 파일 2개와 이어져 있습니다' });
    expect(card.lines).toContain('‘2025 단가표.xlsx’: A1');
    expect(card.lines).toContain('‘거래처 명단(옛).xlsx’: 이름 ‘거래처목록’, 원장 시트의 데이터 유효성 검사(C1:C9)');
    expect(card.places).toEqual([{ name: '원장', at: 'A1', copy: '원장!A1', text: '=\'[2025 단가표.xlsx]단가\'!$B$2' }]);
  });
});

describe('순환 참조', () => {
  it('합계가 자기 칸까지 더한다', async () => {
    const card = await one({ 지출: { rows: [['항목', '금액'], ...times(4, r => [`${r}번`, r]), ['합계', { f: 'SUM(B2:B6)', v: 0 }]] } });
    expect(card).toMatchObject({ id: 'loop', rank: 3, title: '식이 자기 자신을 보고 있습니다(순환 참조)', swap: { at: 'B6', to: '=SUM(B2:B5)' } });
  });

  it('두 칸이 서로를 본다. 차례를 보여 준다', async () => {
    const card = await one({ 견적: { rows: [['공급가액', { f: 'B2-B3', v: 0 }], ['합계', { f: 'B1+B3', v: 0 }], ['부가세', 100]] } });
    expect(card.title).toBe('식들이 서로를 보며 돌고 있습니다(순환 참조)');
    expect(card.lines[0]).toContain('B1 → B2 → 다시 B1');
  });

  it('두 시트가 서로를 본다. 시트 이름도 함께 적는다', async () => {
    const card = await one({ '1월': { rows: [[{ f: '\'2월\'!A1+1', v: 0 }]] }, '2월': { rows: [[{ f: '\'1월\'!A1+1', v: 0 }]] } });
    expect(card.lines[0]).toContain('1월 시트 A1 → 2월 시트 A1 → 다시 1월 시트 A1');
    expect(card.places.map(x => x.copy)).toEqual(['\'1월\'!A1', '\'2월\'!A1']);
  });
});

describe('드물게 나오는 것', () => {
  const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relations = text => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${text}</Relationships>`;

  it('더하는 식은 없지만 숫자 사이에 글자 숫자가 섞였다', async () => {
    const card = await one({ 표: { rows: [['품목', '수량'], ...times(9, r => [`품목 ${r}`, r === 5 ? '1,200' : r * 100])] } });
    expect(card).toMatchObject({ id: 'mixed', rank: 2 });
    expect(card.places.map(x => x.at)).toEqual(['B6']);
  });

  it('표시된 정밀도 설정이 켜져 있다', async () => {
    expect(await one({ 표: { rows: [[1]] } }, { calc: 'fullPrecision="0"' })).toMatchObject({ id: 'asshown', rank: 1 });
  });

  it('눈에 안 보이는 도형이 쌓였다', async () => {
    const shape = size => `<xdr:oneCellAnchor><xdr:ext cx="${size}" cy="${size}"/><xdr:sp><xdr:nvSpPr><xdr:cNvPr id="1" name="도형"/></xdr:nvSpPr></xdr:sp></xdr:oneCellAnchor>`;
    const card = await one({ 표: { rows: [[1]], foot: '<drawing r:id="d1"/>' } }, {
      more: [
        ['xl/worksheets/_rels/sheet1.xml.rels', relations(`<Relationship Id="d1" Type="${OFFICE}/drawing" Target="../drawings/drawing1.xml"/>`)],
        ['xl/drawings/drawing1.xml', `<xdr:wsDr xmlns:xdr="x">${shape(9000)}${shape(0).repeat(40)}</xdr:wsDr>`],
      ],
    });
    expect(card).toMatchObject({ id: 'objects', rank: 2 });
    expect(card.lines[0]).toBe('표 시트에 그림과 도형이 41개 있습니다. 그 가운데 40개는 너무 작거나 숨어 있어서 보이지 않습니다.');
  });

  it('피벗 테이블의 원본이 다른 파일에 있다', async () => {
    const card = await one({ 표: { rows: [[1]] } }, {
      more: [
        ['xl/pivotCache/pivotCacheDefinition1.xml', '<pivotCacheDefinition/>'],
        ['xl/pivotCache/_rels/pivotCacheDefinition1.xml.rels', relations(`<Relationship Id="r1" Type="${OFFICE}/externalLinkPath" Target="file:///C:/a.xlsx" TargetMode="External"/>`)],
      ],
    });
    expect(card).toMatchObject({ id: 'pivots', rank: 1 });
  });

  it('지워진 칸을 가리키는 이름이 있다', async () => {
    const card = await one({ 표: { rows: [[1]] } }, { names: { 옛합계: '표!#REF!', 지금합계: '표!$A$1' } });
    expect(card).toMatchObject({ id: 'lost', rank: 1, title: '지워진 칸을 가리키는 이름이 1개 있습니다' });
    expect(card.lines[0]).toBe('‘옛합계’');
  });

  it('조건에 따라 서로를 보는 식은 지금 계산이 되어 있으면 알려만 준다', async () => {
    const card = await one({ 표: { rows: [[1, { f: 'IF(A1=1,10,C1)', v: 10 }, { f: 'IF(A1=1,B1,20)', v: 10 }]] } });
    expect(card).toMatchObject({ id: 'calm', rank: 1 });
  });

  it('엑셀이 아직 계산하지 않은 파일에서는 값을 두고 말하지 않는다', async () => {
    const { 매출 } = sales();
    times(12, r => 매출.cells[`E${r + 3}`] = { f: `C${r + 3}*D${r + 3}`, v: 0 });
    매출.cells.E9 = { v: 99000, s: 2 };
    매출.cells.E17 = null;
    const report = await inspect(make({ 매출 }, { ...DAY, calc: 'fullCalcOnLoad="1"' }));
    expect(report.waiting).toBe(true);
    const [typed] = report.found;
    expect([typed.id, typed.places[0].should]).toEqual(['typed', undefined]);
  });
});

describe('보내기 전에 볼 것', () => {
  it('숨긴 시트와 줄, 주민등록번호처럼 생긴 것을 알려 준다. 번호는 결과에 담지 않는다', async () => {
    const report = await inspect(make({ 표: { rows: [['이름'], ['900101-1234567'], ['900101-9234567'], ['901301-1234567']], hidden: [1] }, 속셈: { rows: [[1]], state: 'hidden' } }));
    const text = before(report).join('\n');
    expect(text).toContain('속셈');
    expect(report.found.find(x => x.id === 'send').residents).toEqual([{ sheet: 0, cells: 1 }]);
    expect(JSON.stringify(report)).not.toContain('900101');
  });
});
