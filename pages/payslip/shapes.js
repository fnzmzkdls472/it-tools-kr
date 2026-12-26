// 급여대장을 적는 꼴은 여럿이다. 사람마다 시트 하나, 달마다 한 줄, 명세서를 이어 붙인 것, 한 줄에 항목 하나, 다섯 명씩 토막 난 것.
// 모두 '한 사람이 한 줄' 인 표로 바꿔 놓으면 그다음은 한 가지로 할 수 있다
import { personLike } from '../mask/words.js';
import { dayIn, hours, monthIn, won } from './amount.js';
import { factsOf, yearFor } from './facts.js';
import { bare, flat, groupOf, isTotal, labelOf, spaced } from './labels.js';
import { MONEY, columnsOf, finish, has, headsOf, isNumber, looksName, meaning, nameOf, tablesIn, tablesOf, turned, worth } from './table.js';

const NAMED = { firm: '상호', month: '귀속월', payday: '지급일', id: '사번', name: '성명', birth: '생년월일', rrn: '주민등록번호', dept: '부서', rank: '직급' };
const whoOf = x => labelOf(x)?.kind === 'who' ? labelOf(x).key : undefined;

// ---- 여러 표를 한 표로 잇는다. 같은 이름의 칸은 한 칸이 되고, 없던 칸은 앞 칸의 뒤에 끼운다
export function join(tables) {
  const columns = [];
  const maps = tables.map((table) => {
    const seen = new Map();
    let last = -1;
    return table.columns.map((x) => {
      const key = `${flat((x.groups ?? []).join('/'))}|${flat(x.text)}`;
      const nth = seen.get(key) ?? 0;
      seen.set(key, nth + 1);
      const at = columns.findIndex(y => y.key === `${key}#${nth}`);
      if (at < 0) {
        columns.splice(last + 1, 0, { key: `${key}#${nth}`, column: x });
      }
      last = columns.findIndex(y => y.key === `${key}#${nth}`);
      return `${key}#${nth}`;
    });
  });
  const place = new Map(columns.map((x, i) => [x.key, i]));
  const spread = (cells, k) => {
    const out = columns.map(() => '');
    cells.forEach((x, i) => {
      out[place.get(maps[k][i])] = x;
    });
    return out;
  };
  const all = key => tables.flatMap((table, k) => (table[key] ?? []).map(x => ({ ...x, cells: spread(x.cells, k) })));
  return {
    ...tables[0],
    columns: columns.map((x, c) => ({ o: 0, c, text: x.column.text, groups: x.column.groups ?? [] })).map(x => ({ ...x, kind: undefined, ...meaning(x) })),
    people: all('people'),
    totals: all('totals'),
    loose: all('loose'),
  };
}

// ---- 한 줄에 항목 하나씩 적은 자료
const ITEM = /^(?:급여|임금|지급|공제|수당|항목)?(?:항목|항목명|항목명칭|내역|내역명|과목|과목명|수당명|명칭)$/;
const COST = /^(?:금액|항목금액|지급금액|지급액|급여액|금액원)$/;
const SPAN = /^(?:시간|시간수|일수|수량)$/;
const SIDE = /^(?:구분|항목구분|지급공제구분|지급\/공제|지급공제|급여구분|종류|유형)$/;
function longOf({ rows }) {
  const at = rows.slice(0, 40).findIndex((cells) => {
    const texts = cells.map(bare);
    return texts.some(x => ITEM.test(x)) && texts.some(x => COST.test(x)) && cells.some(x => ['name', 'id'].includes(whoOf(x))) && cells.filter(x => ['earn', 'cut'].includes(labelOf(x)?.kind)).length < 3;
  });
  if (at < 0) {
    return [];
  }
  const texts = rows[at].map(bare);
  const [item, cost, span] = [ITEM, COST, SPAN].map(shape => texts.findIndex(x => shape.test(x)));
  const side = texts.findIndex((x, c) => SIDE.test(x) && rows.slice(at + 1, at + 60).some(cells => /지급|공제/.test(cells[c] ?? '')));
  const who = rows[at].map(whoOf);
  const shop = rows[at].findIndex(x => /^(?:사업장|회사|상호|업체|법인)명?$/.test(bare(x)));
  if (shop >= 0 && who.some((key, c) => key === 'dept' && c !== shop)) { // '사업장' 과 '부서' 가 함께 있다
    who[shop] = 'firm';
  }
  const body = rows.map((cells, r) => ({ cells, r })).slice(at + 1).filter(({ cells }) => has(cells[item]) && Number.isFinite(won(cells[cost])));
  const people = new Map();
  const items = new Map();
  body.forEach(({ cells, r }) => {
    const facts = Object.fromEntries(who.map((key, c) => [key, cells[c]]).filter(([key, x]) => NAMED[key] && has(x)));
    const key = [facts.month, facts.id, facts.name].map(flat).join('|');
    const one = people.get(key) ?? { at: r, facts, list: [] };
    const group = side < 0 ? '' : spaced(cells[side]);
    const put = (text, groups, value) => {
      const name = `${groups.join('/')}|${flat(text)}`;
      items.has(name) || items.set(name, { text, groups });
      one.list.push([name, value]);
    };
    const [text, under] = [spaced(cells[item]), /합계|총계|^계$/.test(flat(group)) ? [] : group ? [group] : []];
    put(text, under, cells[cost]);
    span >= 0 && has(cells[span]) && hours(cells[span]) && put('시간', [...under, text], cells[span]);
    people.set(key, one);
  });
  if (body.length < people.size * 2 || !people.size) {
    return [];
  }
  const facts = Object.keys(NAMED).filter(x => who.includes(x));
  const place = ({ text, groups }) => /공제/.test(groups[0] ?? '') ? 1 : groups.length || labelOf(text)?.kind !== 'sum' ? 0 : 2;
  const order = Array.from(items).sort((a, b) => place(a[1]) - place(b[1])); // 지급, 공제, 합계의 차례로 둔다
  const columns = [...facts.map(x => ({ text: NAMED[x], groups: [] })), ...order.map(x => x[1])].map((x, c) => ({ o: 0, c, ...x })).map(x => ({ ...x, kind: undefined, ...meaning(x) }));
  return [finish({
    from: 'long',
    flip: false,
    tall: 1,
    around: rows.slice(Math.max(0, at - 12), at),
    columns,
    people: Array.from(people.values(), ({ at: r, facts: f, list }) => ({
      at: r,
      name: spaced(f.name ?? f.id),
      cells: [...facts.map(x => f[x] ?? ''), ...order.map(([name]) => {
        const got = list.filter(x => x[0] === name).map(x => x[1]);
        return got.length > 1 ? got.reduce((sum, x) => sum + (won(x) || 0), 0) : got[0] ?? '';
      })],
    })),
    totals: [],
    loose: [],
  })];
}

