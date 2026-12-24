// 순환 참조: 식이 돌고 돌아 자기 자신을 보는 것. 엑셀은 셈을 못 하고 0 을 보인다
// 큰 자리(B:B)를 보는 식이 많아도 느려지지 않게, 열마다 칸들을 나무로 묶어 두고 묶음을 가리킨다
import { ERROR, from } from '../book.js';

// 괄호 안의 칸을 보기만 하고 값은 쓰지 않는 함수. OFFSET 은 첫째 자리만 그렇다
const LOOKS = /^(?:ROWS?|COLUMNS?|AREAS|SHEETS?|CELL|ISFORMULA|FORMULATEXT)$/;

export async function loops(tools, rest) {
  const { book, trace, spot, at, rewrite } = tools;
  const { sheets } = book;
  tools.ring = new Set(); // 고리에 든 칸들. 오류의 까닭을 말할 때 쓴다

  // 칸마다, 묶음마다 번호를 매긴다
  const base = [];
  let size = 0;
  sheets.forEach((s) => {
    base.push(size);
    size += s.row.length;
  });
  const cells = size;
  const trees = sheets.map(s => new Map(Array.from(s.cols, ([col, list]) => [col, list.filter(i => s.formula[i] >= 0)]).filter(([, list]) => list.length)));
  const owners = [];
  trees.forEach((cols, sheet) => cols.forEach((list, col) => {
    cols.set(col, { list, start: size });
    owners.push({ start: size, sheet, list });
    size += list.length * 2;
  }));
  const ownerOf = (node) => {
    let [a, b] = [0, owners.length - 1];
    while (a < b) {
      const m = (a + b + 1) >> 1;
      owners[m].start <= node ? (a = m) : (b = m - 1);
    }
    return owners[a];
  };
  const sheetOf = (node) => {
    let n = base.length - 1;
    while (base[n] > node) {
      n -= 1;
    }
    return n;
  };

  // INDEX(자리, 2, 1) 처럼 몇 번째인지 숫자로 적힌 것은 그 칸 하나만 본다
  const pick = (args) => {
    const [area, ...at] = args.map(arg => arg.filter(x => x.kind !== 'space'));
    const n = at.map(arg => arg.length === 1 && arg[0].kind === 'number' ? Number(arg[0].text) : arg.length ? Number.NaN : 0);
    const [x] = area;
    if (area.length !== 1 || x.kind !== 'ref' || x.all || x.one || !n.length || n.some(Number.isNaN)) {
      return undefined;
    }
    const flat = x.r1 === x.r2 && x.R1 === x.R2 && n.length === 1;
    const [r, c] = flat ? [1, n[0]] : [n[0], n[1] ?? 0];
    const line = r ? { r1: x.r1 + r - 1, r2: x.r1 + r - 1, R2: x.R1 } : {};
    return { ...x, ...line, ...c ? { c1: x.c1 + c - 1, c2: x.c1 + c - 1, C2: x.C1 } : {} };
  };
  // 식마다 값을 쓰는 조각만 남긴다
  const parts = new Map();
  const real = (id) => {
    if (!parts.has(id)) {
      const one = book.formulas[id];
      const [skip, instead] = [new Set(), []];
      trace.callsOf(one).forEach(({ name, args }) => {
        const one1 = name === 'INDEX' ? pick(args) : undefined;
        one1 && instead.push(one1);
        (LOOKS.test(name) ? args : name === 'OFFSET' || one1 ? args.slice(0, 1) : []).flat().forEach(x => skip.add(x));
      });
      parts.set(id, [...one.parts.filter(x => (x.kind === 'ref' || x.kind === 'name' || x.kind === 'table') && !skip.has(x)), ...instead]);
    }
    return parts.get(id);
  };
  const next = (node) => {
    if (node >= cells) {
      const { start, sheet, list } = ownerOf(node);
      const k = node - start;
      return k >= list.length ? [base[sheet] + list[k - list.length]] : [start + 2 * k, start + 2 * k + 1];
    }
    const sheet = sheetOf(node);
    const [s, i] = [sheets[sheet], node - base[sheet]];
    const to = [];
    for (const area of trace.uses(sheet, s.row[i], s.col[i], real(s.formula[i]))) {
      const there = sheets[area.sheet];
      for (const [col, { list, start }] of trees[area.sheet]) {
        if (col < area.c1 || col > area.c2) {
          continue;
        }
        let [a, b] = [from(there, list, area.r1) + list.length, from(there, list, area.r2 + 1) + list.length];
        for (; a < b; a >>= 1, b >>= 1) {
          if (a & 1) {
            to.push(start + a);
            a += 1;
          }
          if (b & 1) {
            b -= 1;
            to.push(start + b);
          }
        }
      }
    }
    return to;
  };

  // 서로 닿는 것끼리 묶는다(타잔). 되부르지 않고 쌓아서 한다
  const [low, order, on] = [new Int32Array(size), new Int32Array(size), new Uint8Array(size)];
  const [stack, rings] = [[], []];
  let [n, steps] = [0, 0];
  for (const [sheet, s] of sheets.entries()) {
    for (let i = 0; i < s.row.length; i++) {
      if (s.formula[i] < 0 || order[base[sheet] + i]) {
        continue;
      }
      const work = [];
      const enter = (node) => {
        n += 1;
        order[node] = n;
        low[node] = n;
        stack.push(node);
        on[node] = 1;
        work.push({ node, to: next(node), at: 0 });
      };
      enter(base[sheet] + i);
      while (work.length) {
        steps += 1;
        if (steps % 20000 === 0) {
          await rest();
        }
        const top = work[work.length - 1];
        if (top.at < top.to.length) {
          const to = top.to[top.at];
          top.at += 1;
          if (!order[to]) {
            enter(to);
          }
          else if (on[to]) {
            low[top.node] = Math.min(low[top.node], order[to]);
          }
          continue;
        }
        work.pop();
        const parent = work[work.length - 1];
        if (parent) {
          low[parent.node] = Math.min(low[parent.node], low[top.node]);
        }
        if (low[top.node] === order[top.node]) {
          const ring = stack.splice(stack.lastIndexOf(top.node));
          ring.forEach((node) => {
            on[node] = 0;
          });
          ring.length > 1 && rings.push(ring);
        }
      }
    }
  }
  if (!rings.length) {
    return [];
  }

  // 고리마다 가장 짧게 한 바퀴 도는 길을 찾는다
  const around = (ring) => {
    const inside = new Set(ring);
    const start = Math.min(...ring.filter(node => node < cells));
    const back = new Map();
    let line = [start];
    while (line.length) {
      const after = [];
      for (const node of line) {
        for (const to of next(node)) {
          if (to === start) {
            const way = [];
            for (let x = node; x !== start; x = back.get(x)) {
              way.unshift(x);
            }
            return [start, ...way].filter(x => x < cells);
          }
          if (inside.has(to) && !back.has(to)) {
            back.set(to, node);
            after.push(to);
          }
        }
      }
      line = after;
    }
    return [start];
  };
  // =SUM(E2:E10) 이 E10 에 있으면 E2:E9 로 줄인 식
  const without = ({ sheet, row, col }) => {
    const s = sheets[sheet];
    const i = at(sheet, row, col);
    const swaps = trace.uses(sheet, row, col, real(s.formula[i])).filter(x => x.sheet === sheet && x.part.kind === 'ref' && !x.part.all && !x.part.one && row >= x.r1 && row <= x.r2 && col >= x.c1 && col <= x.c2).map(({ part, r1, r2, c1, c2 }) => {
      const less = row === r2 && r1 < r2 ? { r2: part.r2 - 1 } : row === r1 && r1 < r2 ? { r1: part.r1 + 1 } : col === c2 && c1 < c2 ? { c2: part.c2 - 1 } : col === c1 && c1 < c2 ? { c1: part.c1 + 1 } : undefined;
      return less && [part, { ...part, ...less }];
    });
    return swaps.length && swaps.every(Boolean) ? rewrite(sheet, i, swaps) : undefined;
  };
  const places = rings.map((ring) => {
    const all = ring.filter(node => node < cells);
    const way = (all.length > 5000 ? all.slice(0, 1) : around(ring)).map((node) => {
      const sheet = sheetOf(node);
      return spot(sheet, node - base[sheet]);
    });
    const stuck = all.some((node) => {
      const [s, i] = [sheets[sheetOf(node)], node - base[sheetOf(node)]];
      return s.value[i] === 0 || s.value[i] === '' || s.kind[i] === ERROR;
    });
    all.forEach(node => tools.ring.add(`${sheetOf(node)}|${node - base[sheetOf(node)]}`));
    return { ...way[0], way: way.slice(0, 12), many: all.length, stuck: stuck || book.stale, better: all.length === 1 ? without(way[0]) : undefined };
  });
  // 값이 모두 제대로 나와 있으면 IF 같은 것으로 갈려서 지금은 돌지 않는 고리다
  const [stuck, calm] = [places.filter(x => x.stuck), places.filter(x => !x.stuck)];
  return [
    ...stuck.length ? [{ id: 'loop', rank: book.loops ? 2 : 3, count: stuck.length, places: stuck, on: book.loops }] : [],
    ...calm.length ? [{ id: 'calm', rank: 1, count: calm.length, places: calm, on: book.loops }] : [],
  ];
}
