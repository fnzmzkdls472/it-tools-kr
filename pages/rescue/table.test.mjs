// @vitest-environment node
// CSV와 이름만 엑셀인 파일을 읽어 엑셀로 만들고, 만든 것을 다시 열어 값이 그대로인지 본다
import { describe, expect, it } from 'vitest';
import { open as sample } from '../check/make.mjs';
import { inside, join, read } from '../mask/try.mjs';
import { toKorean } from './letters.js';
import { session } from './session.js';
import { TORN, daily, tableNotes } from './words.js';

const utf8 = text => new TextEncoder().encode(text);
async function table(some, name = '주문내역.csv') {
  const { info, make } = await session(typeof some === 'string' ? utf8(some) : some, { name });
  return {
    info,
    first: info.tables?.[0],
    make,
    async xlsx(types) {
      const made = await make({ as: 'xlsx', types });
      const out = join(made.parts);
      return { name: made.name, inside: inside(out), ...await read(out) };
    },
    async csv(as = 'csv') {
      const made = await make({ as });
      return { ...made, bytes: join(made.parts) };
    },
  };
}
const kinds = one => one.first.columns.map(x => x.type);
const ORDERS = [
  '주문일시,주문번호,받는 분,휴대폰,우편번호,주소,옵션,상품 코드,수량,결제금액,송장번호',
  '2027-01-04 09:12,20270104001,홍길동,01012345678,05510,서울시 송파구 예시로 1,1-2,12E10,2,"39,800",568012345678',
  '2027-01-04 09:40,20270104002,김예시,01087654321,06236,"경기도 성남시 견본로 3, 2층",3-4,7E05,1,"19,900",568012345679',
  '2027-01-04 11:05,20270104003,이견본,01011112222,48058,부산 해운대구 보기로 140,1-1,12E11,10,"199,000",568012345680',
  '',
].join('\r\n');

