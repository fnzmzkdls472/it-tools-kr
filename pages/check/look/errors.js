// 오류 칸(#N/A, #REF! …)이 어디에서 시작되었는지 찾는다
// 오류 하나가 그 칸을 보는 칸마다 번지므로, 시작한 칸만 고치면 나머지는 함께 사라진다
import { EMPTY, ERROR, NUMBER, TEXT, gather, within } from '../book.js';
import { cell } from '../formula.js';
import { nearest, since } from '../names.js';
import { toNumber } from '../value.js';

const LOOKUPS = ['VLOOKUP', 'HLOOKUP', 'XLOOKUP', 'MATCH', 'XMATCH', 'LOOKUP'];
const SIGNS = ['+', '-', '*', '/', '^', '%'];

// 띄어쓰기와 회사 앞뒤의 (주) 를 떼고, 숫자와 글자를 같은 것으로 본 이름
export const loosely = value => String(value).normalize('NFKC').replace(/\s+|\(주\)|\(유\)|주식회사|유한회사/g, '').toLowerCase();
// 엑셀의 TRIM 이 하는 일: 보통 띄어쓰기만 앞뒤에서 떼고 가운데는 한 칸으로 줄인다. 웹에서 따라온 띄어쓰기(160번 글자)는 못 뗀다
const WEB = '\u00A0';
const trim = text => String(text).replace(/^ +| +$/g, '').replace(/ {2,}/g, ' ').toLowerCase();
const exactly = (kind, value) => kind === TEXT ? `t:${value.toLowerCase()}` : `n:${value}`;

