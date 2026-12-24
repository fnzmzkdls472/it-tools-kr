// 간단한 계산식의 값을 계산해 본다. 숫자로 덮어쓴 칸에 '식대로면 얼마'를 말해 주려고 쓴다
// 모르는 함수나 다른 파일이 하나라도 있으면 undefined 를 준다. 짐작해서 말하지 않는다
import { EMPTY, ERROR, NUMBER, find, within } from './book.js';
import { onlyPlace } from './trace.js';

const BIG = 200000; // 이보다 큰 자리는 세지 않는다
function unknown() {
  throw new Error('모름');
}

// '1,234' 나 ' 12.5 ' 같은 글자를 숫자로. 숫자가 아니면 undefined. 엑셀은 이런 글자를 곱하기나 더하기에서는 숫자로 쳐 준다
const WIDE = /[\uFF10-\uFF19\uFF0C\uFF0E\uFF0D]/g;
export function toNumber(text) {
  const clean = text.replace(WIDE, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).trim();
  return /^[-+]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?$/.test(clean) || /^[-+]?\.\d+$/.test(clean) ? Number(clean.replaceAll(',', '')) : undefined;
}

// 0.5 는 올리고, 음수는 0 에서 먼 쪽으로. 2.675 처럼 이진수로 딱 떨어지지 않는 것도 엑셀처럼 센다
function round(n, places, how) {
  const [size, up] = [Math.abs(n), 10 ** places];
  const moved = Number(Number(`${Number(size.toPrecision(15))}e${places}`).toPrecision(15));
  return Math.sign(n) * how(Number.isFinite(moved) ? moved : size * up) / up;
}

