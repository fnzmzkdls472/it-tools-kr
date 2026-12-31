// 두 표를 견주어 새로 생긴 줄, 빠진 줄, 달라진 칸을 찾는다. 화면도 파일도 모른다. 표는 [[값, …], …] 이다
const SERIAL = /^(?:no|번호|순번|연번|일련번호|#)\.?$/i; // 줄을 더하면 밀리는 번호의 제목
const TOTAL = /^(?:합계|총계|소계|총합계|누계|계|total)$/i;
const SURE = 0.98; // 이만큼은 겹치지 않아야 줄을 가려내는 칸으로 쓴다
const MOST_PAIRS = 400; // 같은 이름의 줄이 이보다 많으면 하나씩 견주지 않고 차례대로 짝짓는다

const spaceless = x => String(x ?? '').normalize('NFKC').replace(/[\s\u200B\uFEFF]+/g, '');
export const isBlank = x => spaceless(x) === '';
const two = x => String(x).padStart(2, '0');
const numeral = n => (Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(12))));

// 적는 모양만 다른 것은 같은 글이 되게 한다: 1,000원과 1000, 2026.1.5와 2026-01-05, 010-1234-5678과 01012345678, 홍 길동과 홍길동
// 엑셀은 01012345678 을 숫자로 바꾸며 앞의 0 을 지운다. 그래서 숫자만 있는 글은 앞의 0 을 떼고 본다
export function canon(value) {
  if (typeof value === 'number') {
    return numeral(value);
  }
  const text = spaceless(value);
  if (!text || /^[^\d]*$/.test(text)) {
    return text;
  }
  const [, y, m, d, rest] = /^((?:19|20)\d\d)[-./년](\d{1,2})[-./월](\d{1,2})[일.]?(.*)$/.exec(text) ?? [];
  if (y && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
    const time = rest.replace(/^T/, '').replace(/^(\d{1,2}:\d\d):00$/, '$1').replace(/^0?0:00$/, '');
    return `${y}${two(m)}${two(d)}${time && ` ${time}`}`;
  }
  const money = /^([-−△▲]?)[₩\\]?([-−]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(원|%)?$/.exec(text);
  if (money) {
    const [, a, b, whole, tail = '', unit] = money;
    const digits = whole.replaceAll(',', '');
    if (!tail && unit !== '%' && digits.length > 15) { // 카드번호처럼 긴 것은 숫자로 바꾸면 뒷자리가 사라진다
      return (a || b ? '-' : '') + digits;
    }
    const n = Number(digits + tail) * (a || b ? -1 : 1) || 0;
    return numeral(unit === '%' ? n / 100 : n);
  }
  return /^\d[\d-]{7,}\d$/.test(text) && text.includes('-') ? text.replaceAll('-', '').replace(/^0+(?=\d)/, '') : text;
}
// 눈에 보이는 글까지 똑같은지
const exact = (a, b) => String(a ?? '') === String(b ?? '');

// ---- 표 하나. { head: 제목 줄(-1 이면 없음), names: 칸 이름들, rows: [{ at: 줄 번호(0부터), cells }] }
const isNumeral = x => typeof x === 'number' || /^\d+(?:\.\d+)?$/.test(canon(x));
// 제목이 1, 2, 3 이나 2025, 2026 처럼 이어지는 숫자이면(근무표의 날짜, 해마다의 매출) 제목 줄로 본다
function inRow(list) {
  const some = list.filter(isNumeral).map(x => Number(canon(x)));
  return some.length === 0 || (some.length > 1 && some.length < list.length && some.every((x, i) => !i || x === some[i - 1] + 1));
}
// at: 사람이 고른 제목 줄(0부터, 없으면 -1). 주지 않으면 찾는다
export function tableOf({ rows, merges = [] }, at) {
  const filled = rows.map(cells => cells.filter(x => !isBlank(x)));
  const most = filled.slice(0, 40).reduce((n, x) => Math.max(n, x.length), 0);
  const isHead = r => filled[r].length >= Math.max(1, most * 0.6) && new Set(filled[r].map(spaceless)).size > filled[r].length * 0.6 && inRow(filled[r]);
  let head = -1;
  for (let r = 0; r < Math.min(rows.length, 30) && head < 0; r++) {
    if (filled[r].length >= Math.max(1, most * 0.6)) {
      head = isHead(r) ? r : -2; // 숫자가 든 줄이 먼저 나오면 제목 줄이 없는 표다
    }
    if (head === -2) {
      break;
    }
  }
  head = at ?? Math.max(-1, head);
  const wide = rows.reduce((n, x) => Math.max(n, x.length), 0);
  const body = rows.slice(head + 1).map((cells, i) => ({ at: head + 1 + i, cells: Array.from({ length: wide }, (_, c) => cells[c] ?? '') }));
  // 위아래로 합친 칸은 맨 위에만 글이 있다. 아래 줄에도 같은 글이 있는 것으로 본다
  merges.filter(([top, left, bottom, right]) => left === right && bottom > top && top > head).forEach(([top, left, bottom]) => {
    const value = rows[top]?.[left] ?? '';
    for (let r = top + 1; r <= bottom && r < rows.length; r++) {
      body[r - head - 1].cells[left] = value;
    }
  });
  const used = Array.from({ length: wide }, (_, c) => c).filter(c => (head >= 0 && !isBlank(rows[head][c])) || body.some(x => !isBlank(x.cells[c])));
  const names = used.map(c => (head >= 0 ? String(rows[head][c] ?? '').replace(/\s+/g, ' ').trim() : ''));
  return { head, names, spots: used, rows: body.filter(x => x.cells.some(y => !isBlank(y))).map(({ at, cells }) => ({ at, cells: used.map(c => cells[c]) })) };
}

export function letter(i) {
  return (i >= 26 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
}

// 두 표에 함께 있는 칸. 제목이 있으면 제목으로, 없으면 자리로 짝짓는다. 같은 제목이 둘이면 나온 차례대로
export function columnsOf(a, b) {
  const titled = a.head >= 0 && b.head >= 0;
  const label = (table, i) => table.names[i] || `${letter(table.spots[i])}열`;
  const keys = (table) => {
    const seen = new Map();
    return table.names.map((name, i) => {
      const base = titled && name ? spaceless(name).toLowerCase() : `#${table.spots[i]}`;
      seen.set(base, (seen.get(base) ?? 0) + 1);
      return `${base}|${seen.get(base)}`;
    });
  };
  const [ka, kb] = [keys(a), keys(b)];
  const both = ka.flatMap((key, i) => (kb.includes(key) ? [{ a: i, b: kb.indexOf(key), name: label(titled ? a : a.head >= 0 ? a : b, titled || a.head >= 0 ? i : kb.indexOf(key)) }] : []));
  return {
    both,
    onlyA: ka.flatMap((key, i) => (kb.includes(key) ? [] : [{ i, name: label(a, i) }])),
    onlyB: kb.flatMap((key, i) => (ka.includes(key) ? [] : [{ i, name: label(b, i) }])),
  };
}

// ---- 줄을 가려내는 칸 고르기
const SEP = '\u0001';
function keyOf(cells, spots) {
  const parts = spots.map(i => canon(cells[i]));
  return parts.some(Boolean) ? parts.join(SEP) : '';
}
function measure(a, b, columns) {
  const [ka, kb] = [[a, 'a'], [b, 'b']].map(([table, side]) => table.rows.map(x => keyOf(x.cells, columns.map(c => c[side]))).filter(Boolean));
  const [sa, sb] = [new Set(ka), new Set(kb)];
  const shared = Array.from(sa).filter(x => sb.has(x)).length;
  return {
    fill: Math.min(ka.length / (a.rows.length || 1), kb.length / (b.rows.length || 1)),
    only: Math.min(sa.size / (ka.length || 1), sb.size / (kb.length || 1)),
    shared: shared / (Math.min(sa.size, sb.size) || 1),
  };
}
function isSerial(table, i) {
  const list = table.rows.map(x => canon(x.cells[i])).filter(Boolean);
  return list.length > 1 && list.every((x, n) => n === 0 ? /^\d+$/.test(x) : TOTAL.test(x) || Number(x) === Number(list[0]) + n);
}
// 줄을 더하거나 빼면 저절로 밀리는 번호 칸. 줄을 가려내는 데도, 견주는 데도 쓰지 않는다
export const serials = (a, b, both) => both.flatMap((c, n) => (SERIAL.test(spaceless(c.name)) && isSerial(a, c.a) && isSerial(b, c.b) ? [n] : []));

const ID = /번호|코드|아이디|id|이메일|메일|사번|학번|품번|전화|휴대폰|연락처|바코드|sku/i;
const NAME = /이름|성명|상호|업체|거래처|품명|품목|상품|제품|고객|회원|직원/;
const AMOUNT = /금액|가격|단가|수량|합계|잔액|비고|메모|재고|원가|판매가|매출|급여|상태/;
// both 의 자리 번호들을 준다. 가려낼 만한 칸이 없으면 [] 이고, 그때는 줄 전체로 견준다
export function guessKeys(a, b, both) {
  const skip = new Set(serials(a, b, both));
  const list = both.map((c, n) => ({ n, c, ...measure(a, b, [c]) })).filter(x => !skip.has(x.n) && x.fill > 0.5);
  const bonus = ({ c }) => (ID.test(c.name) ? 0.3 : NAME.test(c.name) ? 0.2 : AMOUNT.test(c.name) ? -0.4 : 0);
  const good = x => x.only >= SURE && x.shared >= 0.3 && x.fill >= 0.85;
  const score = x => x.shared + bonus(x);
  const one = list.filter(good).sort((x, y) => score(y) - score(x) || x.n - y.n)[0];
  if (one && score(one) > 0.3) {
    return [one.n];
  }
  // 한 칸으로 안 되면 두 칸, 세 칸을 묶어 본다. 금액처럼 바뀌는 칸은 쓰지 않는다
  const some = list.filter(x => bonus(x) >= 0 && x.shared >= 0.3).sort((x, y) => y.only + bonus(y) - x.only - bonus(x) || x.n - y.n).slice(0, 6);
  const sets = some.flatMap((x, i) => some.slice(i + 1).map(y => [x, y]));
  const threes = some.flatMap((x, i) => some.slice(i + 1).flatMap((y, j) => some.slice(i + j + 2).map(z => [x, y, z])));
  for (const group of [sets, threes]) {
    const best = group.map(set => ({ set, ...measure(a, b, set.map(x => x.c)) })).filter(good).sort((x, y) => y.shared - x.shared || y.only - x.only)[0];
    if (best) {
      return best.set.map(x => x.n).sort((x, y) => x - y);
    }
  }
  // 겹치는 것이 조금 있어도 이름이나 번호면 그것으로 짝짓고, 겹친 줄은 가장 비슷한 것끼리 짝짓는다
  const near = list.filter(x => bonus(x) > 0 && x.shared >= 0.5 && x.only >= 0.6).sort((x, y) => y.only - x.only)[0];
  return near ? [near.n] : [];
}

// ---- 견주기. keys: 줄을 가려내는 칸들(both 의 자리), skip: 견주지 않을 칸들
export function compare(a, b, both, { keys = guessKeys(a, b, both), skip = serials(a, b, both) } = {}) {
  const watch = both.map((c, n) => ({ ...c, n })).filter(c => !keys.includes(c.n) && !skip.includes(c.n));
  const whole = both.map((c, n) => ({ ...c, n })).filter(c => !skip.includes(c.n));
  const codes = (table, side) => table.rows.map(x => both.map(c => canon(x.cells[c[side]])));
  const [ca, cb] = [codes(a, 'a'), codes(b, 'b')];
  const full = codes => whole.map(c => codes[c.n]).join(SEP);
  // 합계 줄처럼 가려내는 칸이 빈 줄은 맨 앞의 글로 짝짓는다
  const nameOf = (codes) => {
    const parts = keys.map(n => codes[n]);
    return !keys.length ? full(codes) : parts.some(Boolean) ? parts.join(SEP) : `빈칸${SEP}${codes.find(x => x && !/^-?[\d.]+$/.test(x)) ?? ''}`;
  };
  const group = (list) => {
    const map = new Map();
    list.forEach((x, i) => {
      const key = nameOf(x);
      map.has(key) ? map.get(key).push(i) : map.set(key, [i]);
    });
    return map;
  };
  const [ga, gb] = [group(ca), group(cb)];
  const [pairs, removed, added] = [[], [], []];
  let twice = 0; // 가려내는 칸이 똑같은 줄이 여럿인 것
  const gap = (i, j) => watch.reduce((n, c) => n + (ca[i][c.n] === cb[j][c.n] ? 0 : 1), 0);
  for (const [key, left] of ga) {
    let right = gb.get(key) ?? [];
    if (keys.length && (left.length > 1 || right.length > 1)) {
      twice += 1;
    }
    if (left.length === 1 && right.length === 1) {
      pairs.push([left[0], right[0]]);
      continue;
    }
    // 똑같은 줄끼리 먼저 짝짓는다
    const pool = new Map();
    right.forEach((j) => {
      const text = full(cb[j]);
      pool.has(text) ? pool.get(text).push(j) : pool.set(text, [j]);
    });
    const taken = new Set();
    let rest = left.filter((i) => {
      const j = pool.get(full(ca[i]))?.shift();
      if (j === undefined) {
        return true;
      }
      taken.add(j);
      pairs.push([i, j]);
      return false;
    });
    right = right.filter(j => !taken.has(j));
    if (rest.length * right.length > MOST_PAIRS) {
      const n = Math.min(rest.length, right.length);
      rest.slice(0, n).forEach((i, k) => pairs.push([i, right[k]]));
      [rest, right] = [rest.slice(n), right.slice(n)];
    }
    else {
      const near = rest.flatMap(i => right.map(j => [gap(i, j), i, j])).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
      const [di, dj] = [new Set(), new Set()];
      near.forEach(([, i, j]) => {
        if (!di.has(i) && !dj.has(j)) {
          di.add(i);
          dj.add(j);
          pairs.push([i, j]);
        }
      });
      [rest, right] = [rest.filter(i => !di.has(i)), right.filter(j => !dj.has(j))];
    }
    removed.push(...rest);
    added.push(...right);
  }
  for (const [key, right] of gb) {
    ga.has(key) || added.push(...right);
    keys.length && !ga.has(key) && right.length > 1 && (twice += 1);
  }

  const counts = new Map(); // 칸마다 몇 군데가 달라졌는지
  let looks = 0; // 적은 모양만 다른 칸
  const changed = pairs.sort((x, y) => x[1] - y[1]).flatMap(([i, j]) => {
    const [from, to] = [a.rows[i], b.rows[j]];
    const cells = watch.filter((c) => {
      if (ca[i][c.n] !== cb[j][c.n]) {
        counts.set(c.n, (counts.get(c.n) ?? 0) + 1);
        return true;
      }
      exact(from.cells[c.a], to.cells[c.b]) || (looks += 1);
      return false;
    }).map(c => ({ n: c.n, name: c.name, from: from.cells[c.a], to: to.cells[c.b] }));
    return cells.length ? [{ a: i, b: j, cells }] : [];
  });
  const order = list => list.sort((x, y) => x - y);
  return { keys, skip, same: pairs.length - changed.length, changed, added: order(added), removed: order(removed), counts, looks, twice };
}

// 두 숫자의 차이. 숫자가 아니면 undefined
export function gapOf(from, to) {
  const number = (x) => {
    const text = canon(x);
    return typeof x === 'number' ? x : text && /^-?\d{1,15}(?:\.\d+)?$/.test(text) && !/^0\d|\d-\d|[년./:]/.test(spaceless(x).replace(/\.\d+[원%]?$/, '')) ? Number(text) : Number.NaN;
  };
  const n = number(to) - number(from);
  return Number.isNaN(n) ? undefined : Number(n.toPrecision(12));
}

// 줄의 이름. 가려내는 칸의 글을 잇고, 비었으면 처음 적힌 글을 쓴다
export function rowName(table, side, r, both, keys) {
  const cells = table.rows[r].cells;
  const own = keys.map(n => cells[both[n][side]]).filter(x => !isBlank(x));
  return (own.length ? own : cells.filter(x => !isBlank(x)).slice(0, keys.length ? 1 : 3)).join(', ');
}

// 달라진 줄의 이름. 품번처럼 번호로만 짝지었으면 무엇인지 알게 품명 같은 글을 하나 붙인다. 달라진 칸은 따로 나오니 쓰지 않는다
export function fullName(table, side, r, both, keys, changed = []) {
  const name = rowName(table, side, r, both, keys);
  const word = x => typeof x === 'string' && /[가-힣]{2}|[가-힣]\s*$|[A-Za-z]{3}/.test(x) && !/^\d/.test(x.trim());
  if (!keys.length || (word(name) && /[가-힣]/.test(name))) {
    return name;
  }
  const more = both.findIndex((c, n) => !keys.includes(n) && !changed.includes(n) && word(table.rows[r].cells[c[side]]));
  return more < 0 ? name : `${name} ${table.rows[r].cells[both[more][side]].trim()}`;
}

// 어느 시트끼리 견줄지. 이름이 같고 제목이 많이 겹치는 것을 고른다
export function bestPair(listA, listB) {
  let best = [0, 0, -1];
  listA.forEach((a, i) => listB.forEach((b, j) => {
    const { both } = columnsOf(a.table, b.table);
    const score = both.length / (Math.max(a.table.names.length, b.table.names.length) || 1) + (spaceless(a.name) === spaceless(b.name) ? 0.5 : 0) + Math.min(a.table.rows.length, b.table.rows.length, 20) / 100;
    if (score > best[2] + 1e-9) {
      best = [i, j, score];
    }
  }));
  return best.slice(0, 2);
}
