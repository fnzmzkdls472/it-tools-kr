// @vitest-environment node
// 옛 엑셀 파일(.xls)을 읽고 적는다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toKorean } from '../rescue/letters.js';
import { isOle, openOle } from './ole.js';
import { COLS, xls } from './xls-write.js';
import { readXls } from './xls.js';

const back = sheets => readXls(openOle(xls(sheets))).sheets;
const two = n => [n & 255, (n >> 8) & 255];
const four = n => [...two(n), ...two(n >>> 16)];
const eight = n => Array.from(new Uint8Array(new Float64Array([n]).buffer));
const wide = text => Array.from({ length: text.length }, (_, i) => two(text.charCodeAt(i))).flat();
const record = (kind, ...data) => [...two(kind), ...two(data.length), ...data];
const BIFF8 = record(0x0809, 0, 6, 5, 0, 0, 0, 0, 0);
const SHEET = record(0x0809, 0, 6, 0x10, 0, 0, 0, 0, 0);
const END = record(0x000A);

// 앞부분과 시트들을 이어 파일 속의 글을 만든다. before: 시트 이름표 앞에 올 것, after: 뒤에 올 것
function book(sheets, { before = [], after = [], top = BIFF8, name = text => [text.length, 1, ...wide(text)] } = {}) {
  const tags = at => sheets.map(([title, , flags = [0, 0]], i) => record(0x0085, ...four(at[i]), ...flags, ...name(title)));
  const size = [top, before, ...tags(sheets.map(() => 0)), after, END].flat().length;
  let next = size;
  const at = sheets.map(([, body]) => {
    next += body.length;
    return next - body.length;
  });
  const bytes = Uint8Array.from([top, before, ...tags(at), after, END, ...sheets.map(x => x[1])].flat());
  return new Map([['workbook', { read: () => bytes }]]);
}

