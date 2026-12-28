// 표 하나를 훑어 시각이 든 칸마다 누구의 어느 날의 무엇인지 찾는다. 하루치는 쪽지(slip)로, 하나씩 찍힌 것은 punch 로 모은다.
// 날은 열의 머리나 그 줄의 날짜에서, 사람은 열의 머리나 그 줄의 이름에서, 무엇인지는 열의 이름표나 그 줄의 이름표에서 온다
import { besides, closedDays, hasBeside } from './beside.js';
import { clockIn, shown, unitOf } from './cell.js';
import { glance } from './glance.js';
import { isGhost, originOf } from './grid.js';
import { sampleOf } from './stat.js';
import { dayOf, rowReader } from './row.js';
import { CLOCKS, scaleIn } from './scale.js';
import { linesIn } from './lines.js';
import { put, slipOf } from './slip.js';
import { daysAfter, spreadOver } from './until.js';
import { peopleIn } from './who.js';
import { modeOf } from './modes.js';
import { isAside } from './total.js';
import { wordIn, wordOf } from './words.js';

const HELD = new Set([...CLOCKS, 'break', 'restin', 'restout', 'away', 'back', 'gone', 'told', 'next', 'prev', 'dateout', 'word', 'shift', 'other', 'flag', 'result']);

// 값이 드는 칸들. cross 는 날짜나 이름이 옆으로 놓인 표
export function readyCells(block) {
  const cross = block.axis || block.cols.some(x => x.who);
  let [key, last] = [0, null];
  block.cross = cross;
  block.punch = !cross && block.cols.some(x => x.role === 'time' || x.role === 'at') && !block.cols.some(x => ['in', 'out', 'range'].includes(x.role));
  block.cells = block.cols.filter((x) => {
    if (x.day || x.week) {
      x.on ??= x.day ? last?.day && sameDay(last.day, x.day) ? last.on : dayOf(x.day, x.week) : { y: 0, m: 0, d: 0, w: x.week, n: null };
      key += Number(!last || last.on !== x.on || last.c !== x.c - 1);
      last = x;
      x.key = key;
      return !['word', 'sum', 'skip', 'pay', 'private'].includes(x.role);
    }
    x.key = x.who || (x.ahead < 0 && x.role === 'out' ? 'back' : 0);
    return cross ? Boolean(x.who) && (CLOCKS.has(x.role) || ['break', 'told', 'word', 'next', ''].includes(x.role)) : HELD.has(x.role);
  });
  inTurns(block.cells);
  block.family = `${cross}|${[...new Set(block.cells.map(x => x.role).filter(x => CLOCKS.has(x)))].sort().join()}`;
  block.timeless = !block.cells.some(x => ['in', 'out', 'range', 'time', 'at', ''].includes(x.role)); // 시각 없이 일한 시간만 적은 표
  return block.cells.length;
}

// '출근 | 퇴근 | 출근 | 퇴근' 처럼 같은 이름이 되풀이되면 앞에서부터 첫째, 둘째 근무다. 한쪽이 비어도 짝이 어긋나지 않게 차례를 적어 둔다
function inTurns(cells) {
  const lists = new Map();
  for (const x of cells) {
    if (x.role === 'in' || x.role === 'out') {
      const key = `${x.key}|${x.group}|${x.nth}`;
      lists.set(key, [...lists.get(key) ?? [], x]);
    }
  }
  for (const list of lists.values()) {
    list.length > 3 && list.length % 2 === 0 && list.every((x, i) => x.role === (i % 2 ? 'out' : 'in')) && list.forEach((x, i) => (x.turn = Math.floor(i / 2) + 1));
  }
}

// 휴게 1 이 한 시간인지 이 표만으로 모르면 이름표가 같은 다른 표의 것까지 본다
function unitIn(col, values, { kin = [], scales = new Map() }) {
  const own = unitOf(col, values);
  const key = `${col.role}|${col.label}`;
  if (own.sure || kin.length < 2) {
    return own;
  }
  scales.has(key) || scales.set(key, unitOf(col, kin.flatMap(({ grid, block }) => block.cols.filter(x => x.role === col.role && x.label === col.label).flatMap(x => sampleOf(block.start, block.end).map(r => grid.rows[r][x.c]).filter(v => glance(v))))));
  return scales.get(key);
}

