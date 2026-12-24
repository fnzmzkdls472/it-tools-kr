// 나눠 주는 본보기가 든 엑셀을 모두 가려 본다. 멈추지 않고, 바꾼 이름과 번호가 남지 않고, 식이 하나도 줄지 않아야 한다
import { expect, it } from 'vitest';
import { own } from '../check/make.mjs';
import { cover, read } from './try.mjs';

it.each(own('sample'))('%s', async (_, load) => {
  const bytes = load();
  const { made, book } = await cover(bytes);
  expect(made.left).toEqual([]);
  const before = (await read(bytes)).book;
  expect(book.sheets.map(s => [s.row.length, s.formula.filter(x => x >= 0).length])).toEqual(before.sheets.map(s => [s.row.length, s.formula.filter(x => x >= 0).length]));
}, 60000);
