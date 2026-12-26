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

  it('1904년부터 세는 파일도 같은 날짜가 된다. 시각과 길이는 그대로다', async () => {
    expect(await rowsOf([line(1462)], { late: true })).toEqual([['2026-12-03', '1899-12-30 09:05', '1900-01-05 18:30', '2026-12-03 09:05', 46359]]);
  });
});