describe('읽기', () => {
  it('LibreOffice 가 적은 파일의 글, 숫자, 날짜, 계산된 값을 읽는다', () => {
    const { sheets } = readXls(openOle(new Uint8Array(readFileSync(new URL('samples/plain.xls', import.meta.url)))));
    expect(sheets.map(x => [x.name, x.state])).toEqual([['주문', 'visible'], ['숨긴 것', 'hidden']]);
    expect(sheets[0].rows).toEqual([['주문번호', '받는 분', '수량', '주문일', '합계'], ['20261224-0001', '홍길동', 2, '2026-12-24', 2000], ['20261224-0002', '이두리', 1.5, '2026-12-25', 1500]]);
  });

  it('숫자를 줄여 적은 칸, 계산식의 여러 결과, 셀 병합을 읽는다', () => {
    const cell = (r, c, x = 0) => [...two(r), ...two(c), ...two(x)];
    const body = [
      SHEET,
      record(0x027E, ...cell(0, 0), ...four((1234 << 2) | 2)), // 정수
      record(0x027E, ...cell(0, 1), ...four((((-250) << 2) | 3) >>> 0)), // 100으로 나눈 정수
      record(0x00BD, ...two(1), ...two(0), ...two(0), ...four((7 << 2) | 2), ...two(0), ...four((8 << 2) | 2), ...two(1)),
      record(0x0006, ...cell(2, 0), ...eight(3.5), 0, 0, 0, 0, 0, 0, 0, 0),
      record(0x0006, ...cell(2, 1), 0, 0, 0, 0, 0, 0, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0),
      record(0x0207, ...two(2), 1, ...wide('합계')),
      record(0x0006, ...cell(2, 2), 1, 0, 1, 0, 0, 0, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0),
      record(0x0006, ...cell(2, 3), 2, 0, 42, 0, 0, 0, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0),
      record(0x0205, ...cell(3, 0), 0, 0),
      record(0x0205, ...cell(3, 1), 7, 1),
      SHEET, record(0x0203, ...cell(9, 9), ...eight(99)), END, // 시트 안에 든 차트의 것은 칸이 아니다
      record(0x00E5, ...two(1), ...two(0), ...two(1), ...two(0), ...two(2)),
      END,
    ].flat();
    const [{ rows, merges }] = readXls(book([['값', body]])).sheets;
    expect(rows).toEqual([[1234, -2.5], [7, 8], [3.5, '합계', 'TRUE', '#N/A'], ['FALSE', '#DIV/0!']]);
    expect(merges).toEqual([[0, 0, 1, 2]]);
  });

  it('숨기거나 거른 줄과 접어 둔 칸을 xlsx 와 같은 모양으로 알린다', () => {
    const row = (r, flags) => record(0x0208, ...two(r), ...two(0), ...two(4), ...two(300), 0, 0, 0, 0, ...two(flags), 15, 0);
    const width = (a, b, flags) => record(0x007D, ...two(a), ...two(b), ...two(2048), ...two(15), ...two(flags), 0, 0);
    const cells = [0, 1, 2, 3].flatMap(r => [0, 1, 2, 3].map(c => record(0x0203, ...two(r), ...two(c), 0, 0, ...eight(r * 10 + c)))).flat();
    const body = [SHEET, width(0, 0, 0), width(1, 2, 1), width(3, 3, 0x1002), width(9, 255, 1), row(0, 0x0100), row(1, 0x0120), row(2, 0x0140), row(3, 0x0121), row(7, 0x0120), cells, END].flat();
    const [{ rows, hidden, tucked, shut }] = readXls(book([['값', body]])).sheets;
    expect(rows).toHaveLength(4);
    expect([hidden, tucked, shut]).toEqual([[1, 3], [1, 2], [[2, 3], [10, 16384]]]); // 글이 없는 줄과 칸은 세지 않는다. shut 은 1부터 센다
    expect(back([{ name: '표', rows: [['가', 1]] }])[0]).toMatchObject({ hidden: [], tucked: [], shut: [] });
  });

  it('날짜 모양인 숫자만 날짜로 읽고, 1904년부터 센 파일도 맞춘다', () => {
    const style = id => record(0x00E0, ...two(0), ...two(id), ...Array.from({ length: 16 }, () => 0));
    const code = 'yyyy"년" m"월"';
    const before = [style(0), style(14), record(0x041E, ...two(170), ...two(code.length), 1, ...wide(code)), style(170), style(22)].flat();
    const line = add => [SHEET, ...[0, 1, 2, 3].map(x => record(0x0203, ...two(0), ...two(x), ...two(x), ...eight(46380 - add + (x === 3 ? 0.5 : 0)))), END].flat();
    const want = [46380, '2026-12-24', '2026-12-24'];
    expect(readXls(book([['날', line(0)]], { before })).sheets[0].rows[0]).toEqual([...want, '2026-12-24 12:00']);
    const [cells] = readXls(book([['날', line(1462)]], { before: [...record(0x0022, 1, 0), ...before] })).sheets[0].rows;
    expect(cells).toEqual([46380 - 1462, ...want.slice(1), '2026-12-24 12:00']);
  });

  it('0만 이어 적은 모양의 숫자에는 빠진 0을 채우고, 시각만 적은 칸은 시각으로 읽는다', () => {
    const codes = ['0000', '000000-0000000', 'h:mm', '[h]:mm', '000-00-00000', '#,##0', '[>9999999999]000000-0000000;000-00-00000'];
    const style = id => record(0x00E0, ...two(0), ...two(id), ...Array.from({ length: 16 }, () => 0));
    const before = [style(0), ...codes.map((code, i) => record(0x041E, ...two(170 + i), ...two(code.length), 1, ...wide(code))), ...codes.map((_, i) => style(170 + i)), style(20)].flat();
    const line = list => [SHEET, ...list.map(([value, x], c) => record(0x0203, ...two(0), ...two(c), ...two(x), ...eight(value))), END].flat();
    const read = list => readXls(book([['값', line(list)]], { before })).sheets[0].rows[0];
    expect(read([[7, 1], [304053234567, 2], [1234560, 5], [1200, 6]])).toEqual(['0007', '0304053234567', '0001234560', 1200]);
    expect(read([[1.5, 1], [-7, 1], [0, 1]])).toEqual([1.5, -7, '0000']);
    expect(read([[1001234560, 7], [304053234567, 7]])).toEqual(['1001234560', '0304053234567']); // 값에 따라 자릿수가 다른 모양
    expect(read([[545 / 1440, 3], [0, 3], [545 / 1440, 8], [9750 / 1440, 4]])).toEqual(['09:05', '00:00', '09:05', '162:30']);
  });

  it('1995년 엑셀의 한글(CP949)을 읽는다', () => {
    const old = text => Array.from(toKorean(text).bytes);
    const label = (r, c, text) => record(0x0204, ...two(r), ...two(c), ...two(0), ...two(old(text).length), ...old(text));
    const top = record(0x0809, 0, 5, 5, 0, 0, 0, 0, 0);
    const body = [record(0x0809, 0, 5, 0x10, 0, 0, 0, 0, 0), label(0, 0, '받는 분'), label(0, 1, '주소'), label(1, 0, '홍길동'), label(1, 1, '서울 똠방각하길 12'), record(0x0203, ...two(1), ...two(2), ...two(0), ...eight(3)), END].flat();
    const files = book([['주문', body]], { top, before: record(0x0042, ...two(949)), name: text => [old(text).length, ...old(text)] });
    const [{ name, rows }] = readXls(files).sheets;
    expect(name).toBe('주문');
    expect(rows).toEqual([['받는 분', '주소'], ['홍길동', '서울 똠방각하길 12', 3]]);
  });

  it('차트만 든 시트는 빼고, 끊긴 파일은 읽은 데까지 읽는다', () => {
    const body = [SHEET, record(0x0203, ...two(0), ...two(0), ...two(0), ...eight(5)), END].flat();
    expect(readXls(book([['차트', body, [0, 2]], ['표', body]])).sheets.map(x => x.name)).toEqual(['표']);
    const whole = openOle(xls([{ name: '가', rows: Array.from({ length: 300 }, (_, i) => [`받는 분 ${i}`, i]) }])).get('workbook').read();
    const cut = n => readXls(new Map([['workbook', { read: () => whole.slice(0, n) }]])).sheets[0]?.rows.length ?? 0;
    const sizes = Array.from({ length: 60 }, (_, i) => cut(Math.round(whole.length * i / 60) + 400));
    expect(sizes[59]).toBeGreaterThan(280);
    expect(sizes).toEqual(sizes.slice().sort((a, b) => a - b));
  });

  it('너무 옛것이거나 다른 파일이면 까닭을 준다', () => {
    expect(() => readXls(new Map())).toThrow('other');
    expect(() => readXls(new Map([['workbook', { read: () => Uint8Array.from([9, 0, 4, 0, 0, 2, 16, 0]) }]]))).toThrow('xls');
    expect(isOle(new Uint8Array(600))).toBe(false);
    expect(openOle(new Uint8Array(600))).toBeUndefined();
  });
});

