// 찾은 것을 엑셀로 적는다
import { inBatches, write } from '../rescue/grid.js';
import { widths } from '../ship/out.js';
import { fullName, gapOf } from './diff.js';

// [시트 이름, 줄들]
export function pages({ a, b, both, onlyA, onlyB, got, from, to }) {
  const keys = got.keys.map(n => both[n].name);
  const heads = table => table.names.map((x, i) => x || `${i + 1}번째 칸`);
  const lines = (table, list) => [['엑셀의 줄', ...heads(table)], ...list.map(r => [table.rows[r].at + 1, ...table.rows[r].cells])];
  const cells = got.changed.flatMap(x => x.cells.map((c) => {
    const gap = gapOf(c.from, c.to);
    return [a.rows[x.a].at + 1, b.rows[x.b].at + 1, fullName(b, 'b', x.b, both, got.keys, x.cells.map(y => y.n)), c.name, c.from, c.to, gap ?? ''];
  }));
  const named = list => list.map(x => x.name).join(', ');
  const about = [
    ['', '먼저 것', '나중 것'],
    ['파일', from.file, to.file],
    ['시트', from.sheet, to.sheet],
    ['줄 수', a.rows.length, b.rows.length],
    [],
    ['같은 줄', got.same],
    ['달라진 줄', got.changed.length],
    ['달라진 칸', cells.length],
    ['새로 생긴 줄', got.added.length],
    ['빠진 줄', got.removed.length],
    [],
    ['짝지은 칸', keys.join(', ') || '줄 전체'],
    ...got.skip.length ? [['견주지 않은 칸', got.skip.map(n => both[n].name).join(', ')]] : [],
    ...onlyA.length ? [['먼저 것에만 있는 칸', named(onlyA)]] : [],
    ...onlyB.length ? [['나중 것에만 있는 칸', named(onlyB)]] : [],
  ];
  return [
    ['정리', about],
    ...cells.length ? [['달라진 칸', [['먼저 것의 줄', '나중 것의 줄', keys.join(', ') || '줄', '칸', '먼저', '나중', '차이'], ...cells]]] : [],
    ...got.added.length ? [['새로 생긴 줄', lines(b, got.added)]] : [],
    ...got.removed.length ? [['빠진 줄', lines(a, got.removed)]] : [],
  ];
}

export async function book(now) {
  return write(pages(now).map(([name, rows]) => ({
    name,
    head: 0,
    count: rows.length,
    calm: name === '정리',
    // 글자로 적힌 숫자와 섞인 칸은 글로 둔다. 그래야 0012 가 12 로 바뀌지 않는다
    columns: widths(rows).map((wide, i) => ({ type: rows.slice(1).some(x => typeof x[i] === 'string' && x[i]) ? 'text' : 'number', form: '', wide })),
    batches: inBatches(rows.map(x => (x.length ? x : ['']))),
  })));
}
