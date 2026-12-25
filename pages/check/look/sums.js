// 합계가 안 맞는 까닭: 글자로 적힌 숫자, 합계 자리에 안 들어간 줄, 소계를 두 번 더한 것, 숨은 소수점과 숨긴 줄
import { NUMBER, TEXT, gather, within } from '../book.js';
import { ROWS, cell, span } from '../formula.js';
import { close, toNumber } from '../value.js';

// 함수마다 숫자를 더하는 자리가 몇 번째인지
const ADDS = {
  SUM: args => args,
  AVERAGE: args => args,
  SUMPRODUCT: args => args,
  SUBTOTAL: args => args.slice(1),
  AGGREGATE: args => args.slice(2),
  SUMIF: args => [args[2] ?? args[0]],
  AVERAGEIF: args => [args[2] ?? args[0]],
  SUMIFS: args => args.slice(0, 1),
  AVERAGEIFS: args => args.slice(0, 1),
};
// 줄이 늘면 함께 늘려야 하는 자리가 몇 번째인지
const GROWS = {
  'SUM': [0, 1, 2, 3, 4, 5],
  'AVERAGE': [0, 1, 2],
  'SUBTOTAL': [1, 2, 3],
  'SUMPRODUCT': [0, 1, 2, 3],
  'SUMIF': [0, 2],
  'SUMIFS': [0, 1, 3, 5, 7],
  'AVERAGEIF': [0, 2],
  'AVERAGEIFS': [0, 1, 3, 5],
  'COUNT': [0],
  'COUNTA': [0],
  'COUNTIF': [0],
  'COUNTIFS': [0, 2, 4, 6],
  'MAX': [0],
  'MIN': [0],
  'LARGE': [0],
  'SMALL': [0],
  'RANK': [1],
  'RANK.EQ': [1],
  'VLOOKUP': [1],
  'LOOKUP': [1, 2],
  'XLOOKUP': [1, 2],
  'MATCH': [1],
  'XMATCH': [1],
  'INDEX': [0],
};
const listed = (table, name) => Object.keys(table).includes(name);