export function placeTable(grid, block, first, crowd, { dot, unit, modes } = {}) {
  const t = { said: modes ?? {}, slips: [], punches: [], odd: [], totals: [], nameless: [], infos: [], names: new Set(), scale: scaleIn(grid, block, dot), units: {}, seq: [], days: new Set() };
  t.keep = (day, by) => { // 해나 달을 모르는 날은 나온 차례대로 모아 둔다. 어느 달인지는 month.js 가 정한다
    day.n === null && t.seq.push(Object.assign(day, { by }));
    t.days.add(day);
    return day;
  };
  first.day && t.keep(first.day, null);
  block.axis && block.cells.forEach(x => t.seq[t.seq.length - 1] === x.on || t.keep(x.on, null));
  const read = rowReader(grid, block, first, crowd, t);
  const rows = sampleOf(block.start, block.end).filter(r => !isAside(grid.rows[r]));
  block.cells.forEach((x) => {
    const values = rows.map(r => grid.rows[r][x.c]).filter(v => glance(v));
    if (['break', 'told', 'gone'].includes(x.role)) {
      const one = unitIn(x, values, grid);
      t.units[x.c] = one.sure || x.role !== 'break' ? one : { ...one, unit: unit ?? one.unit };
    }
    x.dated = values.some(v => glance(v) === 5);
  });
  block.cells.some(x => x.dated && x.role === 'in') && (first.day = null); // 출근 시각에 날짜가 붙어 있으면 제목의 날짜보다 먼저다
  const add = (slip) => {
    slip.day && (slip.day.used = true);
    t.slips.push(slip);
    return slip;
  };
  const walk = block.punch ? punchRow(grid, block, t, add) : slipRow(grid, block, t, add, crowd);
  const isSaid = hasBeside(block);
  for (let r = block.start; r <= block.end; r += 1) {
    const at = read(r);
    if (at.kind === 'data') {
      for (const who of at.crew ?? [at.who]) {
        who && t.names.add(who);
        const from = t.slips.length;
        (at.real || isSaid(grid.rows[r])) && walk(grid.rows[r], r, at.crew ? { ...at, who } : at);
        const rest = at.dated < 0 ? [] : daysAfter(at.day, grid.rows[r][at.dated]);
        rest.length && spreadOver(t, from, rest, { v: grid.rows[r][at.dated], c: at.dated });
      }
    }
    else if (at.kind !== 'blank') {
      ({ total: t.totals, nameless: t.nameless, info: t.infos })[at.kind].push({ r, day: at.day });
    }
  }
  t.isInside && closedDays(t);
  const rank = x => x.nth * 2 + Number(x.side === 'out');
  t.slips.forEach(x => x.sides.some((y, i) => i && rank(x.sides[i - 1]) > rank(y)) && x.sides.sort((a, b) => rank(a) - rank(b))); // 퇴근 칸이 앞에 있는 표도 있다
  return t;
}

// 찍힌 것 하나가 한 줄
function punchRow(grid, block, t, add) {
  const [mode, result] = ['mode', 'result'].map(role => block.cols.find(x => x.role === role));
  const [texts, times] = [['word', 'shift', 'other', 'flag'], ['time', 'at']].map(roles => block.cells.filter(x => roles.includes(x.role)));
  return (row, r, at) => {
    const hidden = grid.hidden.has(r);
    const said = mode ? row[mode.c] : '';
    const spoiled = result ? { 'fail': 'fail', '': /중복|재인증/.test(row[result.c]) ? 'again' : /실패|거부|오류|불가|미등록|fail|deny|denied|error/i.test(row[result.c]) ? 'fail' : '' }[modeOf(String(row[result.c] ?? ''))] ?? '' : '';
    let last = null;
    for (const x of times) {
      const v = row[x.c];
      const found = clockIn(v, { scale: t.scale, dated: x.dated });
      for (const y of found?.times ?? []) {
        const day = y.on ? t.keep(dayOf(y.on), at.who) : at.day;
        day && (day.used = true);
        t.punches.push(last = { who: at.who, day, t: y.t, mode: said, named: mode?.named, spoiled, sure: Boolean(y.on), r, c: x.c, v, hidden, word: '' });
      }
      found && !found.times.length && (found.bad || found.spans.length) && add({ ...slipOf(at, r, hidden), bad: [{ c: x.c, v }], raw: [shown(v)] });
    }
    const words = texts.filter(x => glance(row[x.c]) === 1).map(x => ({ x, v: row[x.c] }));
    if (last) {
      words.forEach(({ v }) => wordOf(v) && wordOf(v) !== 'done' && (last.word = shown(v)));
    }
    else { // 시각 없이 '연차' 만 적힌 줄
      const slip = slipOf(at, r, hidden);
      [...words, ...(mode && glance(said) === 1 ? [{ x: mode, v: said }] : [])].forEach(({ v }) => ['off', 'away', 'late'].includes(wordIn(v)) && put(slip, 'other', { v }));
      slip.words.length && add(slip);
    }
  };
}

