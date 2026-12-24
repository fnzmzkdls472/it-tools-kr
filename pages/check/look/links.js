// 다른 파일과의 연결. 어느 파일에, 어느 칸에서 이어져 있는지. '연결 끊기'로 안 끊기는 것은 이름이나 규칙에 숨어 있다
import { parse } from '../formula.js';

const outside = (text) => {
  const found = parse(text, 1, 1).parts.find(x => x.book);
  return found ? found.book : 0;
};

export async function links({ book, formulas, spot }, rest) {
  const all = new Map(book.links.map((x, i) => [i + 1, { file: x.file, size: x.size, cells: [], count: 0, others: [] }]));
  const of = (n) => {
    all.has(n) || all.set(n, { file: typeof n === 'string' ? n : '', size: 0, cells: [], count: 0, others: [] });
    return all.get(n);
  };
  await formulas(rest, (sheet, i, one) => {
    new Set(one.parts.filter(x => x.book).map(x => x.book)).forEach((n) => {
      const x = of(n);
      x.count += 1;
      x.cells.length < 200 && x.cells.push(spot(sheet, i));
    });
  });
  const other = (text, where) => {
    const n = text ? outside(text) : 0;
    n && of(n).others.push(where);
  };
  book.names.forEach(x => other(x.text, { kind: 'name', name: x.name, hidden: x.hidden }));
  book.sheets.forEach((s, sheet) => {
    s.checks.forEach(x => x.formulas.forEach(f => other(f, { kind: 'check', sheet, at: x.at })));
    s.rules.forEach(x => x.formulas.forEach(f => other(f, { kind: 'rule', sheet, at: x.at })));
  });
  book.charts.forEach(x => x.formulas.forEach(f => other(f, { kind: 'chart', name: x.name.split('/').pop() })));
  const places = Array.from(all.values(), x => ({ ...x, unused: !x.count && !x.others.length, name: x.file.split(/[/\\]/).pop() }));
  return [
    ...places.length ? [{ id: 'links', rank: 2, count: places.length, places }] : [],
    ...book.pivots.some(x => x.outside) ? [{ id: 'pivots', rank: 1, count: book.pivots.filter(x => x.outside).length, places: [] }] : [],
  ];
}
