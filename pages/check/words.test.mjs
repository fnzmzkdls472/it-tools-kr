// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { answer, reason } from './answer.js';
import { Shut } from './book.js';
import { inspect } from './inspect.js';
import { cards, make, open, times } from './make.mjs';
import { marks } from './marks.js';
import { NOT, bytes, onward, shut, sizes, summary, words } from './words.js';

describe('검사 쪽의 본보기', () => {
  it(' 여섯 가지가 나오고, 바꿀 식까지 말한다', async () => {
    const one = await answer(open('check-sample.xlsx'));
    expect(one.cards.map(x => [x.id, x.swap?.at, x.swap?.to])).toEqual([
      ['error', 'E29', '=VLOOKUP(TRIM(C29),단가표!$A$4:$B$16,2,FALSE)'],
      ['short', 'F46', '=SUM(F4:F45)'],
      ['text', undefined, undefined],
      ['typed', 'F18', '=D18*E18'],
      ['spelling', undefined, undefined],
      ['doubles', undefined, undefined],
    ]);
    expect(one.errors).toMatch(/^오류가 난 칸은 \d+곳인데, 시작한 곳은 1곳입니다\./);
    expect(one).toMatchObject({ waiting: false });
    structuredClone(one); // 작업자가 화면에 넘길 수 있는 값뿐이다
  });
});

describe('찾은 것을 말로', () => {
  it('한 시트뿐이면 시트 이름을 적지 않고, 여럿이면 적는다', async () => {
    const rows = [[100, 0, { f: 'A1/B1', e: '#DIV/0!' }]];
    const line = async sheets => (await cards(sheets))[0].lines[0];
    expect(await line({ 표: { rows } })).toBe('나누는 B1 칸이 0입니다.');
    expect(await line({ 표: { rows }, 둘째: {} })).toBe('나누는 표 시트 B1 칸이 0입니다.');
  });

  it('줄을 바꿔 적은 식은 한 줄로 이어 준다. 여러 줄이면 엑셀에서 여러 칸으로 갈라져 붙는다', async () => {
    const [card] = await cards({ 표: { rows: [['가\n나', 0, { f: 'IF(A1="가\n나",\n   100/B1,\n0)', e: '#DIV/0!' }]] } });
    expect(card.swap.to).toBe('=IF(B1=0,"",IF(A1="가\n나", 100/B1, 0))');
  });

  it('칸이 이백 곳을 넘으면 이백 곳까지만 주고 나머지는 몇 곳인지 말한다', async () => {
    const [card] = await cards({ 표: { rows: [['금액'], ...times(260, r => [`${r}원`]), [{ f: 'SUM(A2:A261)', v: 0 }]] } });
    expect([card.id, card.places.length, card.more]).toEqual(['text', 200, 60]);
    expect(card.title).toBe('숫자처럼 보이지만 글자인 칸이 260곳 있습니다');
  });

  it('주민등록번호는 결과의 어디에도 적지 않는다', async () => {
    const one = await answer(make({ 명단: { rows: [['이름', '번호'], ['김하나', '900101-1234567']] } }));
    expect(one.before).toEqual(['주민등록번호처럼 생긴 칸: 명단 1칸']);
    expect(JSON.stringify(one)).not.toContain('1234567');
  });

  it('파일이 큰 까닭은 큰 것부터 적는다', async () => {
    const report = await inspect(make({ 표: { rows: times(400, r => [r, r]) } }, { more: [['xl/media/image1.png', 'x'.repeat(90000)]] }));
    const list = sizes(report);
    expect(list[0]).toMatchObject({ name: '그림', size: '88KB' });
    expect(list.map(x => x.share)).toEqual(list.map(x => x.share).sort((a, b) => b - a));
    expect([bytes(1), bytes(2048), bytes(5 * 1048576)]).toEqual(['1KB', '2KB', '5.0MB']);
  });

  it('비어 보이는 말이나 셈이 안 된 숫자가 섞이지 않는다', async () => {
    const report = await inspect(open('check-sample.xlsx'));
    expect(JSON.stringify([words(report), summary(report)])).not.toMatch(/undefined|NaN|\[object|null/);
  });
});

describe('바뀐 자리', () => {
  it('새로 들어간 것만 짚는다', () => {
    expect(marks('=VLOOKUP(A2,표!A2:B9,2,0)', '=VLOOKUP(TRIM(A2),표!A2:B9,2,0)').filter(x => x[1]).map(x => x[0]).join('')).toBe('TRIM()');
    expect(marks('=SUM(E4:E13)', '=SUM(E4:E15)').filter(x => x[1])).toEqual([['E15', true]]);
    expect(marks('', '=A1*2')).toEqual([['=A1*2', false]]);
    expect(marks('=A1', '=A1')).toEqual([['=A1', false]]);
  });
});

describe('열지 못한 파일', () => {
  const start = (...list) => Uint8Array.from({ length: 600 }, (_, i) => list[i] ?? 0);
  const text = say => new TextEncoder().encode(say.padEnd(600, ' '));
  it.each([
    ['empty', new Uint8Array(0)],
    ['html', text('<html><head><meta charset="utf-8"></head><body><table><tr><td>거래내역</td></tr></table>')],
    ['xml', text('<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet">')],
    ['pdf', text('%PDF-1.7')],
    ['other', text('아무 글')],
    ['other', start(0x50, 0x4B, 3, 4)],
  ])('%s', async (why, file) => {
    const error = await answer(file).catch(x => x);
    expect(error).toBeInstanceOf(Shut);
    expect(reason(error)).toBe(why);
    expect(shut(why)).toBe(NOT[why]);
  });

  it('까닭을 모르는 것도 말을 한다', () => {
    expect(reason(new RangeError('x'))).toBe('big');
    expect(reason(new TypeError('x'))).toBe('other');
    expect(shut('처음 보는 까닭')).toBe(NOT.other);
  });

  it('여기서 못 읽는 파일을 받아 주는 쪽으로 이어 준다', () => {
    expect(['html', 'xml', 'torn', 'other', '처음 보는 까닭'].map(why => onward(why)[0])).toEqual(Array(5).fill('/excel/repair'));
    expect(onward('csv')[0]).toBe('/excel/csv');
    expect(['password', 'drm', 'xls', 'pdf', 'big'].map(onward)).toEqual(Array(5).fill(undefined));
  });
});