describe('적기', () => {
  it('적은 것을 그대로 다시 읽는다', () => {
    const rows = [['상품주문번호', '이름', '수량', '메모'], ['2026122410000011', '홍길동', 2, '문 앞에 놔 주세요'], ['', '똠방각하 🍊', -1.5, 'a&b<c>"d"\n둘째 줄'], ['001', '', 0]];
    const [{ name, state, rows: got }] = back([{ name: '발송처리', rows, head: 0, wide: [18, 10, 6, 30] }]);
    expect([name, state]).toEqual(['발송처리', 'visible']);
    expect(got.map(x => Array.from({ length: x.length }, (_, i) => x[i] ?? ''))).toEqual(rows);
  });

  it('기록 하나에 안 들어가는 긴 글과 많은 글도 끊기지 않는다', () => {
    const long = ['가'.repeat(9000), 'x'.repeat(20000), `${'x'.repeat(8210)}끝`, '🍊'.repeat(5000)];
    const many = Array.from({ length: 3000 }, (_, i) => [`주문 ${i}`, i % 3 ? `a${i}` : `나${i}`, long[i % 4].slice(0, i % 700)]);
    const [{ rows }] = back([{ name: '긴 글', rows: [long, ...many] }]);
    expect(rows[0]).toEqual(long);
    expect(rows.slice(1).map(x => Array.from({ length: 3 }, (_, i) => x[i] ?? ''))).toEqual(many);
  });

  it('시트가 여럿이어도 되고, 못 쓰는 이름과 글자는 고친다', () => {
    const got = back([{ name: '가[1]/나', rows: [['a\u0000b\u0007c']] }, { name: '', rows: [] }]);
    expect(got).toHaveLength(2);
    expect(got[0].name).not.toMatch(/[[\]/]/);
    expect(got[0].rows).toEqual([['abc']]);
    expect(got[1].rows).toEqual([]);
  });

  it('256칸을 넘는 것은 적지 않는다', () => {
    const [{ rows }] = back([{ name: '넓은 표', rows: [Array.from({ length: 300 }, (_, i) => i)] }]);
    expect(rows[0]).toHaveLength(COLS);
  });
});