const LINED = new Set(['break', 'told', 'gone', 'sum', 'skip', 'word']); // 출근과 퇴근 칸이 있어도 '휴게' 줄에 든 것은 쉰 시간이다
// 하루나 한 칸에 하루치가 든 줄
function slipRow(grid, block, t, add, crowd) {
  const line = block.cols.find(x => x.role === 'line');
  const lines = linesIn(grid, block, t.scale, t.said);
  t.strange = lines.asked;
  const shift = [...block.shared, ...block.cols].find(x => x.role === 'shift' && !block.cells.includes(x));
  const beside = besides(block, { add, crowd, names: t.names, lost: t.nameless });
  const [run, seen] = [new Map(), new Set()];
  const kept = new Map(block.cells.map(x => [x, { ahead: x.role === 'out' && x.ahead < 0 ? 0 : x.ahead ?? 0, nth: 0, turn: x.turn ?? 0, group: '', c: x.c, v: '', unit: t.units[x.c]?.unit ?? '', loose: false, scale: t.scale, dated: x.dated, label: x.name ?? x.label }])); // 6만 줄이라 칸마다 하나를 고쳐 쓴다
  let last = { who: null, day: null };
  return (row, r, at) => {
    const hidden = grid.hidden.has(r);
    const said = lines.of(row, r);
    const mark = said ? `${said.role}${said.nth}${said.group}` : '';
    if (!said || at.who !== last.who || !sameDay(at.day, last.day) || seen.has(mark)) { // 출근 줄과 퇴근 줄은 한 쪽지에 모은다
      run.clear();
      seen.clear();
    }
    last = at;
    seen.add(mark);
    for (const x of block.cells) {
      const v = !glance(row[x.c]) ? row[x.c] : x.mins !== undefined ? `${row[x.c]}:${String(row[x.mins] || 0).trim().padStart(2, '0')}` : x.noon !== undefined && row[x.noon] ? `${row[x.noon]} ${shown(row[x.c])}` : row[x.c];
      const kind = glance(v);
      const isCopy = kind > 0 && isGhost(grid, r, x.c);
      if (!kind || (isCopy && (kind !== 1 ? grid.rows[r - 1]?.[x.c] === v || row[x.c - 1] === v : !block.axis && originOf(grid, r, x.c) !== x.c))) {
        continue;
      }
      const own = x.role === 'time' ? '' : x.role;
      const role = said && (!own || LINED.has(said.role)) ? said.role : own || (line ? 'word' : '');
      if (role === 'skip' || role === 'sum') {
        continue;
      }
      const held = kept.get(x);
      held.v = v;
      held.nth = x.nth || said?.nth || 0;
      held.group = x.group || said?.group || '';
      held.loose = block.cross || role === 'range';
      const inside = kind !== 2 && !x.who && !at.who?.name && !at.who?.id && (block.axis || role === 'range') ? peopleIn(v) : null;
      if (inside) { // 이름이 칸 안에 있는 달력
        t.isInside = true;
        inside.forEach(({ name, text }) => {
          const who = crowd.of(name);
          t.names.add(who);
          put(add(slipOf({ who, day: x.on ?? at.day }, r, hidden)), role, { ...held, v: text });
        });
        continue;
      }
      let slip = run.get(x.key);
      if (!slip) {
        const who = x.who ? crowd.of(x.who, x.tag?.id, x.tag?.dept) : at.who;
        slip = add(slipOf({ who, day: x.on ?? at.day }, r, hidden));
        slip.back = x.key === 'back';
        slip.shift = shift ? String(row[shift.c] ?? '') : '';
        run.set(x.key, slip);
        x.who && t.names.add(who);
      }
      put(slip, role, held);
      r === slip.r || (slip.rows ??= new Set()).add(r);
      slip.day ??= dayFromClock(slip, t);
    }
    beside(row, r, { day: at.day, hidden }, run);
  };
}
// 날짜 칸이 없고 '2026-12-03 09:05' 처럼 시각에 날짜가 붙은 표
function dayFromClock(slip, t) {
  const x = slip.sides.find(y => y.at.on) ?? slip.spans.map(y => ({ side: y.a ? 'in' : 'out', at: y.a ?? y.b })).find(y => y.at.on);
  if (!x) {
    return null;
  }
  slip.byOut = x.side === 'out';
  const day = t.keep(dayOf(x.at.on), slip.who);
  day.used = true;
  return day;
}
function sameDay(a, b) {
  return a === b || Boolean(a && b && a.n === b.n && a.d === b.d && a.m === b.m && a.w === b.w);
}