describe('쉼표로 나눈 글(CSV)', () => {
  it('번호는 글자로, 금액과 수량은 숫자로, 날짜는 날짜로 넣는다', async () => {
    const one = await table(ORDERS);
    expect(one.info).toMatchObject({ is: 'table', from: 'text', cut: false, letters: { code: 'utf-8', bom: false } });
    expect(kinds(one)).toEqual(['date', 'text', 'text', 'text', 'text', 'text', 'text', 'text', 'number', 'number', 'text']);
    const { name, value, book } = await one.xlsx();
    expect(name).toBe('주문내역.xlsx');
    expect(book.sheets.map(x => x.name)).toEqual(['주문내역']);
    expect(['A1', 'B2', 'D2', 'E2', 'F3', 'G2', 'H2', 'I4', 'J4', 'K2'].map(at => value(at))).toEqual(['주문일시', '20270104001', '01012345678', '05510', '경기도 성남시 견본로 3, 2층', '1-2', '12E10', 10, 199000, '568012345678']);
    expect(value('A2')).toBeCloseTo(46391 + (9 * 60 + 12) / 1440, 8);
    const look = book.styles.list[book.sheets[0].style[book.sheets[0].row.findIndex((r, i) => r === 2 && book.sheets[0].col[i] === 1)]];
    expect(look.date).toBe(true);
  });

  it('엑셀에서 바로 열면 무엇이 바뀌는지 열마다 하나씩 보여 준다', async () => {
    const { first } = await table(ORDERS);
    expect(first.spoilt).toEqual([
      { name: '휴대폰', from: '01012345678', to: '1012345678' },
      { name: '우편번호', from: '05510', to: '5510' },
      { name: '옵션', from: '1-2', to: '01월 02일' },
      { name: '상품 코드', from: '12E10', to: '1.20E+11' },
      { name: '송장번호', from: '568012345678', to: '5.68012E+11' },
    ]);
  });

  it('옛 방식(CP949)으로 적은 파일도 같은 것이 나온다', async () => {
    const [a, b] = [await table(ORDERS), await table(toKorean(ORDERS).bytes)];
    expect(b.info.letters.code).toBe('cp949');
    expect((await b.xlsx()).book.sheets[0].value).toEqual((await a.xlsx()).book.sheets[0].value);
  });

  it('주소의 쉼표 때문에 밀린 줄을 바로잡고, 몇 번째 줄인지 말한다', async () => {
    const one = await table(ORDERS.replace('"경기도 성남시 견본로 3, 2층"', '경기도 성남시 견본로 3, 2층'));
    expect(one.first.joined).toMatchObject({ count: 1, lines: [3] });
    expect((await one.xlsx()).value('F3')).toBe('경기도 성남시 견본로 3, 2층');
    expect((await one.xlsx()).value('K3')).toBe('568012345679');
    expect(tableNotes(one.first)[0]).toMatch(/^쉼표 때문에 칸이 밀린 줄 1개를 바로잡았습니다\(3번째 줄\)\./);
  });

  it('따옴표 안의 쉼표, 줄바꿈, 따옴표를 그대로 읽는다', async () => {
    const one = await table('상품명,메모\r\n"예시, 상자","첫 줄\r\n둘째 줄"\r\n"따옴표 ""하나""",5" 파이프\r\n');
    const { value } = await one.xlsx();
    expect([value('A2'), value('B2'), value('A3'), value('B3')]).toEqual(['예시, 상자', '첫 줄\n둘째 줄', '따옴표 "하나"', '5" 파이프']);
  });

  it('탭, 세미콜론, 첫 줄에 적은 나눔 기호를 안다', async () => {
    expect((await table('가\t나\n1,5\t2\n')).first).toMatchObject({ sign: '\t', size: 2 });
    expect((await table('가;나;다\n1,5;2;3\n2,5;4;5\n')).first).toMatchObject({ sign: ';', size: 3 });
    const one = await table('sep=|\r\n가|나\r\n1|2\r\n');
    expect(one.first).toMatchObject({ sign: '|', size: 2, count: 2 });
    expect((await one.xlsx()).value('A1')).toBe('가');
  });

  it('앞에 보고서 이름이 있어도 제목 줄을 찾는다', async () => {
    const one = await table('카드 이용 내역,,\n조회 기간: 2027-01-01 ~ 2027-01-31,,\n이용일,가맹점,금액\n2027-01-03,예시상회,12000\n2027-01-05,견본마트,8000\n');
    expect(one.first.head).toBe(2);
    expect(kinds(one)).toEqual(['date', 'text', 'number']);
  });

  it('사라진 0은 휴대폰과 우편번호에만 붙인다', async () => {
    const one = await table('이름,휴대폰,우편번호,수량\n홍길동,1012345678,5510,1000\n김예시,1087654321,48058,2000\n');
    expect(kinds(one)).toEqual(['text', 'zero', 'zero', 'number']);
    const { value } = await one.xlsx();
    expect(['B2', 'C2', 'C3', 'D2'].map(at => value(at))).toEqual(['01012345678', '05510', '48058', 1000]);
    expect(tableNotes(one.first)).toEqual(['휴대폰을 보니 맨 앞의 0이 이미 지워져 있어서 0을 붙였습니다.', '우편번호에서 네 자리가 된 우편번호에 0을 붙였습니다.']);
  });

  it('이미 5.68E+11 이 된 번호는 되찾을 수 없다고 말한다', async () => {
    const one = await table('이름,송장번호\n홍길동,5.68012E+11\n김예시,5.68012E+11\n');
    expect(kinds(one)).toEqual(['text', 'text']);
    expect(tableNotes(one.first)[0]).toContain('뒷자리는 파일에 없어서 되찾을 수 없으니');
  });

  it('고른 종류대로 바꾼다. 붙여 적은 날짜, 0 붙이기, 숫자', async () => {
    const one = await table('일자,코드,수\n20270104,123,0012\n20270105,456,0034\n');
    expect(tableNotes(one.first)).toEqual(['일자에는 20261224처럼 붙여 적은 날짜가 들어 있습니다. 표 위에서 ‘날짜’를 고르면 2026-12-24로 바꿔 넣습니다.']);
    const { value } = await one.xlsx([['date', 'number', 'number']]);
    expect([value('A2'), value('B2'), value('C2')]).toEqual([46391, 123, 12]);
    const as = await one.xlsx([['text', 'text', 'text']]);
    expect([as.value('A2'), as.value('B2'), as.value('C2')]).toEqual(['20270104', '123', '0012']);
  });

  it('줄에 매긴 번호는 숫자로, 물건에 붙인 번호는 글자로 넣는다', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => `${i + 1},${1001 + i},${100 * i}`).join('\n');
    expect(kinds(await table(`번호,상품번호,금액\n${rows}\n`))).toEqual(['number', 'text', 'number']);
    expect(kinds(await table(`No.,code,qty\n${rows}\n`))).toEqual(['number', 'text', 'number']);
    expect(kinds(await table('번호,이름\n20270104,가\n20270105,나\n'))).toEqual(['text', 'text']); // 차례가 아니라 접수 번호다
  });

  it('15자리가 넘는 숫자는 숫자로 골라도 글자로 둔다', async () => {
    const one = await table('번호,수\n1234567890123456789,1\n1234567890123456780,2\n');
    expect((await one.xlsx([['number', 'number']])).value('A2')).toBe('1234567890123456789');
  });

  it('끝이 잘린 파일이면 그렇다고 한다', async () => {
    expect((await table(ORDERS.slice(0, -40))).info.cut).toBe(true);
    expect((await table(ORDERS.trimEnd())).info.cut).toBe(false); // 줄바꿈만 없는 것은 온전한 파일이다
    expect((await table('품목,수량,금액\n가,1,100\n나,2,200\n합계,300')).info.cut).toBe(false); // 합계만 적은 줄은 원래 짧다
    expect(TORN).toContain('다시 받을 수 있으면');
  });

  it('CSV로 다시 만든다. 엑셀이 알아보는 표시를 붙이고, 옛 방식이면 못 적은 글자를 센다', async () => {
    const one = await table(ORDERS.replace('이견본', '이견본🙂'));
    const { name, bytes } = await one.csv();
    expect(name).toBe('주문내역 (한글 고침).csv');
    expect(Array.from(bytes.subarray(0, 3))).toEqual([0xEF, 0xBB, 0xBF]);
    expect(new TextDecoder().decode(bytes)).toBe(ORDERS.replace('이견본', '이견본🙂')); // 읽을 때 표시는 떨어진다
    const old = await one.csv('old');
    expect([old.name, old.lost]).toEqual(['주문내역 (옛 방식).csv', 1]);
    expect(new TextDecoder('euc-kr').decode(old.bytes)).toBe(ORDERS.replace('이견본', '이견본?'));
  });

  it('깨진 채 저장된 파일을 되찾으면 몇 자인지 말한다', async () => {
    const west = new TextDecoder('windows-1252').decode(utf8(ORDERS));
    const one = await table(west);
    expect(one.info.letters.mended.lost).toBe(0);
    expect((await one.xlsx()).value('C2')).toBe('홍길동');
  });

  it('본보기(orders.csv)는 안내 글의 그림과 같은 표가 된다', async () => {
    const { info, first } = await table(sample('orders.csv'));
    expect([first.count - 1, first.size, first.joined.count, first.joined.lines, info.letters.code]).toEqual([40, 11, 3, [2, 11, 38], 'utf-8']);
  });
});

