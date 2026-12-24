// 아래로(또는 옆으로) 끌어 채운 식 사이에 혼자 다른 칸: 숫자로 덮어쓴 것, 식이 다른 것, 식이 빠진 것
import { EMPTY, ERROR, NUMBER } from '../book.js';
import { cell, show } from '../formula.js';
import { close } from '../value.js';

const FEW = 4; // 같은 식이 이만큼은 이어져야 '원래 식'이라고 본다
const LONG = 8; // 맨 끝 칸이 이상한지 볼 때는 더 길어야 한다
const SUMS = /^(?:SUM|SUBTOTAL|AGGREGATE|AVERAGE|COUNTA?|MAX|MIN)$/;

export async function odd(tools, rest) {
  const found = { typed: [], missing: [], differs: [] };
  for (const sheet of tools.book.sheets.keys()) {
    await inSheet(tools, sheet, found, rest);
  }
  const rank = { typed: 3, missing: 3, differs: 2 };
  return Object.entries(found).filter(([, places]) => places.length).map(([id, places]) => ({ id, rank: rank[id], count: places.reduce((n, x) => n + (x.rows ?? 1), 0), places }));
}

async function inSheet({ book, trace, evaluate, spot, isDate, isTotal, alike, at }, sheet, found, rest) {
  const s = book.sheets[sheet];
  const seen = new Set();
  const formulaAt = (id, row, col) => show(book.formulas[id], row, col);
  const sumsUp = id => trace.callsOf(book.formulas[id]).some(({ name }) => SUMS.test(name));

  // 식대로면 얼마인지. 곁에 있는 같은 식을 셈해 보아 엑셀이 낸 값과 같을 때만 말한다
  const expected = (id, row, col, friends) => {
    const one = book.formulas[id];
    const sure = friends.some((k) => {
      const v = evaluate(sheet, s.row[k], s.col[k], one);
      return v !== undefined && s.kind[k] !== ERROR && close(v, s.kind[k] === EMPTY ? 0 : s.value[k]);
    });
    return sure ? evaluate(sheet, row, col, one) : undefined;
  };

  // 식 id 가 이어지는 가운데 있는 칸 i. friends 는 바로 앞뒤에 있는, 식이 맞는 칸이다
  const report = (i, id, friends, down) => {
    const [row, col] = [s.row[i], s.col[i]];
    if (seen.has(i) || isTotal(sheet, row)) {
      return;
    }
    const should = expected(id, row, col, friends);
    const same = should !== undefined && s.kind[i] !== ERROR && close(should, s.value[i]);
    const more = { rule: formulaAt(id, row, col), should: same || typeof should !== 'number' ? undefined : should, same };
    if (s.formula[i] < 0) {
      if (s.kind[i] === NUMBER && isDate(s, i) === isDate(s, friends[0])) {
        seen.add(i);
        found.typed.push(spot(sheet, i, more));
      }
      return;
    }
    // 소계 줄이거나, 다른 방향으로 같은 식이 이어지는 칸이면 원래 그런 칸이다
    const [a, b] = down ? [at(sheet, row, col - 1), at(sheet, row, col + 1)] : [at(sheet, row - 1, col), at(sheet, row + 1, col)];
    const belongs = [a, b].some(k => k >= 0 && s.formula[k] === s.formula[i]);
    if (!belongs && sumsUp(s.formula[i]) === sumsUp(id)) {
      seen.add(i);
      found.differs.push(spot(sheet, i, more));
    }
  };

  // 한 줄로 이어진 칸들에서 A A A x A A 를 찾는다
  const scan = (list, down) => {
    const runs = [];
    list.forEach((i, n) => {
      const id = s.formula[i];
      const last = runs[runs.length - 1];
      last && last.id === id ? last.to = n : runs.push({ id, from: n, to: n });
    });
    const count = new Map();
    list.forEach(i => count.set(s.formula[i], (count.get(s.formula[i]) ?? 0) + 1));
    const [main, many] = Array.from(count).filter(([id]) => id >= 0).sort((a, b) => b[1] - a[1])[0] ?? [-1, 0];
    if (many < FEW) {
      return;
    }
    runs.forEach((run, n) => {
      if (run.id < 0 || count.get(run.id) < FEW) {
        return;
      }
      const next = runs.findIndex((x, k) => k > n && k <= n + 6 && x.id === run.id);
      if (next > 0) {
        const between = list.slice(run.to + 1, runs[next].from);
        const around = run.to - run.from + 1 + runs[next].to - runs[next].from + 1;
        // 되풀이되는 모양(셋째 줄마다 다른 식 같은 것)은 일부러 그렇게 만든 표다
        const rare = between.every(i => count.get(s.formula[i]) * 3 <= count.get(run.id));
        if (around >= FEW && between.length * 3 <= around && rare) {
          between.forEach(i => report(i, run.id, [list[run.to], list[runs[next].from]], down));
        }
      }
    });
    // 맨 끝의 한두 칸만 숫자로 적힌 것. 그 아래의 합계 줄은 빼고 본다
    const n = runs.findIndex(x => x.id === main && x.to - x.from + 1 >= LONG);
    const [last, after, ...below] = n < 0 ? [] : runs.slice(n);
    if (down && after?.id === -1 && after.to - after.from < 2 && below.every(x => isTotal(sheet, s.row[list[x.from]]))) {
      list.slice(after.from, after.to + 1).filter(i => alike(sheet, s.row[list[last.to]], s.row[i], s.col[i]) >= 0.8).forEach(i => report(i, main, [list[last.to]], down));
    }
  };

  // 다른 칸은 다 적혀 있는데 식만 빠진 줄. row 부터 몇 줄이나 그런지
  const empty = (id, friend, row) => {
    const col = s.col[friend];
    const holds = (r) => {
      const need = trace.uses(sheet, r, col, book.formulas[id].parts).filter(x => x.sheet === sheet && x.r1 === r && x.r2 === r && x.c1 === x.c2 && x.c1 !== col);
      const kinds = need.map(x => at(sheet, r, x.c1));
      return need.length > 0 && kinds.every(k => k >= 0 && s.kind[k] === NUMBER) && at(sheet, r, col) < 0 && !isTotal(sheet, r) && alike(sheet, s.row[friend], r, col) >= 0.7;
    };
    let rows = 0;
    while (rows < 5000 && holds(row + rows)) {
      rows += 1;
    }
    if (rows) {
      const should = expected(id, row, col, [friend]);
      found.missing.push({ sheet, row, col, at: cell(row, col), to: cell(row + rows - 1, col), rows, shown: '', formula: '', rule: formulaAt(id, row, col), should: typeof should === 'number' ? should : undefined });
    }
  };

  for (const list of s.cols.values()) {
    await rest();
    let line = [];
    list.forEach((i, n) => {
      line.push(i);
      const next = list[n + 1];
      if (next === undefined || s.row[next] - s.row[i] > 1) {
        const id = s.formula[i];
        const run = id >= 0 && line.length >= FEW && line.slice(-FEW).every(k => s.formula[k] === id);
        run && empty(id, i, s.row[i] + 1);
        line.length > FEW && scan(line, true);
        line = [];
      }
    });
  }
  let line = [];
  s.row.forEach((row, i) => {
    line.push(i);
    if (s.row[i + 1] !== row || s.col[i + 1] !== s.col[i] + 1) {
      line.length > FEW && scan(line, false);
      line = [];
    }
  });
}
