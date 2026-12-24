import { describe, expect, it } from 'vitest';
import { calls, cell, column, letters, parse, show, span } from './formula.js';
import { address } from './look/tools.js';

describe('식을 조각으로 나누고 되돌리기', () => {
  it.each([
    'SUM(B2:B10)', 'A2*$B$1', '\'1월 매출\'!C3+\'it\'\'s\'!$A1', 'VLOOKUP(A2,[1]Sheet1!$A$1:$B$9,2,0)', '\'[2]단가 표\'!B5', 'SUM(A:A,1:3,$C:$D)', 'IF(LOG10(A1)>1,"a""b(",#REF!)', 'Sheet1!#REF!+1',
    '표1[[#This Row],[단가]]*2', 'SUM(표1[[#All],[금액]:[부가세]])', '매출합계*1.1', '1월!A1+2월!B2', 'SUM(1월:12월!B5)', 'SUM(\'1월:12월\'!B5)', '{1,2;3,4}', '1E+5*.5', 'INDEX(A1:B5,MATCH("x",A1:A5,0),2)',
    'A1:INDEX(A:A,5)', '-A1%', 'A1#', 'XFD1048576', '[1]!이름', 'SUM(A1:A3 A2:B2)', '#N/A', 'FALSE()', '표_1[@[단 가]]', 'IFERROR(VLOOKUP(TRIM(A1),B:C,2,FALSE),"")',
  ])('%s', (text) => {
    expect(show(parse(text, 5, 4), 5, 4)).toBe(`=${text}`);
  });

  it('새 함수의 앞말(_xlfn.)은 엑셀 화면처럼 떼고 보인다', () => {
    expect(show(parse('_xlfn._xlws.FILTER(A1:A9,B1:B9="가")', 1, 3), 1, 3)).toBe('=FILTER(A1:A9,B1:B9="가")');
  });

  it('아래로 채운 식은 모두 같은 식이다', () => {
    const [a, b, c] = [parse('A2*$B$1', 2, 3), parse('A9*$B$1', 9, 3), parse('A9*$B$2', 9, 3)];
    expect(a.key).toBe(b.key);
    expect(a.key).not.toBe(c.key);
    expect(show(a, 9, 3)).toBe('=A9*$B$1');
  });

  it('함수마다 자리를 나눈다. 글자 안의 쉼표와 괄호는 세지 않는다', () => {
    const list = calls(parse('IF(A1="가,나(",VLOOKUP(TRIM(A1),B:C,2,0),"")', 1, 5));
    expect(list.map(x => [x.name, x.args.map(arg => arg.map(y => y.text).join(''))])).toEqual(expect.arrayContaining([
      ['IF', ['A1="가,나("', 'VLOOKUP(TRIM(A1),B:C,2,0)', '""']],
      ['VLOOKUP', ['TRIM(A1)', 'B:C', '2', '0']],
      ['TRIM', ['A1']],
    ]));
  });
});

describe('칸 주소', () => {
  it('열 이름과 번호', () => {
    expect([1, 26, 27, 702, 703, 16384].map(letters)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA', 'XFD']);
    expect(['A', 'AA', 'xfd'].map(column)).toEqual([1, 27, 16384]);
    expect([cell(3, 28), span({ r1: 1, c1: 1, r2: 2, c2: 3 })]).toEqual(['AB3', 'A1:C2']);
  });

  it.each([['매출', '매출!B2'], ['12월 매출', '\'12월 매출\'!B2'], ['1월', '\'1월\'!B2'], ['it\'s', '\'it\'\'s\'!B2'], ['AB12', '\'AB12\'!B2'], ['R1C1', '\'R1C1\'!B2'], ['RC', '\'RC\'!B2'], ['Sheet1', 'Sheet1!B2'], ['매출-2', '\'매출-2\'!B2']])('엑셀의 이름 상자에 붙여 넣을 주소: %s', (name, to) => {
    expect(address(name, 2, 2)).toBe(to);
  });
});
