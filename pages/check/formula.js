// 엑셀 계산식을 조각으로 나눈다. 칸을 가리키는 조각은 '몇 칸 위, 몇 칸 옆'으로 바꿔 두어서,
// 아래로 끌어 채운 계산식은 모두 같은 것이 된다(한 줄만 다른 것을 찾을 수 있다). 값은 계산하지 않는다

export const ROWS = 1048576;
export const COLS = 16384;

export function letters(n) { // 1 은 A, 27 은 AA
  let s = '';
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) {
    s = String.fromCharCode(65 + (x - 1) % 26) + s;
  }
  return s;
}
export function column(s) {
  let n = 0;
  for (const c of s.toUpperCase()) {
    n = n * 26 + c.charCodeAt(0) - 64;
  }
  return n;
}

const ERRORS = '#(?:REF!|DIV/0!|N/A|NAME\\?|NULL!|NUM!|VALUE!|SPILL!|CALC!|FIELD!|BLOCKED!|UNKNOWN!|CONNECT!|BUSY!|GETTING_DATA)';
const WORD = 'A-Za-z0-9_.\\u0080-\\uFFFF';
const SHEET = `(?:'(?:[^']|'')+'|(?:\\[[^\\]]*\\])?[${WORD}]*(?::[${WORD}]+)?)!`;
const CELL = '\\$?[A-Za-z]{1,3}\\$?[0-9]{1,7}';
const PIECE = new RegExp([
  '("(?:[^"]|"")*")', // 1 글자
  `(${SHEET})?(?:(${CELL})(?::(${CELL}))?|(\\$?[A-Za-z]{1,3}:\\$?[A-Za-z]{1,3})|(\\$?[0-9]{1,7}:\\$?[0-9]{1,7}))(?![${WORD}(\\[!])`, // 2 시트, 3과 4 칸, 5 열, 6 행
  `(${SHEET})?(${ERRORS})`, // 7 시트, 8 오류
  `([A-Za-z_\\\\\\u0080-\\uFFFF][${WORD}]*)(?=\\()`, // 9 함수
  `(${SHEET})?([A-Za-z_\\\\\\u0080-\\uFFFF][${WORD}?\\\\]*)?(\\[(?:[^\\[\\]]|\\[(?:[^\\[\\]']|'.)*\\])*\\])(?!!)`, // 10 시트, 11 표 이름, 12 표의 칸
  `(${SHEET})?([A-Za-z_\\\\\\u0080-\\uFFFF][${WORD}?\\\\]*)`, // 13 시트, 14 이름
  '([0-9]+(?:\\.[0-9]*)?(?:[Ee][+-]?[0-9]+)?|\\.[0-9]+(?:[Ee][+-]?[0-9]+)?)', // 15 숫자
  '(<=|>=|<>|[\\s\\S])', // 16 부호
].join('|'), 'g');

// "'1월 매출'!" → { sheet: '1월 매출', book: 0 }. 다른 파일이면 book 이 1부터다
function whose(prefix) {
  if (!prefix) {
    return { sheet: '', book: 0 };
  }
  let name = prefix.slice(0, -1);
  if (name.startsWith('\'')) {
    name = name.slice(1, -1).replaceAll('\'\'', '\'');
  }
  const found = /^(.*)\[([^\]]*)\](.*)$/.exec(name);
  if (!found) {
    return { sheet: name, book: 0 };
  }
  return { sheet: found[3], book: found[2] === '0' ? 0 : Number(found[2]) || found[1] + found[2] }; // [0] 은 이 파일이다
}

// '$B$3' → [3, 줄을 못박았는지, 2, 열을 못박았는지]
function spot(text) {
  const [, c$, c, r$, r] = /^(\$?)([A-Za-z]+)(\$?)([0-9]+)$/.exec(text);
  return [Number(r), Boolean(r$), column(c), Boolean(c$)];
}