describe('이름만 엑셀인 파일', () => {
  it('웹 화면의 표: 합친 칸, 글자로 둔 번호, 칸 안의 줄바꿈', async () => {
    const one = await table(`<html><head><meta charset="utf-8"><title>주문 목록</title></head><body>
<table border=1><tr><th rowspan="2">주문</th><th colspan="2">받는 분</th></tr><tr><th>이름</th><th>전화</th></tr>
<tr><td style='mso-number-format:"\\@"'>0012</td><td>홍길동&nbsp;</td><td>01012345678</td></tr>
<tr><td>0013</td><td>김예시<br>(댁)</td><td x:num="2500">2,500</td></tr></table></body></html>`, '주문목록.xls');
    expect(one.info).toMatchObject({ is: 'table', from: 'html', cut: false, ext: 'xls' });
    const { name, value, inside: xml } = await one.xlsx();
    expect(name).toBe('주문목록.xlsx');
    expect(['A1', 'B1', 'C2', 'A3', 'B3', 'C3', 'B4', 'C4'].map(at => value(at))).toEqual(['주문', '받는 분', '전화', '0012', '홍길동', '01012345678', '김예시\n(댁)', 2500]);
    expect(xml).toContain('<mergeCell ref="A1:A2"/><mergeCell ref="B1:C1"/>');
  });

  it('표가 닫히지 않은 채 끝났으면 끊긴 것이라고 한다', async () => {
    const { info } = await table('<table><tr><th>이름</th><th>수</th></tr><tr><td>가</td><td>1</td></tr><tr><td>나', '목록.xls');
    expect(info).toMatchObject({ is: 'table', cut: true });
  });

  it('엑셀 2003 XML: 시트 둘, 건너뛴 칸, 날짜와 숫자', async () => {
    const one = await table(`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="1월"><Table><Row><Cell><Data ss:Type="String">날짜</Data></Cell><Cell ss:Index="3"><Data ss:Type="String">금액</Data></Cell></Row>
<Row ss:Index="3"><Cell><Data ss:Type="DateTime">2027-01-04T00:00:00.000</Data></Cell><Cell ss:Index="3"><Data ss:Type="Number">1500</Data></Cell></Row></Table></Worksheet>
<Worksheet ss:Name="2월"><Table><Row><Cell ss:MergeAcross="1"><Data ss:Type="String">0012 &amp; 다</Data></Cell><Cell><Data ss:Type="String">끝</Data></Cell></Row></Table></Worksheet></Workbook>`, '장부.xls');
    expect(one.info).toMatchObject({ from: 'xml', cut: false });
    const { book, value } = await one.xlsx();
    expect(book.sheets.map(x => x.name)).toEqual(['1월', '2월']);
    expect(['A1', 'C1', 'A3', 'C3'].map(at => value(at))).toEqual(['날짜', '금액', 46391, 1500]);
    expect([value('A1', '2월'), value('C1', '2월')]).toEqual(['0012 & 다', '끝']);
  });

  it('단일 파일 웹 페이지(MHT): 두 자리로 적은 글자와 base64', async () => {
    const page = name => `<html><body><table><tr><td>이름</td><td>값</td></tr><tr><td>${name}</td><td>3</td></tr></table></body></html>`;
    const quoted = Array.from(utf8(page('홍길동')), n => n > 126 || n === 61 ? `=${n.toString(16).toUpperCase().padStart(2, '0')}` : String.fromCharCode(n)).join('').replace(/(.{70})(?!$)/g, (some, line) => /=.?$/.test(line) ? some : `${line}=\r\n`);
    const base = btoa(Array.from(utf8(page('김예시')), n => String.fromCharCode(n)).join('')).replace(/(.{76})/g, '$1\r\n');
    const mail = ['MIME-Version: 1.0', 'Content-Type: multipart/related; boundary="----=_x"', '', '------=_x', 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: quoted-printable', '', quoted, '------=_x', 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', '', base, '------=_x--', ''].join('\r\n');
    const one = await table(mail, '보고서.xls');
    expect(one.info).toMatchObject({ is: 'table', from: 'mht' });
    const { book, value } = await one.xlsx();
    expect(book.sheets).toHaveLength(2);
    expect([value('A2', '시트 1'), value('A2', '시트 2'), value('B2', '시트 2')]).toEqual(['홍길동', '김예시', 3]);
  });
});

describe('맡기려고 신청 칸에 미리 적는 글', () => {
  it('칸 이름만 적는다. 제목 줄이 없으면 몇 칸인지만 적는다', async () => {
    const said = daily((await table(ORDERS)).info);
    expect(said).toMatch(/^이런 표를 자주 받습니다\. 칸이 11개입니다: 주문일시, 주문번호, 받는 분, /);
    expect(said).not.toMatch(/홍길동|01012345678|예시로/);
    const bare = await table('홍길동,01012345678,3\n김예시,01087654321,5\n이견본,01011112222,7\n');
    expect(bare.first.head).toBe(-1);
    expect(daily(bare.info).split('\n')[0]).toBe('이런 표를 자주 받습니다. 칸이 3개입니다.');
  });
});
