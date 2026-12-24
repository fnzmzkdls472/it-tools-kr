// @vitest-environment node
// 우리가 나눠 주는 엑셀에서 틀린 곳이 나오면, 엑셀이 틀렸거나 검사가 괜한 말을 하는 것이다. 식이 많아서 한참 걸린다(빈 파일과 본보기를 나눠서 함께 돌린다)
import { describe, expect, it } from 'vitest';
import { answer } from './answer.js';
import { own } from './make.mjs';

describe('우리가 나눠 주는 엑셀', () => {
  it.each(own('sample'))('%s 에서는 틀린 곳이 나오지 않는다', async (name, open) => {
    const { cards, formulas } = await answer(open());
    expect(cards.filter(x => x.rank > 1).map(x => x.title)).toEqual([]);
    expect(formulas).toBeGreaterThan(name.startsWith('mask') ? 3 : 1000); // 읽기는 다 읽었다. 가리기의 본보기는 이름표라서 식이 넷뿐이다
  }, 30000);
});