// 칸을 가리키는 조각. r1, c1, r2, c2 는 못박은 것이면 그 숫자, 아니면 계산식이 있는 칸에서의 거리다. all: 'cols' 열 전체, 'rows' 줄 전체
function area(prefix, a, b, cols, rows, row, col) {
  let [r1, R1, c1, C1, r2, R2, c2, C2] = [1, true, 1, true, ROWS, true, COLS, true];
  if (a) {
    [r1, R1, c1, C1] = spot(a);
    [r2, R2, c2, C2] = b ? spot(b) : [r1, R1, c1, C1];
  }
  else if (cols) {
    const [x, y] = cols.split(':');
    [c1, C1, c2, C2] = [column(x.replace('$', '')), x[0] === '$', column(y.replace('$', '')), y[0] === '$'];
  }
  else {
    const [x, y] = rows.split(':');
    [r1, R1, r2, R2] = [Number(x.replace('$', '')), x[0] === '$', Number(y.replace('$', '')), y[0] === '$'];
  }
  if (Math.max(r1, r2) > ROWS || Math.max(c1, c2) > COLS || !r1 || !r2) {
    return undefined;
  }
  return {
    ...whose(prefix),
    prefix: prefix ?? '',
    one: Boolean(a && !b),
    all: cols ? 'cols' : rows ? 'rows' : '',
    r1: R1 ? r1 : r1 - row,
    R1,
    c1: C1 ? c1 : c1 - col,
    C1,
    r2: R2 ? r2 : r2 - row,
    R2,
    c2: C2 ? c2 : c2 - col,
    C2,
  };
}

const far = (n, fixed) => fixed ? n : `[${n}]`;
const code = x => `${x.prefix}R${far(x.r1, x.R1)}C${far(x.c1, x.C1)}${x.one ? '' : `:R${far(x.r2, x.R2)}C${far(x.c2, x.C2)}`}`;

// 계산식 하나: { parts: [{ kind, text, … }], key }. key 가 같으면 끌어 채운 같은 계산식이다
export function parse(text, row, col) {
  const parts = [];
  let key = '';
  const put = (kind, raw, more) => {
    parts.push({ kind, text: raw, ...more });
    key += kind === 'ref' ? code(more) : raw;
  };
  PIECE.lastIndex = 0;
  for (let m = PIECE.exec(text); m; m = PIECE.exec(text)) {
    const [raw] = m;
    if (m[1]) {
      put('text', raw);
    }
    else if (m[3] || m[5] || m[6]) {
      const where = area(m[2], m[3], m[4], m[5], m[6], row, col);
      where ? put('ref', raw, where) : put('name', raw, { ...whose(m[2]), name: raw });
    }
    else if (m[8]) {
      put('error', raw, whose(m[7]));
    }
    else if (m[9]) {
      put('call', raw, { name: raw.toUpperCase().replace(/^(?:_XLFN\.|_XLWS\.|_XLL\.)+/, ''), late: /^_xlfn\./i.test(raw) });
    }
    else if (m[12]) {
      put('table', raw, { ...whose(m[10]), name: m[11] ?? '', inside: m[12].slice(1, -1) });
    }
    else if (m[14]) {
      put(/^(?:TRUE|FALSE)$/i.test(raw) ? 'bool' : 'name', raw, { ...whose(m[13]), name: m[14] });
    }
    else if (m[15]) {
      put('number', raw);
    }
    else if (/\s/.test(raw)) {
      parts.push({ kind: 'space', text: raw });
    }
    else {
      put('sign', raw);
    }
  }
  return { parts, key };
}

// 계산식이 그 칸에 있을 때 가리키는 자리 { r1, c1, r2, c2 }. 끌어 채우다 시트 밖으로 나가면 반대쪽으로 돈다
const turn = (n, most) => (n < 1 ? n + most : n > most ? n - most : n);
export function place(x, row, col) {
  const r1 = x.R1 ? x.r1 : turn(x.r1 + row, ROWS);
  const c1 = x.C1 ? x.c1 : turn(x.c1 + col, COLS);
  if (x.one) {
    return { r1, c1, r2: r1, c2: c1 };
  }
  const r2 = x.R2 ? x.r2 : turn(x.r2 + row, ROWS);
  const c2 = x.C2 ? x.c2 : turn(x.c2 + col, COLS);
  return { r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2) };
}

