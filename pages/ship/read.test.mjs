import { describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { readFile } from './read.js';

const DAY = { styles: ['yyyy-mm-dd', 'hh:mm', '[h]:mm', 'yyyy-mm-dd hh:mm'] };
const rowsOf = async (rows, more) => (await readFile(make({ 기록: { rows } }, { ...DAY, ...more }), { name: '기록.xlsx' })).sheets[0].rows;

describe('날짜와 시각을 글로 읽기', () => {
  // 46359 = 2026-12-03, 0.378472… = 09:05, 6.770833… = 162시간 30분
  const line = shift => [{ v: 46359 - shift, s: 1 }, { v: 545 / 1440, s: 2 }, { v: 9750 / 1440, s: 3 }, { v: 46359 - shift + 545 / 1440, s: 4 }, 46359];

  it('1900년부터 세는 보통 파일', async () => {
    expect(await rowsOf([line(0)])).toEqual([['2026-12-03', '1899-12-30 09:05', '1900-01-05 18:30', '2026-12-03 09:05', 46359]]);
  });

  it('0만 이어 적은 모양의 숫자는 빠진 0을 채워 읽는다. 다른 모양은 숫자 그대로다', async () => {
    const styles = ['0000', '000000-0000000', '000-00-00000', '#,##0'];
    expect((await readFile(make({ 명단: { rows: [[{ v: 7, s: 1 }, { v: 304053234567, s: 2 }, { v: 1234560, s: 3 }, { v: 1200, s: 4 }]] } }, { styles }), { name: '명단.xlsx' })).sheets[0].rows).toEqual([['0007', '0304053234567', '0001234560', 1200]]);
  });

  it('값에 따라 자릿수가 다른 모양이면 그 값에 맞는 쪽으로 채운다. 사업자등록번호와 주민등록번호를 한 칸에 적은 명단이다', async () => {
    const both = [1001234560, 304053234567, 9001321234567];
    for (const code of ['[>9999999999]000000-0000000;000-00-00000', '[<=9999999999]000-00-00000;000000-0000000', '[>9999999999]000000\\-0000000;000\\-00\\-00000']) {
      const { sheets: [{ rows }] } = await readFile(make({ 명단: { rows: [both.map(v => ({ v, s: 1 }))] } }, { styles: [code] }), { name: '명단.xlsx' });
      expect(rows[0].map(String), code).toEqual(['1001234560', '0304053234567', '9001321234567']);
    }
    // 한쪽이 0만 이어 적은 모양이 아니면 그쪽은 그대로다
    const { sheets: [{ rows }] } = await readFile(make({ 명단: { rows: [both.map(v => ({ v, s: 1 }))] } }, { styles: ['[>9999999999]000000-0000000;General'] }), { name: '명단.xlsx' });
    expect(rows[0]).toEqual([1001234560, '0304053234567', '9001321234567']);
  });

  it('숨긴 열과, 값이 빈 식이 든 칸을 알려 준다', async () => {
    const [one] = (await readFile(make({ 명단: { rows: [['이름', '번호', { f: '""', v: '' }], ['김보기', 1, { f: 'B2', v: 1 }]], head: '<cols><col min="2" max="2" hidden="1"/><col min="4" max="16384" hidden="1"/></cols>' } }), { name: '명단.xlsx' })).sheets;
    expect([one.blind, one.shut, one.tucked]).toEqual([[[0, 2]], [[2, 2], [4, 16384]], [1]]);
  });

  it('끝이 잘린 엑셀은 받다가 끊긴 것이라고 알린다', async () => {
    const whole = make({ 명단: { rows: [['이름'], ['김보기']] } });
    await expect(readFile(whole.slice(0, whole.length * 0.7), { name: '명단.xlsx' })).rejects.toThrow('torn');
  });

  it('1904년부터 세는 파일도 같은 날짜가 된다. 시각과 길이는 그대로다', async () => {
    expect(await rowsOf([line(1462)], { late: true })).toEqual([['2026-12-03', '1899-12-30 09:05', '1900-01-05 18:30', '2026-12-03 09:05', 46359]]);
  });
});
