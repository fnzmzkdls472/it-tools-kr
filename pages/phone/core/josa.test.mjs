import { expect, it } from 'vitest';
import { eul } from './josa.js';

it('받침에 맞는 말을 붙인다', () => {
  expect(['이름', '전화', '운행 27개', '마감 3번', '근무표 1장', '주문 2건', 'AS'].map(eul)).toEqual(['이름을', '전화를', '운행 27개를', '마감 3번을', '근무표 1장을', '주문 2건을', 'AS를']);
});
