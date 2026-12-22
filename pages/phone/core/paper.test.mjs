import { describe, expect, it } from 'vitest';
import { fakeCanvas } from './fake-canvas.mjs';
import { paginate, paper } from './paper.js';

describe('fit', () => {
  const p = paper(fakeCanvas(), 2100); // 1mm 가 10점
  const name = '콜드브루 원액 무설탕 업소용 대용량 냉장 보관';

  it('들어가면 그대로 둔다', () => {
    expect(p.fit('우유', 60, { size: 10 })).toEqual({ size: 10, lines: ['우유'] });
  });

  it('길면 먼저 두 줄로 나누고, 그래도 넘치면 글자를 줄인다', () => {
    expect(p.fit(name, 45, { size: 10, lines: 2 })).toEqual({ size: 10, lines: ['콜드브루 원액 무설탕 업소용', '대용량 냉장 보관'] });
    const small = p.fit(name, 32, { size: 10, lines: 2 });
    expect(small.size).toBeLessThan(10);
    expect(small.lines.join(' ')).toBe(name);
  });

  it('띄어쓰기가 없으면 글자에서 나눈다', () => {
    const { lines } = p.fit('가'.repeat(30), 60, { size: 10, lines: 2 });
    expect(lines.map(s => s.length)).toEqual([18, 12]);
  });

  it('6.5pt 보다 작아지지 않는다', () => {
    const one = p.fit('9'.repeat(40), 10, { size: 10 });
    expect(one).toEqual({ size: 6.5, lines: ['9'.repeat(40)] });
    const two = p.fit('가'.repeat(200), 20, { size: 10, lines: 2 });
    expect([two.size, two.lines.length, two.lines[1].at(-1)]).toEqual([6.5, 2, '…']);
  });
});

describe('text', () => {
  it('어떤 글도 칸 너비를 넘지 않게 그린다', () => {
    const ctx = fakeCanvas();
    const p = paper(ctx, 1654);
    p.text('1,234,567,890,123', 10, 10, 12, 6, { align: 'right' });
    const [{ x, max }] = ctx.drawn;
    expect(x / p.k).toBeCloseTo(20);
    expect(max / p.k).toBeCloseTo(8);
  });
});

describe('paginate', () => {
  const room = (page, last) => (page ? 40 : 30) - (last ? 6 : 0);
  const count = n => paginate(Array(n).fill(1), room).map(([a, b]) => b - a);

  it('쪽마다 채우고 나머지를 마지막 쪽에 둔다', () => {
    expect(count(0)).toEqual([0]);
    expect(count(1)).toEqual([1]);
    expect(count(24)).toEqual([24]);
    expect(count(64)).toEqual([30, 34]);
    expect(count(150)).toEqual([30, 40, 40, 38, 2]);
  });

  it('합계만 혼자 다음 쪽으로 가지 않는다', () => {
    for (let n = 1; n < 300; n++) {
      const pages = count(n);
      expect(pages.reduce((a, b) => a + b)).toBe(n);
      expect(pages.length === 1 || pages.at(-1) >= 2, `${n}줄`).toBe(true);
      pages.forEach((lines, page) => expect(lines).toBeLessThanOrEqual(room(page, page === pages.length - 1)));
    }
  });

  it('줄 높이가 저마다 달라도 된다', () => {
    expect(paginate([10, 10, 10, 10, 20, 10], room)).toEqual([[0, 3], [3, 4], [4, 6]]);
  });
});