export function evaluator(book, trace) {
  const at = (sheet, row, col) => {
    const i = find(book.sheets[sheet], row, col);
    if (i < 0) {
      return null;
    }
    const { kind, value } = book.sheets[sheet];
    return kind[i] === ERROR ? unknown() : kind[i] === EMPTY ? null : value[i];
  };

  return function evaluate(sheet, row, col, one) {
    const parts = one.parts.filter(x => x.kind !== 'space');
    let i = 0;
    const is = (...signs) => parts[i]?.kind === 'sign' && signs.includes(parts[i].text);

    const number = (v) => {
      if (typeof v === 'string') {
        return (v.includes('\u00A0') ? undefined : toNumber(v)) ?? unknown(); // 웹에서 따라온 띄어쓰기가 붙으면 엑셀도 숫자로 쳐 주지 않는다
      }
      return Number(v ?? 0);
    };
    const words = v => v === null ? '' : typeof v === 'boolean' ? String(v).toUpperCase() : String(v);
    const same = (a, b) => {
      if (a === null || b === null) {
        const other = a ?? b;
        return other === null || other === '' || other === 0 || other === false;
      }
      return typeof a === typeof b && (typeof a === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);
    };
    const less = (a, b) => {
      const [x, y] = [a ?? (typeof b === 'string' ? '' : 0), b ?? (typeof a === 'string' ? '' : 0)];
      const kinds = ['number', 'string', 'boolean'];
      return typeof x === typeof y ? (typeof x === 'string' ? x.toLowerCase().localeCompare(y.toLowerCase(), 'ko') < 0 : x < y) : kinds.indexOf(typeof x) < kinds.indexOf(typeof y);
    };

    // 함수의 괄호 안. 자리 하나뿐이면 { area }, 아니면 { from: 어디부터 } 로 두고 쓸 때 계산한다
    const args = () => {
      const list = [];
      i += 1; // (
      if (is(')')) {
        i += 1;
        return list;
      }
      for (let start = i, deep = 0; ; i++) {
        const x = parts[i] ?? unknown();
        if (x.kind === 'sign' && !deep && (x.text === ',' || x.text === ')')) {
          list.push({ start, end: i, area: onlyPlace(trace, sheet, row, col, parts.slice(start, i)) });
          start = i + 1;
          if (x.text === ')') {
            i += 1;
            return list;
          }
        }
        else if (x.kind === 'sign' && '({'.includes(x.text)) {
          deep += 1;
        }
        else if (x.kind === 'sign' && ')}'.includes(x.text)) {
          deep -= 1;
        }
      }
    };
    const get = (arg) => { // 괄호 안의 한 칸을 값 하나로
      if (!arg) {
        return unknown();
      }
      if (arg.start === arg.end) {
        return null;
      }
      const keep = i;
      i = arg.start;
      const v = compare();
      const done = i === arg.end;
      i = keep;
      return done ? v : unknown();
    };
    const numbers = (list) => { // 더하는 함수들이 세는 숫자. 자리 안의 글자는 건너뛴다
      const all = [];
      list.forEach((arg) => {
        const { area } = arg;
        if (!area) {
          all.push(number(get(arg)));
          return;
        }
        let n = 0;
        const s = book.sheets[area.sheet];
        within(s, area, (k) => {
          n += 1;
          if (n > BIG || s.kind[k] === ERROR) {
            unknown();
          }
          s.kind[k] === NUMBER && all.push(s.value[k]);
        });
      });
      return all;
    };
    const size = (arg, empty) => { // 몇 글자. 적지 않으면 empty, 음수면 엑셀도 오류다
      const n = arg ? Math.trunc(number(get(arg))) : empty ?? unknown();
      return n < 0 ? unknown() : n;
    };
    const truth = (arg) => {
      const v = get(arg);
      return typeof v === 'string' || v === null ? unknown() : v !== false && v !== 0;
    };
    const lookup = ([key, table, nth, near]) => {
      if (!table?.area || near === undefined || number(get(near))) {
        return unknown();
      }
      const [want, { area }, n] = [get(key), table, number(get(nth))];
      const s = book.sheets[area.sheet];
      let hit = 0;
      within(s, { ...area, c2: area.c1 }, (k) => {
        hit = same(s.kind[k] === ERROR ? undefined : s.value[k], want) && typeof want === typeof s.value[k] ? s.row[k] : 0;
        return hit > 0;
      });
      return hit && n >= 1 && area.c1 + n - 1 <= area.c2 ? at(area.sheet, hit, area.c1 + n - 1) : unknown();
    };
    const FUNCTIONS = {
      SUM: list => numbers(list).reduce((a, b) => a + b, 0),
      PRODUCT: (list) => {
        const all = numbers(list);
        return all.length ? all.reduce((a, b) => a * b, 1) : 0;
      },
      MIN: list => Math.min(...numbers(list), ...(numbers(list).length ? [] : [0])),
      MAX: list => Math.max(...numbers(list), ...(numbers(list).length ? [] : [0])),
      AVERAGE: (list) => {
        const all = numbers(list);
        return all.length ? all.reduce((a, b) => a + b, 0) / all.length : unknown();
      },
      ROUND: ([n, places]) => round(number(get(n)), Math.trunc(number(get(places))), Math.round),
      ROUNDDOWN: ([n, places]) => round(number(get(n)), Math.trunc(number(get(places))), Math.floor),
      ROUNDUP: ([n, places]) => round(number(get(n)), Math.trunc(number(get(places))), Math.ceil),
      TRUNC: ([n, places]) => round(number(get(n)), places ? Math.trunc(number(get(places))) : 0, Math.floor),
      INT: ([n]) => Math.floor(Number(number(get(n)).toPrecision(15))),
      ABS: ([n]) => Math.abs(number(get(n))),
      N: ([n]) => typeof get(n) === 'string' ? 0 : Number(get(n) ?? 0),
      IF: ([test, yes, no]) => {
        const ok = get(test);
        return (typeof ok === 'string' ? unknown() : ok) ? (yes ? get(yes) : true) : (no ? get(no) : false);
      },
      AND: list => list.map(truth).every(Boolean),
      OR: list => list.map(truth).some(Boolean),
      NOT: ([x]) => number(get(x)) === 0,
      IFERROR: ([x]) => get(x), // 오류인지 확실하지 않으면 모르는 것으로 둔다
      VLOOKUP: lookup,
      // 글자를 자르고 붙이는 함수. 엑셀은 이모지 하나를 두 글자로 센다: 글의 길이가 그대로 그 수다
      LEN: ([x]) => words(get(x)).length,
      LEFT: ([x, n]) => words(get(x)).slice(0, size(n, 1)),
      RIGHT: ([x, n]) => {
        const [text, many] = [words(get(x)), size(n, 1)];
        return many ? text.slice(-many) : '';
      },
      MID: ([x, from, n]) => {
        const start = size(from) || unknown();
        return words(get(x)).slice(start - 1, start - 1 + size(n));
      },
      REPLACE: ([x, from, n, put]) => {
        const [text, start] = [words(get(x)), size(from) || unknown()];
        return text.slice(0, start - 1) + words(get(put)) + text.slice(start - 1 + size(n));
      },
      SUBSTITUTE: ([x, old, put, nth]) => {
        const [text, from, to] = [words(get(x)), words(get(old)), words(get(put))];
        if (!from) {
          return text;
        }
        const cut = text.split(from);
        const n = nth ? size(nth) || unknown() : 0;
        return !n ? cut.join(to) : n >= cut.length ? text : cut.slice(0, n).join(from) + to + cut.slice(n).join(from);
      },
      FIND: ([some, x, from]) => {
        const [what, text, start] = [words(get(some)), words(get(x)), from ? size(from) || unknown() : 1];
        const at = text.indexOf(what, start - 1);
        return at < 0 ? unknown() : at + 1;
      },
      REPT: ([x, n]) => words(get(x)).repeat(Math.min(size(n), 32767)),
      TRIM: ([x]) => words(get(x)).split(' ').filter(Boolean).join(' '),
      CONCATENATE: list => list.map(x => words(get(x))).join(''),
      CONCAT: list => list.map(x => words(get(x))).join(''),
    };

    function one1() {
      const x = parts[i] ?? unknown();
      if (x.kind === 'number' || x.kind === 'text' || x.kind === 'bool') {
        i += 1;
        return x.kind === 'number' ? Number(x.text) : x.kind === 'text' ? x.text.slice(1, -1).replaceAll('""', '"') : x.text.toUpperCase() === 'TRUE';
      }
      if (x.kind === 'call') {
        i += 1;
        const list = args();
        return Object.keys(FUNCTIONS).includes(x.name) ? FUNCTIONS[x.name](list) : unknown();
      }
      if (x.kind === 'ref' || x.kind === 'name' || x.kind === 'table') {
        const list = trace.uses(sheet, row, col, [x]);
        const [a] = list;
        if (list.length !== 1 || a.r1 !== a.r2 || a.c1 !== a.c2) {
          return unknown();
        }
        i += 1;
        return at(a.sheet, a.r1, a.c1);
      }
      if (is('(')) {
        i += 1;
        const v = compare();
        return is(')') ? (i += 1, v) : unknown();
      }
      return unknown();
    }
    function signed() {
      if (is('-', '+', '@')) {
        const [{ text }] = parts.slice(i, i + 1);
        i += 1;
        const v = signed();
        return text === '-' ? -number(v) : v;
      }
      let v = one1();
      while (is('%')) {
        i += 1;
        v = number(v) / 100;
      }
      return v;
    }
    const chain = (inner, table) => () => {
      let v = inner();
      while (is(...Object.keys(table))) {
        const [{ text }] = parts.slice(i, i + 1);
        i += 1;
        v = table[text](v, inner());
      }
      return v;
    };
    const power = chain(signed, { '^': (a, b) => number(a) ** number(b) });
    const times = chain(power, { '*': (a, b) => number(a) * number(b), '/': (a, b) => number(b) ? number(a) / number(b) : unknown() });
    const plus = chain(times, { '+': (a, b) => number(a) + number(b), '-': (a, b) => number(a) - number(b) });
    const join = chain(plus, { '&': (a, b) => words(a) + words(b) });
    function compare() {
      return chain(join, {
        '=': same,
        '<>': (a, b) => !same(a, b),
        '<': less,
        '>': (a, b) => less(b, a),
        '<=': (a, b) => !less(b, a),
        '>=': (a, b) => !less(a, b),
      })();
    }

    try {
      const v = compare() ?? 0;
      return i === parts.length && !(typeof v === 'number' && !Number.isFinite(v)) ? v : undefined;
    }
    catch {
      return undefined;
    }
  };
}

// 셈의 끝자리가 조금 다른 것은 같은 것으로 본다
export const close = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)));