// 여러 칸에 한꺼번에 걸친 계산식(배열 수식)은 어느 칸에서 보아도 같은 자리를 본다. 그 칸에서의 주소로 모두 못박는다
export function pin({ parts }, row, col) {
  const fixed = parts.map((x) => {
    return x.kind === 'ref' ? { ...x, ...place(x, row, col), R1: true, C1: true, R2: true, C2: true } : x;
  });
  return { parts: fixed, key: `{${fixed.map(x => x.kind === 'ref' ? code(x) : x.text).join('')}}`, was: { parts, row, col } };
}

// 사람이 읽는 주소. 'B3', 'B3:D9', 'B:B', '3:5'
export const cell = (row, col) => letters(col) + row;
export function span({ r1, c1, r2, c2 }) {
  if (r1 === 1 && r2 === ROWS) {
    return `${letters(c1)}:${letters(c2)}`;
  }
  if (c1 === 1 && c2 === COLS) {
    return `${r1}:${r2}`;
  }
  return r1 === r2 && c1 === c2 ? cell(r1, c1) : `${cell(r1, c1)}:${cell(r2, c2)}`;
}

// 그 칸에서 보이는 계산식. 엑셀의 수식 입력줄에 나오는 것과 같게 적는다
export function show({ parts, was }, row, col) {
  if (was) {
    return `{${show(was, was.row, was.col)}}`; // 배열 수식은 엑셀이 {=…} 로 보여 준다
  }
  const some = parts.map((x) => {
    if (x.kind === 'call') {
      return x.text.replace(/^(?:_xlfn\.|_xlws\.|_xll\.)+/i, '');
    }
    if (x.kind !== 'ref') {
      return x.text;
    }
    const [r1, c1, r2, c2] = [
      x.R1 ? `$${x.r1}` : turn(x.r1 + row, ROWS),
      `${x.C1 ? '$' : ''}${letters(x.C1 ? x.c1 : turn(x.c1 + col, COLS))}`,
      x.R2 ? `$${x.r2}` : turn(x.r2 + row, ROWS),
      `${x.C2 ? '$' : ''}${letters(x.C2 ? x.c2 : turn(x.c2 + col, COLS))}`,
    ];
    if (x.all) {
      return x.prefix + (x.all === 'cols' ? `${c1}:${c2}` : `${r1}:${r2}`);
    }
    return x.prefix + c1 + r1 + (x.one ? '' : `:${c2}${r2}`);
  });
  return `=${some.join('')}`;
}

// 함수마다 괄호 안의 조각을 쉼표로 나눈다: [{ name, args: [[조각…], …], open: 여는 괄호, close: 닫는 괄호 }]
export function calls({ parts }) {
  const [list, open] = [[], []];
  parts.forEach((x, i) => {
    if (x.kind === 'space') {
      return;
    }
    if (x.text === '(' || x.text === '{') {
      const name = x.text === '(' && parts[i - 1]?.kind === 'call' ? parts[i - 1].name : '';
      open.forEach(one => one.args[one.args.length - 1].push(x));
      open.push({ name, args: [[]], open: x });
      if (name) {
        list.push(open[open.length - 1]);
      }
      return;
    }
    if (x.text === ')' || x.text === '}') {
      const one = open.pop();
      one && (one.close = x);
    }
    if (x.text === ',' && x.kind === 'sign' && open.length) {
      open[open.length - 1].args.push([]);
      open.slice(0, -1).forEach(one => one.args[one.args.length - 1].push(x));
      return;
    }
    open.forEach(one => one.args[one.args.length - 1].push(x));
  });
  return list;
}
