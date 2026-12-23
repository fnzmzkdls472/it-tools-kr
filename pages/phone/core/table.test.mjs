// 표를 쪽에 나누기: 줄이 끊기지 않고, 넘어간 쪽에 표 머리가 다시 나오고, 떨어지면 안 되는 것은 함께 간다
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from './fake-canvas.mjs';
import { A4, paper } from './paper.js';
import { HEAD, flow, gap, paint, row } from './table.js';

const p = paper(fakeCanvas(), 1000, A4);
const block = (name, height, more) => ({ name, height, draw() {}, ...more });
const names = pages => pages.map(list => list.map(({ name }) => name).filter(Boolean).join(' '));

describe('표', () => {
  it('넘치는 줄은 다음 쪽으로 가고, 표 머리를 다시 적는다', () => {
    const head = block('머리', 10, { join: true });
    const pages = flow([head, ...[1, 2, 3, 4, 5].map(n => block(`줄${n}`, 20, { head }))], page => (page ? 5 : 15), 80);
    expect(names(pages)).toEqual(['머리 줄1 줄2', '머리 줄3 줄4 줄5']);
    expect(pages[0].map(({ y }) => y)).toEqual([15, 25, 45]);
    expect(pages[1].map(({ y }) => y)).toEqual([5, 15, 35, 55]);
  });

  it('머리와 첫 줄은 떨어지지 않고, 표 사이의 빈틈도 다음 표와 함께 간다', () => {
    const head = block('머리', 10, { join: true });
    const pages = flow([block('위', 60), gap(4), head, block('줄1', 10, { head })], () => 0, 80);
    expect(names(pages)).toEqual(['위', '머리 줄1']);
  });

  it('한 쪽보다 긴 줄도 버리지 않는다', () => {
    expect(names(flow([block('앞', 10), block('긴 줄', 500), block('뒤', 10)], () => 0, 80))).toEqual(['앞', '긴 줄', '뒤']);
  });

  it('줄의 높이는 가장 긴 글에 맞고, 한 표에는 테두리를 하나만 두른다', () => {
    const short = row(p, 10, [[40, '이름', HEAD], [60, '짧은 글']], { least: 8, frame: 'a' });
    const long = row(p, 10, [[40, '이름', HEAD], [60, '긴 글이 여러 줄이 되도록 적습니다. '.repeat(5)]], { least: 8, frame: 'a' });
    const other = row(p, 10, [[100, '다른 표']], { frame: 'b' });
    expect(short.height).toBe(8);
    expect(long.height).toBeGreaterThan(20);
    const boxes = [];
    const brush = { ...p, box: (x, y, w, h, look) => look.thick && boxes.push([x, y, w, Math.round(h * 10) / 10]), text() {} };
    const [list] = flow([short, long, other], () => 0, 280);
    paint(brush, list, 10, 100, new Map());
    expect(boxes).toEqual([[10, 0, 100, Math.round((short.height + long.height) * 10) / 10], [10, short.height + long.height, 100, 8]]);
  });
});
