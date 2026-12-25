// 읽은 칸이 맞는지 대장의 합계로 확인한다. 지급 항목을 더하면 지급합계, 공제 항목을 더하면 공제합계, 둘을 빼면 실지급액이어야 한다
// 이름만으로 모르는 칸은 모든 사람의 합계가 맞아떨어지는 쪽으로 정하고, 그래도 맞지 않는 사람은 맞지 않는다고 적는다
import { won } from './amount.js';

const NEAR = 3; // 소수점 때문에 어긋날 수 있는 돈(원)
const SAMPLE = 60; // 칸의 뜻을 정할 때 보는 사람
const sums = (row, list) => list.reduce((n, [i, sign = 1]) => n + sign * (row[i] ?? 0), 0);

// 사람마다 칸의 돈. 비었거나 글이면 null
export function numbersOf({ columns, people }) {
  return people.map(({ cells }) => columns.map((_, i) => {
    const n = won(cells[i]);
    return Number.isFinite(n) ? n : null;
  }));
}

// 떼는 돈을 모두 음수(-109,250)로 적은 대장. 양수로 바꿔 놓고 본다. 그 안의 양수는 돌려준 돈이 된다
function upright(columns, rows) {
  const count = (i, sign) => rows.filter(row => row[i] && Math.sign(row[i]) === sign).length;
  const minus = i => count(i, -1) > count(i, 1) * 4;
  const cuts = columns.map((x, i) => i).filter(i => columns[i].kind === 'cut' && !['settle'].includes(columns[i].key));
  if (cuts.length < 1 || cuts.filter(minus).length * 2 <= cuts.filter(i => rows.some(row => row[i])).length) {
    return rows;
  }
  const turn = new Set(columns.map((x, i) => i).filter(i => columns[i].kind === 'cut' || (columns[i].kind === 'sum' && minus(i))));
  return rows.map(row => row.map((n, i) => turn.has(i) && n ? -n : n));
}

// ---- 합계 칸 고르기
// 이름이 '합계' 나 '지급액' 뿐이면 무슨 합계인지 모른다. 셋(지급합계, 공제합계, 실지급액)이 가장 많은 사람에게 맞는 짝을 고른다
function pickSums(columns, rows) {
  const used = columns.map((x, i) => i).filter(i => columns[i].kind === 'sum' && rows.some(row => row[i]));
  const firstCut = columns.findIndex(x => x.kind === 'cut');
  const order = (a, b) => columns[a].o - columns[b].o || columns[a].c - columns[b].c;
  const can = (key, i) => {
    const mine = columns[i].key;
    return mine === key ? 0 : mine === 'any' ? 1 : mine === 'paid' ? (key === 'cut' ? 9 : 1) : mine === 'part' ? 4 : columns[i].soft ? 2 : 9;
  };
  const pool = key => [undefined, ...used.filter(i => can(key, i) < 9)];
  const [earn, cut] = ['earn', 'cut'].map(kind => columns.map((x, i) => [i]).filter(([i]) => columns[i].kind === kind));
  let best = { score: Number.NEGATIVE_INFINITY };
  for (const g of pool('earn')) {
    for (const d of pool('cut')) {
      for (const n of pool('net')) {
        if ((g !== undefined && (g === d || g === n)) || (d !== undefined && d === n)) {
          continue;
        }
        let good = 0;
        rows.forEach((row) => {
          const [e, c] = [sums(row, earn), sums(row, cut)];
          const [gross, cuts] = [g === undefined ? e : row[g] ?? 0, d === undefined ? c : row[d] ?? 0];
          const near = (a, b) => Math.abs(a - b) <= NEAR;
          good += (g !== undefined && row[g] && near(row[g], e) ? 2 : 0) + (d !== undefined && near(row[d] ?? 0, c) && (row[d] || c) ? 2 : 0) + (n !== undefined && row[n] && near(row[n], gross - cuts) ? 3 : 0);
        });
        const cost = [['earn', g], ['cut', d], ['net', n]].reduce((sum, [key, i]) => sum + (i === undefined ? (used.some(j => columns[j].key === key) ? 2 : 0.2) : can(key, i) * 0.1), 0);
        // 차례도 본다. 지급합계는 공제보다 앞에, 실지급액은 공제합계 뒤에 있는 것이 보통이다
        const odd = (g !== undefined && n !== undefined && order(g, n) > 0 ? 0.3 : 0) + (g !== undefined && firstCut >= 0 && order(g, firstCut) > 0 ? 0.2 : 0) + (d !== undefined && firstCut >= 0 && order(d, firstCut) < 0 ? 0.4 : 0);
        const score = good / Math.max(1, rows.length) - cost - odd;
        if (score > best.score) {
          best = { score, g, d, n };
        }
      }
    }
  }
  return best;
}