// '3,000원', '△1,200' 처럼 글자로 들어간 숫자: { n, unit, sign }. 0 으로 시작하는 번호는 숫자가 아니라 이름이다
const UNIT = /^([-+△▲−]?)\s*[₩￦\\]?\s*([\d,]+(?:\.\d+)?)\s*(원|만원|천원|개|명|건|회|장|권|병|박스|봉|포|세트|벌|켤레|대|시간|분|일|ea|box|kg|g|t|m|cm|mm|l|ml|%)?$/i;
export function readText(text) {
  const found = UNIT.exec(text.normalize('NFKC').replace(/^\s*['’]/, '').trim());
  const n = found && !/^0\d/.test(found[2]) && found[2].replace(/\D/g, '').length < 12 ? toNumber(found[2]) : undefined;
  return n === undefined ? undefined : { n: /[-△▲−]/.test(found[1]) ? -n : n, unit: found[3] ?? '', sign: /[△▲−]/.test(found[1]) };
}

export async function sums(tools, rest) {
  const texts = tools.book.sheets.map((s) => {
    const read = new Map();
    const cols = gather(s, (i) => {
      const n = s.kind[i] === TEXT ? readText(s.value[i]) : undefined;
      n && read.set(i, n);
      return Boolean(n);
    });
    return { read, cols };
  });
  const { skipped, totals, areas } = await collect(tools, texts, rest);
  tools.areas = areas; // 이름을 찾는 열이 어디인지 texts.js 도 쓴다
  return [
    ...inText(tools, skipped),
    ...mixed(tools, texts, skipped),
    ...tooShort(tools, areas),
    ...twice(tools, totals),
    ...unseen(tools, totals),
  ];
}

// 식을 한 번 훑는다. skipped: 글자로 적힌 숫자와 그것을 빼놓은 합계들, totals: =SUM(자리) 하나뿐인 칸, areas: 줄이 늘면 함께 늘려야 하는 자리들
async function collect({ trace, only, formulas, isHead, book }, texts, rest) {
  const [skipped, totals, areas] = [new Map(), [], new Map()];
  const skip = (area, user) => {
    const s = book.sheets[area.sheet];
    const { read, cols } = texts[area.sheet];
    cols.size && within(s, area, (k) => {
      if (s.row[k] === area.r1 && isHead(area.sheet, area.r1)) {
        return; // 머리글에 적힌 2027 같은 것
      }
      const key = `${area.sheet}|${k}`;
      skipped.has(key) || skipped.set(key, { sheet: area.sheet, i: k, ...read.get(k), users: [] });
      const { users } = skipped.get(key);
      users.length < 20 && users.push(user);
    }, cols);
  };
  const grow = (area, user, row) => {
    if (!area || area.r2 >= ROWS || area.r2 - area.r1 < 2 || area.part.kind === 'table') {
      return;
    }
    const key = [area.sheet, area.c1, area.c2, area.r1, area.r2].join('|');
    areas.has(key) || areas.set(key, { area, cells: new Set(), first: user, names: new Set(), rows: new Set(), running: false });
    const x = areas.get(key);
    x.cells.add(user.sheet * 2 ** 32 + user.i);
    x.last = user;
    x.names.add(user.name);
    x.running ||= area.part.kind === 'ref' && area.part.R1 !== area.part.R2; // B$2:B5 처럼 한 줄씩 늘어나는 누계
    user.sheet === area.sheet && x.rows.add(row);
  };
  await formulas(rest, (sheet, i, one, s) => {
    const all = trace.callsOf(one);
    const parts = one.parts.filter(x => x.kind !== 'space');
    for (const { name, args } of all) {
      const user = { sheet, i, name };
      const adds = listed(ADDS, name) ? ADDS[name](args).filter(Boolean).map(arg => only(sheet, i, arg)).filter(Boolean) : [];
      adds.forEach(area => skip(area, user));
      if ((name === 'SUM' || name === 'SUBTOTAL') && adds.length && all.length === 1 && parts[0].name === name && parts[parts.length - 1].text === ')') {
        totals.push({ ...user, adds });
      }
      const fixed = name === 'INDEX' && args.slice(1).every(arg => arg.every(x => x.kind !== 'call')); // 몇 번째인지 못박은 INDEX 는 줄이 늘어도 그대로다
      listed(GROWS, name) && !fixed && GROWS[name].forEach(n => args[n] && grow(only(sheet, i, args[n]), user, s.row[i]));
    }
  });
  // 누계를 줄마다 $ 로 못박아 적은 것(C5 의 =SUM($B$2:$B$5), C6 의 =SUM($B$2:$B$6)). 제 줄에서 끝나고, 바로 위나 아래 줄의 식도 제 줄에서 끝난다
  const all = Array.from(areas.values());
  const upTo = ({ area }, n) => [area.sheet, area.c1, area.c2, area.r1, area.r2 + n].join('|');
  const own = new Set(all.filter(x => x.rows.has(x.area.r2)).map(x => upTo(x, 0)));
  all.forEach((x) => {
    x.running ||= own.has(upTo(x, 0)) && [1, -1].some(n => own.has(upTo(x, n)));
  });
  return { skipped, totals, areas: all };
}

// ---- 글자로 적힌 숫자가 합계에서 빠진 것
function inText({ book, spot }, skipped) {
  if (!skipped.size) {
    return [];
  }
  const off = new Map(); // 합계 칸 → 빠진 금액
  const places = Array.from(skipped.values(), ({ sheet, i, n, unit, sign, users }) => {
    users.filter(x => x.name === 'SUM').forEach((x) => {
      const key = `${x.sheet}|${x.i}`;
      const old = off.get(key) ?? { ...x, less: 0, many: 0 };
      off.set(key, { ...old, less: old.less + n, many: old.many + 1 });
    });
    const s = book.sheets[sheet];
    return spot(sheet, i, { n, unit, sign, by: spot(users[0].sheet, users[0].i), made: s.formula[i] >= 0, space: s.value[i] !== s.value[i].trim(), web: s.value[i].includes('\u00A0') });
  });
  const totals = Array.from(off.values()).sort((a, b) => Math.abs(b.less) - Math.abs(a.less)).slice(0, 5).map(({ sheet, i, less, many }) => {
    const v = book.sheets[sheet].value[i];
    return spot(sheet, i, { less, many, right: typeof v === 'number' ? v + less : undefined });
  });
  return [{ id: 'text', rank: 3, count: places.length, places, totals }];
}

// ---- 더하는 식은 없지만 숫자 열에 섞여 있는 글자 숫자
function mixed({ book, spot, isDate, alike }, texts, skipped) {
  const places = [];
  texts.forEach(({ read, cols }, sheet) => {
    const s = book.sheets[sheet];
    cols.forEach((list, col) => {
      const some = list.filter(i => !skipped.has(`${sheet}|${i}`) && s.formula[i] < 0 && !read.get(i).unit);
      const numbers = some.length ? s.cols.get(col).filter(i => s.kind[i] === NUMBER && !isDate(s, i)) : [];
      if (numbers.length >= 5 && some.length <= numbers.length / 2) {
        some.filter(i => numbers.some(k => Math.abs(s.row[k] - s.row[i]) < 3 && alike(sheet, s.row[k], s.row[i]) >= 0.5)).forEach(i => places.push(spot(sheet, i, read.get(i))));
      }
    });
  });
  return places.length ? [{ id: 'mixed', rank: 2, count: places.length, places }] : [];
}

// ---- 자리가 끝난 뒤로(또는 앞으로) 같은 모양의 줄이 더 있는 것
function tooShort({ book, spot, isDate, at, alike, isTotal, isHead, uses, rewrite }, areas) {
  const near = new Map(); // 같은 열에서 시작하는 자리들
  areas.forEach(({ area }) => {
    const key = `${area.sheet}|${area.c1}`;
    near.has(key) ? near.get(key).push(area) : near.set(key, [area]);
  });
  // '3,000원' 처럼 글자로 적힌 숫자도 숫자 줄로 본다. 그래야 머리글('금액')까지 이어지는 줄로 세지 않는다
  const nature = (s, i) => s.formula[i] >= 0 ? `f${s.formula[i]}` : isDate(s, i) ? 'd' : s.kind[i] === TEXT && readText(s.value[i]) ? NUMBER : s.kind[i];

  // 끝 줄 다음부터 같은 모양의 줄이 몇 줄 이어지는지
  const beyond = (area, step) => {
    const s = book.sheets[area.sheet];
    const edge = step > 0 ? area.r2 : area.r1;
    const col = Array.from({ length: Math.min(area.c2 - area.c1 + 1, 12) }, (_, n) => area.c1 + n).find(c => at(area.sheet, edge, c) >= 0 && s.value[at(area.sheet, edge, c)] !== '');
    if (!col) {
      return undefined; // 끝 줄이 비어 있으면 아직 자리가 남은 것이다
    }
    const kind = nature(s, at(area.sheet, edge, col));
    let [n, sum] = [0, 0];
    for (let row = edge + step; row > 0 && n < 100000; row += step) {
      const k = at(area.sheet, row, col);
      const same = k >= 0 && nature(s, k) === kind && (n > 2 || (alike(area.sheet, edge, row) >= 0.7 && !isTotal(area.sheet, row) && !isHead(area.sheet, row)));
      if (!same) {
        break;
      }
      n += 1;
      sum += s.kind[k] === NUMBER && kind !== 'd' ? s.value[k] : 0;
    }
    return n ? { n, sum, col } : undefined;
  };

  // 모자란 줄까지 늘린 식. 같은 줄들을 보는 자리는 함께 늘린다
  const longer = ({ sheet, i }, area, step, n) => {
    const swaps = uses(sheet, i, book.formulas[book.sheets[sheet].formula[i]].parts)
      .filter(({ part, ...x }) => part.kind === 'ref' && !part.all && x.sheet === area.sheet && x.r1 === area.r1 && x.r2 === area.r2)
      .map(({ part }) => [part, { ...part, ...step > 0 ? { r2: part.r2 + n } : { r1: part.r1 - n } }]);
    return swaps.length ? rewrite(sheet, i, swaps) : undefined;
  };

  const found = new Map(); // B2:B15 와 E2:E15 처럼 같은 줄들을 보는 자리는 하나로 묶는다
  areas.filter(x => !x.running).forEach(({ area, first, last, names, rows, cells }) => {
    const adds = Array.from(names).some(name => listed(ADDS, name));
    [1, -1].forEach((step) => {
      const next = step > 0 ? area.r2 + 1 : area.r1 - 1;
      // 창을 옮겨 가며 보는 식(이레씩 묶은 합계 같은 것)은 일부러 그렇게 한 것이다. 위쪽은 더하는 식만 본다
      const slides = near.get(`${area.sheet}|${area.c1}`).some(o => o !== area && (step > 0 ? o.r1 > area.r1 : o.r2 < area.r2) && o.r1 <= next && o.r2 >= next);
      const over = step > 0 && rows.has(area.r1 - 1); // 묶음 바로 위에 소계를 둔 표. 아래로 이어지는 것은 다음 묶음이다
      const x = next < 1 || slides || over || rows.has(next) || (step < 0 && !adds) ? undefined : beyond(area, step);
      if (!x) {
        return;
      }
      const key = [area.sheet, area.r1, area.r2, step].join('|');
      const old = found.get(key);
      const all = old?.cells ?? new Set();
      cells.forEach(k => all.add(k));
      if (old && (adds ? old.adds && old.more.sum >= x.sum : true)) {
        return; // 대표로 보일 것은 더하는 식, 그 가운데서도 빠진 금액이 큰 것이다
      }
      found.set(key, { area, first, last, adds, cells: all, more: { there: area.sheet, area: span(area), from: cell(step > 0 ? next : next - x.n + 1, x.col), to: cell(step > 0 ? next + x.n - 1 : next, x.col), more: x.n, sum: adds ? x.sum : 0, up: step < 0, adds, better: longer(first, area, step, x.n) } });
    });
  });
  const places = Array.from(found.values(), ({ first, last, cells, more }) => spot(first.sheet, first.i, {
    users: cells.size,
    cells: [first.sheet * 2 ** 32 + first.i, ...Array.from(cells).filter(k => k !== first.sheet * 2 ** 32 + first.i)].slice(0, 200).map(k => spot(Math.floor(k / 2 ** 32), k % 2 ** 32)),
    holds: p => cells.has(p.sheet * 2 ** 32 + at(p.sheet, p.row, p.col)),
    last: spot(last.sheet, last.i),
    ...more,
  }));
  return places.length ? [{ id: 'short', rank: 3, count: places.length, places: places.sort((x, y) => y.users - x.users) }] : [];
}

// ---- 소계까지 더해서 두 번 들어간 것
function twice({ book, spot }, totals) {
  const inner = new Map(totals.map(x => [`${x.sheet}|${x.i}`, x]));
  const cols = book.sheets.map((s, sheet) => gather(s, i => inner.has(`${sheet}|${i}`)));
  const holds = (a, b) => a.sheet === b.sheet && b.r1 >= a.r1 && b.r2 <= a.r2 && b.c1 >= a.c1 && b.c2 <= a.c2 && (b.r2 > b.r1 || b.c2 > b.c1);
  const places = [];
  totals.forEach(({ sheet, i, adds, name }) => {
    const subs = [];
    adds.forEach((area) => {
      const s = book.sheets[area.sheet];
      cols[area.sheet].size && within(s, area, (k) => {
        const sub = inner.get(`${area.sheet}|${k}`);
        const itself = area.sheet === sheet && k === i;
        const skips = name === 'SUBTOTAL' && sub.name === 'SUBTOTAL'; // SUBTOTAL 은 다른 SUBTOTAL 을 건너뛴다
        !itself && !skips && sub.adds.some(x => holds(area, x)) && subs.push([area.sheet, k]);
      }, cols[area.sheet]);
    });
    if (subs.length) {
      const again = subs.reduce((sum, [a, k]) => sum + (book.sheets[a].kind[k] === NUMBER ? book.sheets[a].value[k] : 0), 0);
      const v = book.sheets[sheet].value[i];
      const right = typeof v === 'number' ? v - again : undefined;
      const all = subs.map(x => spot(...x));
      // 낱낱의 줄이 모두 소계에 들어 있으면 소계만 더하면 된다
      const better = right !== undefined && close(right, again) && all.length < 13 && all.every(x => x.sheet === sheet) ? `=SUM(${all.map(x => x.at).join(',')})` : undefined;
      places.push(spot(sheet, i, { again, right, subs: all.slice(0, 6), many: all.length, better }));
    }
  });
  return places.length ? [{ id: 'twice', rank: 3, count: places.length, places }] : [];
}

// ---- 보이는 숫자를 더한 것과 합계가 다른 것(숨은 소수점), 숨긴 줄까지 더한 것
const cut = (n, places) => Math.sign(n) * Number(`${Math.round(Number(`${Math.abs(n)}e${places}`))}e${-places}`);
function unseen({ book, spot, isDate, rewrite }, totals) {
  const placesOf = (s, i) => book.styles.list[s.style[i]]?.places;
  const veiled = book.sheets.map(s => s.hiddenRows.size ? gather(s, i => s.kind[i] === NUMBER && s.value[i] !== 0 && s.hiddenRows.has(s.row[i]) && !isDate(s, i)) : new Map());
  const [decimals, hidden, seen] = [[], [], new Set()];
  totals.forEach(({ sheet, i, name, adds }) => {
    const s = book.sheets[sheet];
    const key = name + adds.map(a => [a.sheet, a.r1, a.c1, a.r2, a.c2].join()).join(';');
    const big = adds.reduce((sum, a) => sum + a.r2 - a.r1, 0) > 20000;
    if (s.kind[i] !== NUMBER || isDate(s, i) || seen.has(key) || big || seen.size > 5000) {
      return;
    }
    seen.add(key);
    let [shown, real, some, behind, from] = [0, 0, 0, 0, undefined];
    const lines = new Set();
    adds.forEach((area) => {
      const there = book.sheets[area.sheet];
      within(there, area, (k) => {
        if (there.kind[k] === NUMBER) {
          const [v, places] = [there.value[k], placesOf(there, k)];
          const now = places === undefined || Math.abs(v) > 1e14 || String(v).includes('e') ? v : cut(v, places);
          real += v;
          shown += now;
          const cutOff = Math.abs(now - v) > 1e-6;
          some += cutOff ? 1 : 0;
          from ??= cutOff && there.formula[k] >= 0 ? { ...spot(area.sheet, k), better: rewrite(area.sheet, k, [], 'ROUND(', `,${places})`) } : undefined;
        }
      });
      veiled[area.sheet].size && within(there, area, (k) => {
        behind += there.value[k];
        lines.add(there.row[k]);
      }, veiled[area.sheet]);
    });
    const places = placesOf(s, i);
    const total = places === undefined || String(s.value[i]).includes('e') ? s.value[i] : cut(s.value[i], places);
    const matches = Math.abs(real - s.value[i]) <= 1e-6 * Math.max(1, Math.abs(real));
    if (some > 1 && matches && Math.abs(shown - total) > 10 ** -(places ?? 6) / 2) {
      decimals.push(spot(sheet, i, { seen: cut(shown, Math.max(places ?? 6, 0)), total, some, from }));
    }
    if (lines.size && name === 'SUM') {
      const { open, close: shut } = book.formulas[s.formula[i]].calls[0];
      const call = book.formulas[s.formula[i]].parts.find(x => x.kind === 'call');
      const better = shut ? rewrite(sheet, i, [[call, 'SUBTOTAL'], [open, ['(', '109,']]]) : undefined;
      hidden.push(spot(sheet, i, { better, behind, rows: Array.from(lines).slice(0, 8), many: lines.size, left: s.value[i] - behind, filtered: adds.some(a => book.sheets[a.sheet].filtered) }));
    }
  });
  return [
    ...decimals.length ? [{ id: 'decimals', rank: 2, count: decimals.length, places: decimals }] : [],
    ...hidden.length ? [{ id: 'hidden', rank: 1, count: hidden.length, places: hidden }] : [],
  ];
}