export async function errors(tools, rest) {
  const { book, trace, only, uses, value, spot, at, rewrite, words: text } = tools;
  const bad = book.sheets.map(s => gather(s, i => s.kind[i] === ERROR));
  const count = bad.reduce((sum, cols) => sum + Array.from(cols.values()).reduce((n, list) => n + list.length, 0), 0);
  if (!count) {
    return [];
  }

  // 표에서 찾는 열(줄)에 든 이름들. 같은 표를 여러 칸이 보므로 한 번만 모은다
  const known = new Map();
  const namesIn = (area, across) => {
    const key = [area.sheet, area.r1, area.c1, area.r2, area.c2, across].join();
    if (!known.has(key)) {
      const [s, exact, loose] = [book.sheets[area.sheet], new Set(), new Map()];
      within(s, across ? { ...area, r2: area.r1 } : { ...area, c2: area.c1 }, (i) => {
        if (s.kind[i] === TEXT || s.kind[i] === NUMBER) {
          exact.add(exactly(s.kind[i], s.value[i]));
          loose.has(loosely(s.value[i])) || loose.set(loosely(s.value[i]), i);
        }
      });
      known.set(key, { exact, loose });
    }
    return known.get(key);
  };

  // 찾지 못한 까닭
  const absent = (sheet, i, one) => {
    for (const { name, args } of trace.callsOf(one)) {
      const table = LOOKUPS.includes(name) && args.length > 1 ? only(sheet, i, args[1]) : undefined;
      if (!table) {
        continue;
      }
      const from = only(sheet, i, args[0]);
      const hole = from && from.r1 === from.r2 && from.c1 === from.c2 ? at(from.sheet, from.r1, from.c1) : -2;
      const s = from && book.sheets[from.sheet];
      if (hole === -1 || (hole >= 0 && (s.kind[hole] === EMPTY || s.value[hole] === ''))) {
        return { why: 'blank', better: rewrite(sheet, i, [], `IF(${text(sheet, i, args[0])}="","",`, ')') }; // 아직 적지 않은 줄
      }
      const want = hole >= 0 && s.kind[hole] !== ERROR ? s.value[hole] : value(sheet, i, args[0]);
      if (typeof want !== 'string' && typeof want !== 'number') {
        continue;
      }
      const across = name === 'HLOOKUP' || (name !== 'VLOOKUP' && table.r1 === table.r2);
      const { exact, loose } = namesIn(table, across);
      const key = exactly(typeof want === 'string' ? TEXT : NUMBER, want);
      if (exact.has(key)) {
        continue; // 표에는 있다. 다른 까닭이다
      }
      const there = book.sheets[table.sheet];
      const like = loose.get(loosely(want));
      if (like !== undefined) {
        const [a, b] = [typeof want, typeof there.value[like]];
        const how = a !== b ? 'type' : String(want).normalize('NFKC').replace(/\s+/g, '').toLowerCase() === String(there.value[like]).normalize('NFKC').replace(/\s+/g, '').toLowerCase() ? 'space' : 'alike';
        const [first, last] = [args[0][0], args[0][args[0].length - 1]];
        const wrap = (a1, b1) => rewrite(sheet, i, first === last ? [[first, [a1, first, b1]]] : [[first, [a1, first]], [last, [last, b1]]]);
        const better = how === 'type' ? (a === 'string' ? wrap('VALUE(', ')') : args[0].length === 1 ? wrap('', '&""') : wrap('(', ')&""')) : undefined;
        const other = spot(table.sheet, like);
        if (how === 'space') {
          const right = String(there.value[like]).toLowerCase();
          const clean = trim(want) === right ? wrap('TRIM(', ')') : trim(want.replaceAll(WEB, ' ')) === right ? wrap('TRIM(SUBSTITUTE(', ',UNICHAR(160)," "))') : undefined;
          return { why: how, want, web: `${want}${right}`.includes(WEB), other, better: clean };
        }
        return { why: how, want, text: a === 'string' ? 'want' : 'table', other, better };
      }
      const all = namesIn(across ? { ...table, c1: 1, c2: 16384 } : { ...table, r1: 1, r2: 1048576 }, across);
      if (all.exact.has(key)) {
        const { part } = table;
        const other = spot(table.sheet, all.loose.get(loosely(want)));
        const wider = { ...part, ...across ? { c1: Math.min(part.c1, other.col), c2: Math.max(part.c2, other.col) } : { r1: Math.min(part.r1, other.row), r2: Math.max(part.r2, other.row) } };
        const fixed = part.kind === 'ref' && (across ? part.C1 && part.C2 : part.R1 && part.R2);
        return { why: 'outside', want, other, part: text(sheet, i, [part]), better: fixed ? rewrite(sheet, i, [[part, wider]]) : undefined };
      }
      return { why: 'none', want, better: rewrite(sheet, i, [], 'IFERROR(', ',"")') };
    }
    return undefined;
  };

  // 셈하는 자리에 글자가 든 칸
  const words = (sheet, i, one) => {
    const parts = one.parts.filter(x => x.kind !== 'space');
    for (const [n, part] of parts.entries()) {
      const near = [parts[n - 1], parts[n + 1]].some(x => x?.kind === 'sign' && SIGNS.includes(x.text));
      if (!near) {
        continue;
      }
      for (const area of uses(sheet, i, [part])) {
        const s = book.sheets[area.sheet];
        let hit = -1;
        within(s, area, (k) => {
          hit = s.kind[k] === TEXT && (toNumber(s.value[k]) === undefined || s.value[k].includes(WEB)) ? k : -1;
          return hit >= 0;
        });
        if (hit >= 0) {
          return { why: 'words', other: spot(area.sheet, hit), text: s.value[hit] };
        }
      }
    }
    return undefined;
  };

  // 0 이나 빈칸으로 나누는 자리
  const zero = (sheet, i, one) => {
    const parts = one.parts.filter(x => x.kind !== 'space');
    for (const [n, part] of parts.entries()) {
      const next = parts[n + 1];
      if (part.kind === 'sign' && part.text === '/' && next) {
        const [area] = uses(sheet, i, [next]);
        if (area && area.r1 === area.r2 && area.c1 === area.c2) {
          const s = book.sheets[area.sheet];
          const k = at(area.sheet, area.r1, area.c1);
          if (k < 0 || s.kind[k] === EMPTY || s.value[k] === 0 || s.value[k] === '') {
            const other = k < 0 ? { sheet: area.sheet, row: area.r1, col: area.c1, at: cell(area.r1, area.c1), shown: '' } : spot(area.sheet, k);
            return { why: 'zero', other, empty: k < 0 || s.value[k] === '', better: rewrite(sheet, i, [], `IF(${text(sheet, i, [next])}=0,"",`, ')') };
          }
        }
      }
    }
    return { why: trace.callsOf(one).some(x => x.name.startsWith('AVERAGE')) ? 'average' : 'zero', better: rewrite(sheet, i, [], 'IFERROR(', ',"")') };
  };

  // #REF! 라고 적혀 있지는 않은데 결과가 #REF! 인 것
  const lost = (sheet, i, one) => {
    for (const { name, args } of trace.callsOf(one)) {
      if (name === 'INDIRECT' || name === 'OFFSET') {
        return { why: name === 'INDIRECT' ? 'indirect' : 'offset' };
      }
      const table = (name === 'VLOOKUP' || name === 'HLOOKUP' || name === 'INDEX') && args.length > 1 ? only(sheet, i, args[name === 'INDEX' ? 0 : 1]) : undefined;
      const n = table && args.length > 2 ? value(sheet, i, args[2]) : undefined;
      const wide = table && (name === 'HLOOKUP' ? table.r2 - table.r1 : table.c2 - table.c1) + 1;
      if (typeof n === 'number' && n > wide) {
        return { why: 'narrow', n, wide, name };
      }
    }
    return undefined;
  };

  const strange = (sheet, i, one) => {
    const s = book.sheets[sheet];
    for (const x of one.parts) {
      if (x.kind === 'call' && since(x.name) === undefined && !trace.nameOf({ ...x, sheet: '' }, sheet)) {
        const near = nearest(x.name);
        return { why: 'function', name: x.name, near, better: near ? rewrite(sheet, i, [[x, near]]) : undefined };
      }
      if (x.kind === 'name' && !x.book && !trace.nameOf(x, sheet)) {
        return { why: 'name', name: x.name };
      }
    }
    const late = one.parts.filter(x => x.kind === 'call').map(x => [x.name, since(x.name)]).sort((a, b) => b[1] - a[1])[0];
    return late && late[1] >= 2010 && s ? { why: 'late', name: late[0], year: late[1] } : undefined;
  };

  // 칸 하나의 까닭: { from: [시트, 칸] } 이면 거기서 번져 온 것이다
  const cause = (sheet, i) => {
    const s = book.sheets[sheet];
    const code = s.value[i];
    if (s.formula[i] < 0) {
      return { why: 'typed' };
    }
    if (tools.ring?.has(`${sheet}|${i}`)) {
      return { why: 'loop' };
    }
    const one = book.formulas[s.formula[i]];
    const [gone] = one.parts.filter(x => x.kind === 'error');
    if (gone?.text === code) {
      return { why: code === '#REF!' ? 'gone' : 'other' };
    }
    const why = code === '#N/A' ? absent(sheet, i, one) : undefined;
    if (why) {
      return why;
    }
    for (const area of uses(sheet, i, one.parts)) {
      const there = book.sheets[area.sheet];
      let hit = -1;
      within(there, area, (k) => {
        hit = there.value[k] === code && !(area.sheet === sheet && k === i) ? k : -1;
        return hit >= 0;
      }, bad[area.sheet]);
      if (hit >= 0) {
        return { from: [area.sheet, hit] };
      }
    }
    if (one.parts.some(x => x.kind === 'ref' && x.book)) {
      return { why: 'book' }; // 다른 파일에서 가져온 값이 오류다
    }
    const found = { '#VALUE!': words, '#DIV/0!': zero, '#REF!': lost, '#NAME?': strange }[code]?.(sheet, i, one);
    return found ?? { why: { '#SPILL!': 'spill', '#NUM!': 'num', '#NULL!': 'null', '#CALC!': 'calc', '#N/A': 'na' }[code] ?? 'other' };
  };

  const memo = new Map();
  const keyOf = (sheet, i) => sheet * 2 ** 32 + i;
  const starts = new Map(); // 시작한 칸 → { sheet, i, why, …, follow: 여기서 번진 칸의 수 }
  let n = 0;
  for (const [sheet, cols] of bad.entries()) {
    for (const list of cols.values()) {
      for (const i of list) {
        n += 1;
        if (n % 300 === 0) {
          await rest();
        }
        // 번져 온 길을 거슬러 간다. 돌고 도는 길이면 멈춘다
        const way = [];
        let [a, b] = [sheet, i];
        while (!memo.has(keyOf(a, b))) {
          way.push(keyOf(a, b));
          const found = cause(a, b);
          if (found.from && !way.includes(keyOf(...found.from))) {
            [a, b] = found.from;
          }
          else {
            memo.set(keyOf(a, b), keyOf(a, b));
            starts.set(keyOf(a, b), { sheet: a, i: b, follow: 0, why: 'other', ...found });
          }
        }
        const root = memo.get(keyOf(a, b));
        way.forEach(key => memo.set(key, root));
        if (root !== keyOf(sheet, i)) {
          starts.get(root).follow += 1;
        }
      }
    }
  }

  // 같은 까닭이 줄마다 되풀이되면 하나로 묶는다
  const groups = new Map();
  starts.forEach(({ sheet, i, follow, why, ...more }) => {
    const s = book.sheets[sheet];
    const code = s.value[i];
    const key = [why, code, sheet, s.formula[i], why === 'typed' || why === 'words' ? '' : why === 'space' ? `${more.web}|${Boolean(more.better)}` : more.name ?? ''].join('|'); // 띄어쓰기는 고치는 법이 같은 것끼리만 묶는다
    groups.has(key) || groups.set(key, { why, code, follow: 0, places: [], ...more });
    const group = groups.get(key);
    group.follow += follow;
    group.places.push(spot(sheet, i, { why, follow, ...more }));
  });
  const list = Array.from(groups.values()).sort((a, b) => b.follow + b.places.length - a.follow - a.places.length);
  list.forEach(group => group.places.sort((a, b) => b.follow - a.follow));
  return [{ id: 'error', rank: 3, count, starts: starts.size, groups: list }];
}