// ---- 어느 칸을 넣고 빼면 맞는지 찾기
// off: 사람마다 모자라는 돈. moves: [{ i 칸, to 새 뜻, sign, cost }]. 바꾸는 칸이 가장 적고 그럴듯한 것
function solve(rows, off, moves, most = 3) {
  const base = off.filter(n => Math.abs(n) > NEAR).length;
  if (!base) {
    return [];
  }
  const useful = moves.filter(({ i }) => rows.some(row => row[i])).sort((a, b) => a.cost - b.cost).slice(0, 36);
  const wrong = off.map((n, r) => [n, r]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  let best = { left: base, cost: 0, set: [] };
  const tryOut = (set, cost) => {
    let left = 0;
    for (const [n, r] of wrong) {
      const now = set.reduce((sum, { i, sign }) => sum - sign * (rows[r][i] ?? 0), n);
      if (Math.abs(now) > NEAR) {
        left += 1;
        if (left > best.left) {
          return;
        }
      }
    }
    // 한 사람을 맞추려고 그럴듯하지 않은 칸을 바꾸지 않는다
    if (left < best.left ? (best.left - left) * 4 > cost - best.cost || !left : cost < best.cost) {
      best = { left, cost, set };
    }
  };
  useful.forEach((a, x) => {
    tryOut([a], a.cost);
    most > 1 && useful.slice(x + 1).forEach((b, y) => {
      if (b.i === a.i) {
        return;
      }
      tryOut([a, b], a.cost + b.cost + 0.5);
      most > 2 && useful.length < 26 && useful.slice(x + y + 2).forEach((c) => {
        c.i !== a.i && c.i !== b.i && tryOut([a, b, c], a.cost + b.cost + c.cost + 1);
      });
    });
  });
  return best.set;
}

// 칸을 옮기는 값. 이름이 또렷할수록 비싸다
function price({ kind, key, soft, unknown }, to) {
  if (soft || unknown) {
    return to === 'part' || kind === 'skip' || kind === to ? 1 : 1.5;
  }
  return { sum: key === 'part' ? 1.5 : 3, skip: 4, rate: 5, work: 6, firm: 5, who: 9, earn: key === 'other' ? 3 : 5, cut: key === 'settle' ? 1.2 : key === 'other' ? 3 : 6 }[kind] ?? 3;
}

// table → 칸마다의 뜻(roles)과 사람마다의 결과
// role: earn 지급, cut 공제, gross 지급합계, cuts 공제합계, net 실지급액, part 이미 더해진 것, work, rate, who, firm, skip. sign: 공제에서 돌려준 돈을 양수로 적었으면 -1. beyond: 합계에 들지 않고 따로 더하거나 뺀 것
export function prove(table, given = {}) {
  const { columns } = table;
  const rows = upright(columns, numbersOf(table));
  const some = rows.filter(row => row.some(Boolean)).slice(0, SAMPLE);
  const kinds = columns.map((x, i) => given[i] ? { ...x, ...given[i], soft: false, unknown: false, fixed: true } : x);
  const picked = pickSums(kinds, some);
  const named = { g: kinds.findIndex(x => x.fixed && x.kind === 'sum' && x.key === 'earn'), d: kinds.findIndex(x => x.fixed && x.kind === 'sum' && x.key === 'cut'), n: kinds.findIndex(x => x.fixed && x.kind === 'sum' && x.key === 'net') };
  const { g, d, n } = Object.fromEntries(['g', 'd', 'n'].map(x => [x, named[x] >= 0 ? named[x] : picked[x]]));
  const roles = kinds.map((x, i) => ({
    role: i === g ? 'gross' : i === d ? 'cuts' : i === n ? 'net' : x.kind === 'sum' ? 'part' : x.kind === 'either' ? 'skip' : x.kind,
    key: x.key,
    sign: 1,
    ...(x.fixed ? { fixed: true } : {}),
  }));
  const isSum = i => i === g || i === d || i === n;
  const items = (role, beyond) => roles.map((x, i) => [i, x]).filter(([, x]) => x.role === role && Boolean(x.beyond) === beyond).map(([i, x]) => [i, x.sign]);
  const free = columns.map((_, i) => i).filter(i => !isSum(i) && !kinds[i].fixed && ['earn', 'cut', 'sum', 'skip', 'rate', 'firm'].includes(kinds[i].kind));
  const change = (set, more = {}) => set.forEach(({ i, to, flip = 1 }) => {
    roles[i] = { ...roles[i], role: to, sign: flip, moved: true, ...more };
  });

  // 지급 항목을 더한 값과 지급합계
  if (g !== undefined) {
    const off = some.map(row => (row[g] === null ? 0 : row[g] - sums(row, items('earn', false))));
    change(solve(some, off, free.map(i => roles[i].role === 'earn' ? { i, to: 'part', sign: -1, cost: price(kinds[i], 'part') } : { i, to: 'earn', sign: 1, cost: price(kinds[i], 'earn') + (roles[i].role === 'cut' ? 1.5 : 0) })));
  }
  // 공제 항목을 더한 값과 공제합계
  if (d !== undefined) {
    const off = some.map(row => (row[d] === null ? 0 : row[d] - sums(row, items('cut', false))));
    const moves = free.filter(i => !(roles[i].role === 'earn' && g !== undefined)).flatMap((i) => {
      const cost = price(kinds[i], 'cut');
      return roles[i].role === 'cut'
        ? [{ i, to: 'part', sign: -1, cost }, { i, to: 'cut', flip: -1, sign: -2, cost: cost + 0.4 }]
        : [{ i, to: 'cut', sign: 1, cost: cost + (roles[i].role === 'earn' ? 2 : 0) }, { i, to: 'cut', flip: -1, sign: -1, cost: cost + 1 }];
    });
    change(solve(some, off, moves));
  }
  // 지급에서 공제를 뺀 값과 실지급액
  if (n !== undefined) {
    const off = some.map(row => (row[n] === null ? 0 : row[n] - (g === undefined ? sums(row, items('earn', false)) : row[g] ?? 0) + (d === undefined ? sums(row, items('cut', false)) : row[d] ?? 0)));
    const moves = free.flatMap((i) => {
      const { role } = roles[i];
      const [earn, cut] = [price(kinds[i], 'earn'), price(kinds[i], 'cut')];
      if (role === 'earn') {
        return g === undefined ? [{ i, to: 'part', sign: -1, cost: earn }, { i, to: 'cut', sign: -2, cost: earn + 2 }] : [];
      }
      if (role === 'cut') {
        return d === undefined ? [{ i, to: 'part', sign: 1, cost: cut }, { i, to: 'cut', flip: -1, sign: 2, cost: cut + 0.4 }] : [];
      }
      // 합계 밖에서 따로 더하거나 뺀 것
      return [{ i, to: 'earn', sign: 1, cost: earn + (kinds[i].kind === 'cut' ? 2 : 0) }, { i, to: 'cut', sign: -1, cost: cut + (kinds[i].kind === 'earn' ? 2 : 0) }, { i, to: 'cut', flip: -1, sign: 1, cost: cut + (kinds[i].kind === 'cut' ? 0.2 : 2.2) }];
    });
    const set = solve(some, off, moves);
    set.forEach((move) => {
      const was = roles[move.i].role;
      change([move], (move.to === 'earn' ? g : d) !== undefined && !['earn', 'cut'].includes(was) ? { beyond: true } : {});
    });
  }
  return { roles, rows, g, d, n, items };
}