// ---- 항목이 아래로, 사람이 옆으로 늘어선 표가 몇 명씩 토막 나 위아래로 이어진 것
function blocksOf({ rows, merges = [] }) {
  const lead = cells => cells.find(has);
  const starts = rows.map((cells, r) => r).filter((r) => {
    const texts = rows[r].filter(has);
    return whoOf(texts[0]) === 'name' && texts.length > 1 && texts.slice(1).filter(x => looksName(x)).length * 2 > texts.length - 1;
  }).map((r) => {
    let top = r;
    while (top > 0 && whoOf(lead(rows[top - 1]) ?? '')) { // 이름 위에 적은 사번과 부서
      top -= 1;
    }
    return top;
  });
  if (starts.length < 2) {
    return [];
  }
  const tables = starts.flatMap((top, i) => {
    const end = starts[i + 1] ?? rows.length;
    const part = { rows: rows.slice(top, end), merges: merges.filter(x => x[0] >= top && x[2] < end).map(([a, b, c, d]) => [a - top, b, c - top, d]) };
    return tablesIn(part, true).slice(0, 1);
  });
  return tables.length > 1 ? [finish({ ...join(tables), from: 'blocks', around: rows.slice(Math.max(0, starts[0] - 12), starts[0]) })] : [];
}

// ---- '성명 | 김보기' 처럼 한 사람의 이름이 따로 적힌 자리
const INSIDE = /^([^:：\n]{2,10}?)\s*[:：]\s*(\S[^\n]*)$/;
// 이름표가 없는 명세서: '김보기님 12월 급여명세서'(한 시트에 여럿을 이어 붙이기도 한다), 시트 이름이 '김보기'
function titledOf(rows, sheet) {
  const some = rows.flatMap((cells, r) => cells.map((x, c) => ({ r, c, name: typeof x === 'string' && x.length < 60 && /명세|급여|임금/.test(x) ? spaced(x).match(/([가-힣]{2,4}) ?님/)?.[1] : undefined })))
    .filter(x => x.name && !/^(?:고객|사장|선생|직원|기사|강사|원장|점장|대표|임직원|여러분)$/.test(x.name))
    .filter((x, i, all) => !i || x.name !== all[i - 1].name);
  if (some.length) {
    return some;
  }
  const name = nameOf(sheet);
  const texts = rows.slice(0, 60).flat().filter(x => typeof x === 'string');
  return personLike(name) && !/[직회점팀부반조]$/.test(name) && texts.some(x => /명세|급여|임금|월급/.test(x)) && !texts.some(x => whoOf(x) === 'name') ? [{ r: 0, c: 0, name }] : [];
}
function anchorsOf(rows) {
  const out = [];
  rows.forEach((cells, r) => cells.forEach((x, c) => {
    if (typeof x !== 'string' || out.length > 400) {
      return;
    }
    const [, label, inside] = spaced(x).match(INSIDE) ?? [];
    if (label) {
      const name = inside?.split(/\s{2,}|[/|(,]/)[0].trim();
      whoOf(label) === 'name' && looksName(name) && out.push({ r, c, name });
      return;
    }
    if (whoOf(x) !== 'name') {
      return;
    }
    const right = cells.map((y, k) => [k, y]).filter(([k, y]) => k > c && has(y));
    const [one, two] = right;
    const below = rows.slice(r + 1, r + 9).map((y, k) => [r + 1 + k, y[c]]).filter(([, y]) => has(y));
    // '성명 | 직군 | 기본급 | 식대' 는 제목 줄이다. 이름은 오른쪽의 '직군' 이 아니라 아래에 있다
    const isHead = below[0] && looksName(below[0][1]) && !labelOf(below[0][1]) && right.filter(([, y]) => ['earn', 'cut'].includes(labelOf(y)?.kind)).length > 1 && !right.some(([, y]) => isNumber(y));
    if (!isHead && one && one[0] - c < 6 && looksName(one[1]) && !labelOf(one[1])) {
      (!two || labelOf(two[1]) || groupOf(two[1]) || INSIDE.test(two[1])) && out.push({ r, c, name: one[1] });
      return;
    }
    if (below[0] && below[0][0] - r < 4 && looksName(below[0][1]) && !labelOf(below[0][1]) && !(below[1] && looksName(below[1][1]))) {
      out.push({ r, c, name: below[0][1], under: true });
    }
  }));
  return out;
}

// 사람마다 차지하는 네모. 옆으로도 아래로도 늘어놓을 수 있다
function areasOf(rows, anchors) {
  const width = Math.max(...rows.map(x => x.length));
  const lines = Array.from(new Set(anchors.map(x => x.r))).map(r => anchors.filter(x => x.r === r));
  const first = Math.min(...anchors.map(x => x.c));
  const quiet = (cells, left, right) => cells.slice(left, right).every(x => !has(x) || (!isNumber(x) && !MONEY.includes(labelOf(x)?.kind)));
  const tops = lines.map(([{ r }], i) => {
    let top = r;
    const stop = i ? lines[i - 1][0].r : -1;
    while (top - 1 > stop && rows[top - 1].some(has) && quiet(rows[top - 1], 0, width)) {
      top -= 1;
    }
    // 빈 줄을 사이에 두고 위에 적은 '2026년 12월분 급여명세서'
    let up = top;
    while (up - 1 > stop && top - up < 2 && !rows[up - 1].some(has)) {
      up -= 1;
    }
    const last = up;
    while (up - 1 > stop && rows[up - 1].some(has) && quiet(rows[up - 1], 0, width)) {
      up -= 1;
    }
    return up < last && rows.slice(up, last).flat().some(x => typeof x === 'string' && /명세|급여|임금|월분|\d ?월/.test(x)) ? up : top;
  });
  return lines.flatMap((list, i) => list.map(({ r, c, name, under }, k) => {
    const left = list.length > 1 ? c - (list[0].c - Math.min(first, ...rows.slice(tops[i], tops[i + 1] ?? rows.length).map(x => x.findIndex(has)).filter(x => x >= 0))) : 0;
    return { r, name, under, top: tops[i], end: tops[i + 1] ?? rows.length, left, right: list[k + 1] ? list[k + 1].c - (c - left) : width };
  }));
}
const cut = (rows, { top, end, left, right }) => rows.slice(top, end).map(cells => cells.slice(left, right));

// ---- 이름표와 값의 짝: '기본급 | 2,300,000', 이름표 아래의 값, '지급일 : 2026-12-10'
const SIDES = { earn: '지급', cut: '공제', work: '근태' };
// low: 이름표 아래에 값을 적은 인적사항 줄
function pairsOf(rows, low) {
  const taken = new Set();
  const out = [];
  const find = (r, c) => {
    const k = rows[r].findIndex((x, i) => i > c && has(x));
    return k < 0 ? undefined : [r, k];
  };
  const text = x => typeof x === 'string' && !isNumber(x) && /[가-힣A-Za-z]/.test(x);
  // 빈 부서 칸 아래의 '공제 항목' 은 부서가 아니다. 직급에 적은 '사원' 과 '직원' 은 값이다
  const isValue = (x, name) => (!labelOf(x) && !groupOf(x)) || (['rank', 'type'].includes(whoOf(name)) && /^(?:사원|직원|근로자)$/.test(flat(x)));
  rows.forEach((cells, r) => cells.forEach((x, c) => {
    if (!has(x) || !text(x) || taken.has(`${r}|${c}`)) {
      return;
    }
    const [, label, inside] = spaced(x).match(INSIDE) ?? [];
    if (label && labelOf(label)) {
      out.push({ label, value: inside, r, c, way: 'in' });
      return;
    }
    const kind = labelOf(x)?.kind;
    const right = find(r, c);
    const value = right && rows[right[0]][right[1]];
    if (right && !(kind === 'who' && r === low) && (isNumber(value) || (kind === 'work' && hours(value)) || (['who', 'firm'].includes(kind) && isValue(value, x) && !INSIDE.test(value)))) {
      taken.add(`${right[0]}|${right[1]}`);
      const more = find(...right);
      const next = more && rows[more[0]][more[1]];
      if (more && ['earn', 'cut', 'either'].includes(kind) && typeof value === 'number' && Math.abs(value) < 745 && isNumber(next) && Math.abs(won(next)) > 999) { // '연장수당 | 12 | 198,000'
        taken.add(`${more[0]}|${more[1]}`);
        out.push({ label: '시간', upper: x, value, r, c, way: 'side' }, { label: x, value: next, r, c, way: 'side' });
        return;
      }
      out.push({ label: x, value, r, c, way: 'side' });
      return;
    }
    const deep = kind === 'who' ? 3 : 1;
    const under = [1, 2, 3].slice(0, deep).map(k => r + k).find(k => has(rows[k]?.[c]));
    // '지급금액' 아래의 값 왼쪽에 '기본급' 이 적혀 있으면 그 값은 기본급이다
    const left = under === undefined ? undefined : rows[under].slice(0, c).filter(has).pop();
    const below = under === undefined || (kind !== 'who' && [...MONEY, 'rate'].includes(labelOf(left)?.kind)) ? '' : rows[under][c]; // '시간급 | 924,000' 의 시간급도
    if (has(below) && (isNumber(below) || (kind === 'work' && hours(below)) || (kind === 'who' && isValue(below, x)))) {
      taken.add(`${under}|${c}`);
      out.push({ label: x, value: below, r, c, way: 'under' });
    }
  }));
  // 이름표가 늘어선 쪽(세로나 가로)에서 지급인지 공제인지 안다
  const line = x => x.way === 'under' ? `r${x.r}` : `c${x.c}`;
  const known = new Map();
  out.forEach((x) => {
    const kind = labelOf(x.label)?.kind;
    if (['earn', 'cut', 'work'].includes(kind)) {
      const some = known.get(line(x)) ?? {};
      some[kind] = (some[kind] ?? 0) + 1;
      known.set(line(x), some);
    }
  });
  return out.map((x) => {
    const heads = x.way === 'under' ? rows[x.r].slice(0, x.c) : rows.slice(0, x.r).map(cells => cells[x.c]);
    const word = heads.filter(y => typeof y === 'string' && SIDES[groupOf(y)] && !(labelOf(y)?.key && isTotal(y))).filter(y => !labelOf(y) || /^(?:지급|공제)/.test(flat(y))).map(groupOf).pop();
    const most = Object.entries(known.get(line(x)) ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
    const side = word ?? most;
    return { ...x, groups: x.way === 'in' ? [] : [SIDES[side], x.upper].filter(Boolean) };
  }).filter(x => labelOf(x.label) || (x.groups.length && isNumber(x.value) && !groupOf(x.label)));
}

// 한 사람의 명세서에 적힌 '사업장 : 별빛상사' 는 부서가 아니라 회사 이름이다
const isPlace = x => flat(x.label).startsWith('사업장');

// 짝들을 한 줄짜리 표로 만든다
function cardOf(rows, area, { sheet, today }) {
  const part = cut(rows, area);
  const pairs = pairsOf(part, area.under ? area.r - area.top : undefined);
  const items = pairs.filter(x => labelOf(x.label)?.kind !== 'who');
  const who = key => pairs.find(x => whoOf(x.label) === key && !isPlace(x))?.value;
  // 입사일, 부서 이름이 급여를 준 달이나 가게 이름으로 읽히지 않게 뺀다
  const own = new Set(pairs.filter(x => whoOf(x.label) && !isPlace(x) && !['month', 'payday'].includes(whoOf(x.label))).map(x => x.value));
  const calm = part.map(cells => cells.map(x => own.has(x) ? '' : x));
  const low = calm.filter(cells => cells.some(has)).slice(-3).filter(cells => cells.filter(has).length === 1);
  const names = new Set([flat(area.name), ...Array.from(own, flat)]);
  const facts = factsOf(calm.slice(0, area.r - area.top + 4), { sheet, file: '', today, names });
  facts.firm = facts.firm ?? factsOf(low, { today, names }).firm;
  const info = { firm: facts.firm, month: monthIn(who('month') ?? '') || facts.month, payday: dayIn(who('payday')) || facts.payday, id: who('id'), name: area.name, birth: who('birth'), rrn: who('rrn'), dept: who('dept'), rank: who('rank') };
  if (items.filter(x => MONEY.includes(labelOf(x.label)?.kind)).length < 2) {
    return undefined;
  }
  return {
    columns: [...Object.keys(info).map(x => ({ text: NAMED[x], groups: [] })), ...items.map(x => ({ text: spaced(x.label), groups: x.groups }))],
    people: [{ at: area.r, name: spaced(area.name), cells: [...Object.values(info).map(x => x ?? ''), ...items.map(x => x.value)] }],
  };
}

// ---- 한 사람의 표에 달마다 한 줄(또는 한 칸)씩 적은 것
const monthLike = x => typeof x === 'string' && spaced(x).length < 14 && Boolean(monthIn(x, 2026)) && !dayIn(x) && !/[가-힣]{3}/.test(spaced(x));
function yearIn(rows, { sheet, file }) {
  const year = x => Number(String(x ?? '').match(/(?:^|\D)(20\d\d)(?:\D|$)/)?.[1] ?? 0);
  const free = rows.flatMap(cells => cells.filter((x, c) => typeof x === 'string' && !dayIn(x) && !/입사|퇴사|퇴직|생년|생일|작성|출력|인쇄/.test(`${x}${cells.slice(0, c).filter(has).pop() ?? ''}`)));
  return [...free, sheet, file].map(year).find(Boolean) ?? 0;
}
function monthsOf(rows, merges, area, about) {
  const whole = cut(rows, area);
  const shift = merges.filter(([a, b, c, d]) => a >= area.top && c < area.end && b >= area.left && d < area.right).map(([a, b, c, d]) => [a - area.top, b - area.left, c - area.top, d - area.left]);
  const row = area.r - area.top;
  const facts = pairsOf(whole, area.under ? row : undefined).filter(x => NAMED[whoOf(x.label)] && !['month', 'payday'].includes(whoOf(x.label)) && Math.abs(x.r - row) < 4); // 이름 가까이 적은 사번과 부서
  const lines = new Set(facts.filter(x => x.way !== 'under').map(x => x.r));
  const kept = whole.map((cells, r) => lines.has(r) && !cells.some(x => typeof x === 'number' && Math.abs(x) > 9999) ? cells.map(() => '') : cells);
  const read = (part, spans) => {
    const head = headsOf(part).filter(x => !x.name || part.slice(x.to + 1).every(cells => !cells.some(y => looksName(y) && nameOf(y) !== nameOf(area.name)))).sort((a, b) => b.money - a.money)[0];
    if (!head) {
      return undefined;
    }
    const { tall, columns: raw } = columnsOf(part, spans, head);
    const columns = raw.map(x => ({ ...x, kind: undefined, ...meaning(x) }));
    const first = Math.min(...columns.filter(x => MONEY.includes(x.kind)).map(x => x.c));
    const body = part.map((cells, r) => ({ cells, r })).slice(head.to + 1);
    const at = Array.from({ length: Math.min(first, 8) }, (_, c) => ({ c, n: body.filter(x => monthLike(x.cells[c]) || (typeof x.cells[c] === 'number' && x.cells[c] > 0 && x.cells[c] < 13 && columns.some(y => y.c === c && y.key === 'month'))).length })).sort((a, b) => b.n - a.n)[0];
    if (!at?.n || tall > 1) {
      return undefined;
    }
    const year = yearIn([...whole.slice(0, row + 3), ...rows.slice(0, 4)], about);
    const months = body.map(({ cells, r }) => {
      const x = cells[at.c];
      const text = typeof x === 'number' ? `${x}월` : x;
      const only = Number(spaced(text).match(/(?:^|\D)(\d{1,2}) ?월/)?.[1] ?? 0);
      return { cells, r, month: monthLike(text) && !isTotal(x) ? monthIn(text, year || yearFor(only, about.today)) : '' };
    }).filter(x => x.month && x.cells.some(isNumber));
    if (!months.length) {
      return undefined;
    }
    const who = key => facts.find(x => whoOf(x.label) === key && !isPlace(x))?.value ?? '';
    const info = { id: who('id'), name: area.name, birth: who('birth'), rrn: who('rrn'), dept: who('dept'), rank: who('rank') };
    const own = columns.filter(x => x.c !== at.c && !(x.kind === 'who' && x.key !== 'payday'));
    return {
      columns: [{ text: NAMED.month, groups: [] }, ...Object.keys(info).map(x => ({ text: NAMED[x], groups: [] })), ...own.map(x => ({ text: x.text, groups: x.groups }))],
      people: months.map(({ cells, r, month }) => ({ at: area.top + r, name: spaced(area.name), cells: [month, ...Object.values(info), ...own.map(x => cells[x.c] ?? '')] })),
    };
  };
  const wide = turned({ rows: kept, merges: shift });
  return read(kept, shift) ?? read(wide.rows, wide.merges);
}

// 한 분뿐인 대장의 합계 줄은 바로 위의 줄과 금액이 모두 같다. 남겨 두면 '합계 | 2,300,000' 이 그분의 항목이 된다
// '지급합계 | 2,300,000 | 공제합계 | 103,500' 처럼 이름표가 또 있는 줄은 명세서의 것이다
function isEcho(rows, r) {
  const texts = rows[r].filter(x => has(x) && !isNumber(x));
  if (texts.length !== 1 || !isTotal(texts[0])) {
    return false;
  }
  const paid = rows[r].map((x, c) => [c, x]).filter(([, x]) => isNumber(x) && Math.abs(won(x)) > 999);
  return paid.length > 1 && [1, 2].some(k => paid.every(([c, x]) => rows[r - k] && won(rows[r - k][c]) === won(x)));
}

// 사람마다 따로 적힌 것. 달마다 한 줄이면 그대로, 아니면 명세서 모양으로 읽는다
function apart(sheet, about) {
  const { merges = [] } = sheet;
  const rows = sheet.rows.map((cells, r) => (isEcho(sheet.rows, r) ? [] : cells));
  const named = anchorsOf(rows);
  const anchors = named.length ? named : titledOf(rows, about.sheet);
  if (!anchors.length) {
    return [];
  }
  const areas = areasOf(rows, anchors);
  const around = rows.slice(0, areas[0].top + 3);
  return areas.map(area => monthsOf(rows, merges, area, about) ?? cardOf(rows, area, about)).filter(Boolean).map(x => ({ ...x, around, totals: [], loose: [] }));
}

// ---- 한 시트에 같은 분들을 두 번 적은 것
const holds = (table, kind, key) => table.columns.some(x => x.kind === kind && (!key || x.key === key));
const spots = table => table.columns.map((x, i) => ({ ...x, i }));
const paidIn = (cells, i) => won(cells[i]) || 0;
// 표 바로 위에 적은 달이 다르면 같은 분들이어도 다른 달의 대장이다
const titled = table => (table.above ?? []).flat().map(x => (typeof x === 'string' ? monthIn(x, 2026) : '')).find(Boolean);
const isApart = (a, b) => a.when !== b.when || a.year !== b.year || a.strip?.label !== b.strip?.label || Boolean(titled(a) && titled(b) && titled(a) !== titled(b));
// one 의 사람마다 other 에서 같은 분의 줄을 찾는다. 나란한 줄에 적힌 것부터, 그다음은 적은 글이 같은 것, 이름만 같은 것의 차례로
function matesOf(one, other, taken = new Set()) {
  const keysOf = ({ people, columns }) => {
    const at = columns.findIndex(x => x.key === 'id');
    return people.map(x => ({ x, text: flat(x.name), name: flat(nameOf(x.name)), id: flat(x.cells[at] ?? '') }));
  };
  const [mine, rest, mates] = [keysOf(one), new Map(), new Map()];
  keysOf(other).filter(y => !taken.has(y.x)).forEach((y) => {
    rest.has(y.name) || rest.set(y.name, []);
    rest.get(y.name).push(y);
  });
  [(a, b) => !one.flip && !other.flip && a.x.at === b.x.at, (a, b) => a.text === b.text, () => true].forEach((isClose) => {
    mine.filter(a => !mates.has(a.x)).forEach((a) => {
      const list = rest.get(a.name) ?? [];
      const at = list.findIndex(b => (!a.id || !b.id || a.id === b.id) && isClose(a, b));
      at >= 0 && mates.set(a.x, list.splice(at, 1)[0].x);
    });
  });
  return mates;
}
// other 의 칸들(more)을 같은 분의 줄 뒤에 붙인다. alone: other 에만 있는 사람
function glue(one, other, { mates, more, alone = [] }) {
  const own = cells => more.map(x => cells?.[x.i] ?? '');
  const none = one.columns.map(() => '');
  const far = one.columns.reduce((n, x) => Math.max(n, x.c), 0) + 1000; // 앞 표의 칸들보다 뒤에 있는 것으로 본다
  const last = other.totals[other.totals.length - 1];
  const totals = one.totals.length || !last ? one.totals : [{ ...last, cells: none }];
  return {
    ...one,
    columns: [...one.columns, ...more.map(({ i: _, ...x }) => ({ ...x, c: x.c + far }))],
    people: [...one.people.map(x => ({ ...x, cells: [...x.cells, ...own(mates.get(x)?.cells)] })), ...alone.map(x => ({ ...x, cells: [...none, ...own(x.cells)] }))],
    totals: totals.map((x, k) => ({ ...x, cells: [...x.cells, ...own(k === totals.length - 1 ? last?.cells : undefined)] })),
    loose: one.loose.map(x => ({ ...x, cells: [...x.cells, ...own()] })),
  };
}

// 두 표의 항목을 더하고 빼면 거의 모두에게 뒤 표의 실지급액이 되는지
function isWhole(one, other, mates) {
  const net = other.columns.findIndex(x => x.kind === 'sum' && x.key === 'net');
  const add = ({ columns }, { cells }) => columns.reduce((sum, x, i) => sum + ({ earn: 1, cut: -1 }[x.kind] ?? 0) * paidIn(cells, i), 0);
  return Array.from(mates).filter(([a, b]) => Math.abs(add(one, a) + add(other, b) - paidIn(b.cells, net)) <= 3).length * 4 > mates.size * 3;
}
// 지급내역과 공제내역을 위아래나 옆의 두 표로 나누어 적은 것. 따로 읽으면 공제가 빠진 명세서가 나간다
// 옆으로 긴 대장의 가운데에 이름을 한 번 더 적은 것도 둘로 나뉘어 읽힌다. 이것은 이어서 실지급액이 맞을 때만 잇는다
function halvesOf(off, tables, joined) {
  const isOff = holds(off, 'cut') && !holds(off, 'earn') && !(off.above ?? []).flat().some(x => groupOf(x) === 'firm'); // '사업주 부담금' 표는 뗀 돈이 아니다
  const isSame = (x, y) => MONEY.includes(x.kind) && x.kind === y.kind && flat(x.text) === flat(y.text);
  const isPay = x => x !== off && !isApart(x, off) && holds(x, 'earn') && !x.columns.some(y => off.columns.some(z => isSame(y, z)))
    && (isOff ? joined.has(x) || !holds(x, 'cut') : holds(off, 'sum', 'net') && !holds(x, 'sum', 'net'));
  const taken = new Set();
  const found = tables.filter(isPay).map((one) => {
    const mates = matesOf(one, off, taken);
    const isFit = mates.size * 2 >= Math.min(one.people.length, off.people.length) && (isOff || isWhole(one, off, mates));
    isFit && mates.forEach(x => taken.add(x));
    return { one, mates, isFit };
  });
  // 이름을 다르게 적어서 아무도 찾지 못했지만 사람 수가 같으면, 공제가 없는 것처럼 넘기지 않고 뗀 돈만 있는 분들로 보인다
  const like = isOff && !taken.size ? found.find(x => x.one.people.length > 1 && x.one.people.length === off.people.length) : undefined;
  return new Map((like ? [like] : found.filter(x => x.isFit)).map(x => [x.one, x.mates]));
}
function pairUp(tables) {
  const joined = new Set();
  let out = tables;
  tables.forEach((off) => {
    const halves = halvesOf(off, out, joined);
    if (!halves.size) {
      return;
    }
    const taken = new Set(Array.from(halves.values()).flatMap(x => Array.from(x.values())));
    const rest = off.people.filter(x => !taken.has(x));
    let alone = !taken.size || rest.length <= taken.size ? rest : []; // 지급 쪽에 이름이 없는 분도 버리지 않는다
    out = out.filter(x => x !== off).map((one) => {
      if (!halves.has(one)) {
        return one;
      }
      const whole = glue(one, off, { mates: halves.get(one), alone, more: spots(off).filter(x => x.kind !== 'who' || !holds(one, 'who', x.key)) });
      alone = [];
      joined.add(whole);
      return whole;
    });
  });
  return out;
}

// 대장 옆이나 아래에 같은 분들만 다시 적은 계산표: '성명 | 연장시간 | 시급 | 연장수당'. 다른 급여대장으로 읽으면 모두가 두 번 나온다
// 대장에 적힌 금액을 또 적은 칸은 빼고, 시간과 시급처럼 대장에 없는 것만 그분의 줄에 붙인다
function noted(main, side) {
  if (main === side || isApart(main, side) || !holds(main, 'earn') || !(holds(main, 'sum') || holds(main, 'cut'))) {
    return undefined;
  }
  const mates = matesOf(main, side);
  const pairs = Array.from(mates, ([a, b]) => [a.cells, b.cells]);
  const isPaid = i => pairs.some(([, b]) => paidIn(b, i));
  const isAgain = (x, y) => pairs.every(([a, b]) => Math.abs(paidIn(a, y.i) - paidIn(b, x.i)) <= 3);
  const alike = (x, y) => flat(x.text) === flat(y.text) ? 3 : x.key === y.key && x.key !== 'other' ? 2 : new Set(pairs.map(([, b]) => paidIn(b, x.i))).size > 1 ? 1 : 0; // 이름이 달라도 사람마다 다른 금액이 모두 같으면 그 칸이다
  const twinOf = x => spots(main).filter(y => (MONEY.includes(y.kind) || y.unknown) && alike(x, y) && isAgain(x, y)).sort((a, b) => alike(x, b) - alike(x, a))[0];
  const items = spots(side).filter(x => x.kind === 'earn' && isPaid(x.i)).map(x => ({ ...x, twin: twinOf(x) }));
  const isCopy = items.length > 0 && items.every(x => x.twin);
  if (mates.size * 2 <= side.people.length || (!isCopy && (mates.size < side.people.length || holds(side, 'sum')))) {
    return undefined;
  }
  // '성명 | 시간 | 시급 | 금액' 의 금액이 대장의 연장수당이면 그 시간은 연장한 시간이다
  const only = items.length === 1 && items[0].twin?.kind === 'earn' && items[0].twin.key !== 'base' ? items[0].twin : undefined;
  const named = x => (only && x.kind === 'work' && x.key === 'hours' ? { ...x, key: only.key, text: '시간', groups: [flat(only.text).replace(/(?:수당|금액)$/, '')] } : x);
  const isKnown = x => holds(main, x.kind, x.key);
  const isTold = x => main.columns.some(y => flat(y.text) === flat(x.text));
  const isNew = { earn: x => items.some(y => y.i === x.i && !y.twin), skip: x => !isTold(x), work: x => !isKnown(x), rate: x => !isKnown(x), who: x => !isKnown(x) };
  const more = spots(side).map(named).filter(x => isNew[x.kind]?.(x));
  return glue(main, side, { mates, more: more.map(x => (x.kind === 'earn' && !holds(main, 'sum') ? { ...x, soft: true, unknown: true } : x)) }); // 맞춰 볼 합계가 없으면 넣을지 묻는다
}
function tuckIn(tables) {
  let out = tables;
  tables.filter(x => !holds(x, 'cut') && !holds(x, 'sum', 'net')).forEach((side) => {
    const next = out.map(x => noted(x, side));
    const at = out.includes(side) ? next.findIndex(Boolean) : -1;
    out = at < 0 ? out : out.map((x, k) => (k === at ? next[k] : x)).filter(x => x !== side);
  });
  return out;
}

// 표 둘을 옆으로 나란히 둔 것
function slice({ rows, merges = [], tucked = [], ...rest }, parts) {
  return parts.map(([a, b]) => ({
    ...rest,
    rows: rows.map(x => x.slice(a, b)),
    merges: merges.filter(x => x[1] >= a && x[3] < b).map(([r, c, d, e]) => [r, c - a, d, e - a]),
    tucked: tucked.filter(c => c >= a && c < b).map(c => c - a),
  }));
}
// 빈 칸을 사이에 두고 저마다 '이름' 이 적힌 제목을 가진 것. 제목의 높이는 다를 수 있다
function bandsOf(sheet) {
  const { rows } = sheet;
  const wide = Math.max(0, ...rows.map(x => x.length));
  const names = rows.flatMap(cells => cells.map((x, c) => c).filter(c => typeof cells[c] === 'string' && whoOf(cells[c]) === 'name'));
  if (new Set(names).size < 2 || wide > 200) {
    return undefined;
  }
  const full = Array.from({ length: wide }, (_, c) => rows.some(cells => has(cells[c])));
  const endAt = (a) => {
    const at = full.findIndex((x, c) => c > a && !x);
    return at < 0 ? wide : at;
  };
  const bands = full.map((x, c) => c).filter(c => full[c] && !full[c - 1]).map(a => [a, endAt(a)]);
  const starts = bands.filter(([a, b]) => headsOf(rows.map(x => x.slice(a, b))).some(x => x.name)).map(([a]) => a);
  return starts.length < 2 ? undefined : slice(sheet, starts.map((a, i) => [i ? a : 0, starts[i + 1] ?? wide]));
}
function sidesOf(sheet) {
  const { rows } = sheet;
  const bands = bandsOf(sheet);
  if (bands) {
    return bands;
  }
  for (const cells of rows.slice(0, 60)) {
    const names = cells.map((x, c) => c).filter(c => typeof cells[c] === 'string' && whoOf(cells[c]) === 'name');
    if (names.length < 2) {
      continue;
    }
    const starts = [0, ...names.slice(1).map((c, i) => {
      let at = c;
      while (at - 1 > names[i] && has(cells[at - 1]) && ['who', 'skip'].includes(labelOf(cells[at - 1])?.kind)) {
        at -= 1;
      }
      return at;
    })];
    const parts = starts.map((from, i) => [from, starts[i + 1] ?? Math.max(...rows.map(x => x.length))]);
    const counts = parts.map(([a, b]) => cells.slice(a, b).filter(x => MONEY.includes(labelOf(x)?.kind)).length);
    if (Math.min(...counts) > 0 && Math.max(...counts) > 1) {
      return slice(sheet, parts);
    }
  }
  return undefined;
}

// 시트 하나를 가장 잘 읽은 것. { tables, parts } 가운데 parts 는 사람마다 따로 적힌 것이라서 다른 시트의 것과 이을 수 있다
export function readSheet(sheet, about) {
  const sides = sidesOf(sheet);
  if (sides) {
    const around = sheet.rows.slice(0, 12);
    return { tables: tuckIn(pairUp(sides.flatMap(x => tablesOf(x)).map(x => ({ ...x, around: x.around.length ? x.around : around })))) };
  }
  const plain = pairUp(tablesOf(sheet));
  const long = longOf(sheet);
  const best = [plain, long, blocksOf(sheet)].reduce((a, b) => (worth(b) > worth(a) ? b : a));
  const parts = apart(sheet, about);
  const mine = parts.length ? [finish({ ...join(parts), from: 'apart', flip: false, tall: 1 })] : [];
  // 같은 사람을 한 번 읽은 것과 여러 달 읽은 것을 견줄 때, 이름이 여럿 나오는 쪽을 고른다
  // 한 분의 지급과 공제가 표 둘로 나뉘어 읽히는 것보다 한 장으로 읽는 것이 낫다. 사람마다 제목 줄을 따로 적은 대장은 표가 여럿이어도 한 분이 한 번씩만 나온다
  const tables = best.filter(x => !x.strip?.label); // 한 줄만 고른 것은 같은 분들을 달리 읽은 것이다
  const found = tables.flatMap(x => x.people.map(y => flat(nameOf(y.name))));
  const isWhole = tables.length > 1 && new Set(found).size === found.length && tables.every(x => x.columns.some(y => y.key === 'net'));
  const isLined = parts.length === 1 && best.some(x => x.when || x.people.some(y => y.line)); // 한 분뿐인 대장에 달이나 줄이 여럿인 것
  return !isWhole && !isLined && (worth(mine) > worth(best) || (mine.length && tables.length > 1 && worth(mine) === worth(best))) ? { tables: mine, parts } : { tables: best === plain ? tuckIn(plain) : best };
}
