// 표에서 찾아오는 식(VLOOKUP, SUMIF …)이 오류 없이 틀린 값을 주는 까닭
import { NUMBER, TEXT, within } from '../book.js';
import { place, span } from '../formula.js';

// 표 범위가 몇 번째 자리인지, 찾을 조건이 몇 번째인지
const TABLES = { 'VLOOKUP': [[1], 0], 'XLOOKUP': [[1, 2], 0], 'MATCH': [[1], 0], 'XMATCH': [[1], 0], 'LOOKUP': [[1, 2], 0], 'SUMIF': [[0, 2], 1], 'COUNTIF': [[0], 1], 'AVERAGEIF': [[0, 2], 1], 'SUMIFS': [[0, 1, 3, 5], 2], 'COUNTIFS': [[0, 2, 4], 1], 'AVERAGEIFS': [[0, 1, 3, 5], 2], 'RANK': [[1], 0], 'RANK.EQ': [[1], 0] };
const literal = parts => parts.every(x => ['number', 'text', 'bool', 'space', 'sign'].includes(x.kind));

export async function lookup(tools, rest) {
  const { book, trace, formulas, only, value, spot, at, isHead, rewrite } = tools;
  const [near, slides, askew, doubles] = [[], new Map(), [], []];
  const [sorted, repeated] = [new Map(), new Map()];
  const keyOf = area => [area.sheet, area.r1, area.c1, area.r2, area.c2].join('|');

  // 찾는 열이 작은 것부터 차례로 적혀 있는지: 'number'(숫자가 차례로), 'text'(글자가 차례로), ''(뒤죽박죽)
  const inOrder = (area) => {
    const key = keyOf(area);
    if (!sorted.has(key)) {
      const s = book.sheets[area.sheet];
      let [last, wrong, texts, numbers, word, mess] = [Number.NEGATIVE_INFINITY, false, 0, 0, '', false];
      within(s, { ...area, c2: area.c1 }, (i) => {
        if (s.kind[i] === NUMBER) {
          numbers += 1;
          wrong ||= s.value[i] < last;
          last = s.value[i];
        }
        else if (s.kind[i] === TEXT && s.value[i] !== '' && !(s.row[i] === area.r1 && isHead(area.sheet, area.r1))) {
          texts += 1;
          mess ||= s.value[i].toLowerCase() < word;
          word = s.value[i].toLowerCase();
        }
      });
      const [byText, disorder] = [texts > numbers, texts > numbers ? mess : wrong];
      sorted.set(key, disorder ? '' : byText ? 'text' : 'number');
    }
    return sorted.get(key);
  };

  // 표에 두 번 이상 나오는 이름 → 그 줄들
  const twice = (area) => {
    const key = keyOf(area);
    if (!repeated.has(key)) {
      const [s, rows] = [book.sheets[area.sheet], new Map()];
      within(s, { ...area, c2: area.c1 }, (i) => {
        if (s.value[i] !== '' && (s.kind[i] === TEXT || s.kind[i] === NUMBER)) {
          const name = `${s.kind[i]}|${String(s.value[i]).toLowerCase()}`;
          rows.has(name) ? rows.get(name).push(s.row[i]) : rows.set(name, [s.row[i]]);
        }
      });
      repeated.set(key, new Map(Array.from(rows).filter(([, list]) => list.length > 1)));
    }
    return repeated.get(key);
  };

  await formulas(rest, (sheet, i, one, s) => {
    for (const { name, args, close } of trace.callsOf(one)) {
      const exact = { VLOOKUP: 3, HLOOKUP: 3, MATCH: 2 }[name];
      const table = exact && args.length > 1 ? only(sheet, i, args[1]) : undefined;
      if (table) {
        const how = args.length > exact && args[exact].length ? value(sheet, i, args[exact]) : args.length > exact ? 0 : true;
        const loose = how === true || (typeof how === 'number' && how !== 0);
        if (loose && !literal(args[0]) && name !== 'HLOOKUP') {
          const order = inOrder(table);
          const better = args.length <= exact ? rewrite(sheet, i, [[close, [',0', close]]]) : rewrite(sheet, i, args[exact].map((x, n) => [x, n ? [] : '0']));
          order !== 'number' && near.push(spot(sheet, i, { name, missing: args.length <= exact, order, id: s.formula[i], better }));
        }
        // 정확히 찾는데 표에 같은 이름이 두 번 있고, 가져오는 값이 다르면 앞의 것만 나온다
        if (!loose && name === 'VLOOKUP' && table.r2 - table.r1 < 1048575 + 1 && twice(table).size) {
          const want = value(sheet, i, args[0]);
          const rows = want === undefined ? undefined : twice(table).get(`${typeof want === 'string' ? TEXT : NUMBER}|${String(want).toLowerCase()}`);
          const n = rows && value(sheet, i, args[2]);
          if (typeof n === 'number' && n >= 1) {
            const there = book.sheets[table.sheet];
            const cells = rows.map(row => at(table.sheet, row, table.c1 + n - 1));
            const values = new Set(cells.map(k => k < 0 ? '' : there.value[k]));
            values.size > 1 && doubles.push(spot(sheet, i, { want, table: table.sheet, rows: rows.slice(0, 4), values: cells.slice(0, 4).map(k => k < 0 ? '' : tools.shown(there, k)) }));
          }
        }
      }

      // $ 가 없어서 아래로 끌어 채울수록 밀리는 표
      if (Object.keys(TABLES).includes(name)) {
        const [where, key] = TABLES[name];
        const moving = where.some(n => args[n]?.filter(x => x.kind !== 'space').length === 1 && args[n].some(x => x.kind === 'ref' && !x.all && !x.one && !x.R1 && !x.R2 && x.r2 - x.r1 >= 2));
        const keyMoves = args[key]?.some(x => x.kind === 'ref' && x.one && !x.R1);
        const list = s.cols.get(s.col[i]);
        if (moving && keyMoves && list.length > 2) {
          const id = `${sheet}|${s.formula[i]}|${s.col[i]}`;
          slides.has(id) || slides.set(id, { name, cells: [], parts: where.flatMap(n => args[n] ?? []).filter(x => x.kind === 'ref' && !x.one && !x.all) });
          slides.get(id).cells.push(i);
        }
      }

      // 조건을 보는 줄과 더하는 줄이 어긋난 것
      const pairs = name === 'SUMIF' || name === 'AVERAGEIF' ? [[0, 2]] : name === 'SUMIFS' || name === 'AVERAGEIFS' ? [[0, 1], [0, 3], [0, 5]] : name === 'COUNTIFS' ? [[0, 2], [0, 4]] : [];
      for (const [a, b] of pairs) {
        const [x, y] = [a, b].map(n => args[n] && only(sheet, i, args[n]));
        if (x && y && x.r1 !== y.r1 && Math.abs(x.r1 - y.r1) < 5 && x.r2 - x.r1 > 1 && x.part.R1 === y.part.R1) {
          const { part } = y;
          const better = part.kind === 'ref' ? rewrite(sheet, i, [[part, { ...part, r1: part.r1 + x.r1 - y.r1, r2: part.r2 + x.r2 - y.r2 }]]) : undefined;
          askew.push(spot(sheet, i, { name, one: span(x), two: span(y), id: s.formula[i], better }));
          break;
        }
      }
    }
  });

  const moved = Array.from(slides.entries()).filter(([, { cells }]) => cells.length >= 3).map(([id, { name, cells, parts }]) => {
    const sheet = Number(id.split('|')[0]);
    const s = book.sheets[sheet];
    const [first] = cells;
    const nailed = parts.map(x => [x, { ...x, ...place(x, s.row[first], s.col[first]), R1: true, C1: true, R2: true, C2: true }]);
    return spot(sheet, first, { name, users: cells.length, last: spot(sheet, cells[cells.length - 1]), better: rewrite(sheet, first, nailed) });
  });
  const list = [['slides', 3, moved], ['near', near.some(x => x.order === '') ? 3 : 2, near], ['askew', 3, askew], ['doubles', 2, doubles]];
  return list.filter(([, , places]) => places.length).map(([id, rank, places]) => ({ id, rank, count: places.reduce((n, x) => n + (x.users ?? 1), 0), places }));
}
