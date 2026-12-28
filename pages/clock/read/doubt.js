// 파일만으로는 갈리는 것들. 저마다 { value, ask } 를 준다. 답이 있으면 답대로, 없으면 짐작대로 하고 묻는다
import { roleOut } from './book.js';
import { shown } from './cell.js';
import { tidy } from './hush.js';
import { clock } from './pair.js';
import { isNil } from './slip.js';

const DAY = 1440;
const slipsOf = tables => tables.flatMap(x => x.t.slips);
// 고른 갈래의 첫 출근과 첫 퇴근
function endsOf({ sides }, group) {
  let [a, b] = [undefined, undefined];
  for (const x of sides) {
    if (x.group === group) {
      x.side === 'in' ? a ??= x.at : b ??= x.at;
    }
  }
  return [a, b];
}
const WORDS = { '': '출근·퇴근', 'real': '실제', 'set': '인정', 'plan': '예정' };

// 출근과 퇴근 칸이 여러 쌍(편성, 단말, 인정). 찍힌 것, 갈래 없는 것, 인정한 것 차례로 고른다. 표마다 group 을 적는다
export function whichPair(tables, answer) {
  const counts = new Map();
  let isOpen = false;
  const guessOf = groups => ['real', '', 'set'].find(x => groups.has(x)) ?? 'plan';
  for (const one of tables) {
    const groups = new Set();
    const put = ({ group }) => {
      if (group !== 'fixed') {
        groups.add(group);
        counts.set(group, (counts.get(group) ?? 0) + 1);
      }
    };
    one.t.slips.forEach((x) => {
      x.sides.forEach(put);
      x.spans.forEach(put);
    });
    one.group = groups.has(answer) ? answer : guessOf(groups);
    isOpen ||= [...groups].filter(x => x !== 'plan').length > 1;
  }
  const label = group => [...new Set(tables.flatMap(x => x.block.cols.filter(y => y.group === group && ['in', 'out', 'range'].includes(y.role)).map(y => y.label)))].slice(0, 2).join(' · ') || WORDS[group];
  return isOpen ? { key: 'pair', options: [...counts].map(([key, count]) => ({ value: key, label: label(key), count })), guess: guessOf(counts) } : null;
}
// 고친 시각 칸
export function whichFixed(tables, answer) {
  const list = tables.some(x => x.block.cols.some(y => y.group === 'fixed') || x.block.cols.some(y => y.role === 'line')) ? slipsOf(tables).filter(x => [...x.sides, ...x.spans].some(y => y.group === 'fixed')) : [];
  return { value: answer !== false, ask: list.length ? { key: 'fixed', count: list.length, guess: true } : null };
}
// 숨기거나 거른 줄. 거른 줄이 많으면 한 파일의 나머지이고, 한두 줄이면 일부러 숨긴 것으로 본다
export function whichHidden(tables, answer) {
  if (!tables.some(x => x.grid.hidden.size)) {
    return { value: false, ask: null };
  }
  const list = tables.flatMap(x => [...x.t.slips.filter(y => y.sides.length || y.spans.length || y.bare.length || y.hours !== null), ...x.t.punches]);
  const rows = new Set(list.filter(x => x.hidden).map(x => `${x.f}/${x.s}/${x.r}`));
  const all = new Set(list.map(x => `${x.f}/${x.s}/${x.r}`)).size;
  const guess = rows.size > 9 || rows.size > all * 0.4;
  return { value: typeof answer === 'boolean' ? answer : guess, ask: rows.size ? { key: 'hidden', count: rows.size, names: [...new Set(list.filter(x => x.hidden).map(x => x.who?.person?.name || x.who?.name).filter(Boolean))].slice(0, 20), guess } : null };
}
// 0:00 이 되풀이될 때. 기록이 없는 날에 0 이 들어가는 파일이 있다. 두 칸이 모두 0:00 이거나 아침에 나온 사람의 퇴근이 0:00 이면 기록이 없다는 뜻으로 보고,
// 저녁에 나온 사람의 퇴근이 0:00 이면 밤 12시로 본다. 다른 퇴근도 밤 12시 앞뒤이면 묻지 않는다
export function whichZero(tables, answer) {
  const n = { odd: 0, fine: 0, lone: 0, start: 0, ins: 0, outs: 0 }; // lone 퇴근만 0:00, start 0:00 부터 세 시간에서 열한 시간, ins 와 outs 는 밤 12시 앞뒤의 다른 시각
  const isNear = x => Boolean(x && x.t) && (x.t % DAY >= 1380 || x.t % DAY <= 60);
  const isZero = x => Boolean(x) && x.t === 0 && !x.next;
  const nights = new Set(); // 밤 12시까지 일한 날. 이튿날 0:00 부터 이어 적은 것은 밤 12시에 줄을 바꾼 것이다
  const keyOf = (x, n) => `${x.who?.person?.order}|${x.day?.n + n}`;
  tables.forEach(({ t, group }) => t.slips.forEach((x) => {
    const [a, b] = endsOf(x, group);
    a && b && (b.t === DAY || b.t === DAY - 1 || (b.t === 0 && a.t >= 720)) && nights.add(keyOf(x, 1));
  }));
  for (const { t, group } of tables) {
    for (const slip of t.slips) {
      const [a, b] = endsOf(slip, group).map(x => (x?.on ? undefined : x));
      if (isNil(slip, a?.t, b?.t)) {
        continue;
      }
      if (isZero(a) && b && nights.has(keyOf(slip, 0))) {
        n.fine += 1;
      }
      else if (isZero(a) || isZero(b)) {
        n[isZero(a) ? b && b.t >= 180 && b.t <= 660 ? 'start' : 'odd' : !a ? 'lone' : a.t >= 720 ? 'fine' : 'odd'] += 1;
      }
      n.ins += Number(isNear(a));
      n.outs += Number(isNear(b));
    }
  }
  const near = n.outs;
  const [odd, fine] = [n.odd + (n.outs || n.fine ? 0 : n.lone) + (n.ins ? 0 : n.start), n.fine + (n.outs || n.fine ? n.lone : 0) + (n.ins ? n.start : 0)];
  const guess = odd ? 'none' : 'midnight';
  const isOpen = odd > 2 || (odd > 0 && fine > 0) || (fine > 2 && !near);
  return { value: isOpen && ['none', 'midnight'].includes(answer) ? answer : guess, ask: isOpen ? { key: 'zero', count: odd + fine, guess } : null };
}
// '9-6' 처럼 오전과 오후가 없는 것
export function whichNoon(tables, answer) {
  const back = []; // 끝이 시작보다 이른 것
  let [isPlain, all] = [true, 0];
  const isSure = x => Boolean(x) && (x.half || Boolean(x.on) || x.t >= 780 || x.next);
  const put = (a, b) => {
    isPlain &&= !isSure(a) && !isSure(b);
    all += Number(Boolean(a && b));
    a && b && b.t <= a.t && back.push([a.t, b.t, a.h12 && b.h12]);
  };
  for (const { t, group } of tables) {
    for (const slip of t.slips) {
      put(...endsOf(slip, group));
      slip.spans.forEach(x => x.group === group && put(x.a, x.b));
    }
  }
  const isWhole = isPlain && all > 2 && back.length > all * 0.25;
  const turned = back.filter(([a, b, h12]) => isWhole || (h12 && b + DAY - a > 960)); // 다른 줄은 24시로 적었는데 '9시~6시' 가 섞인 것
  const open = turned.length > 0;
  const hour = n => (n % 60 ? clock(n) : String(n / 60));
  return { value: !open || answer === 'as' ? 'as' : isWhole ? 'work' : 'some', ask: open ? { key: 'noon', samples: [...new Set(turned.map(([a, b]) => `${hour(a)}-${hour(b)}`))].slice(0, 6), guess: 'work' } : null };
}
// 쉰 시간 칸의 단위. 셈해 둔 근무시간과 맞으면 묻지 않는다
export function whichUnit(tables) {
  const found = new Map(); // 이름표가 같은 칸은 여러 표에 나뉘어 있어도 하나로 견준다
  for (const { t, block, group } of tables) {
    const col = block.cells.find(x => x.role === 'break' && t.units[x.c] && !t.units[x.c].sure);
    if (!col) {
      continue;
    }
    found.has(col.label) || found.set(col.label, { fits: 0, all: 0, samples: t.units[col.c].samples });
    const count = found.get(col.label);
    for (const x of t.slips) {
      const [a, b] = endsOf(x, group).map(y => y?.t);
      if (x.brk && x.told !== null && a !== undefined && b !== undefined) {
        const whole = b < a ? b - a + DAY : b - a;
        count.all += 1;
        count.fits += Number(Math.abs(whole - x.brk - x.told) < 3);
      }
    }
  }
  const open = [...found.values()].find(({ fits, all }) => !(all > 2 && fits > all * 0.6));
  return open ? { key: 'unit', samples: open.samples, guess: 'hour' } : null;
}
export function whichDot(tables) {
  const one = tables.find(x => x.t.scale.doubt && x.t.scale.samples.length);
  const ends = new Set(tables.flatMap(x => (x.t.scale.dots ? x.t.scale.ends : [])));
  return one && ends.size < 6 ? { key: 'dot', samples: one.t.scale.samples, guess: one.t.scale.guess } : null;
}
// 머리글이 없거나 모르는 말이라 든 것을 보고 짐작한 칸
export function whichColumns(tables) {
  const one = ['unsure', 'was'].map(k => tables.find(x => x.block.cols.some(y => y[k]))).find(Boolean); // 답한 표보다 답하지 않은 표를 먼저
  if (!one) {
    return null;
  }
  const samples = (c) => {
    const list = [];
    for (let r = one.block.start; r <= one.block.end && list.length < 4; r += 1) {
      const v = one.grid.rows[r]?.[c];
      v !== '' && v !== null && v !== undefined && list.push(tidy(shown(v)).slice(0, 20));
    }
    return list;
  };
  const cols = one.block.cols.filter(x => (x.role || x.was || x.guess) && !['private', 'pay'].includes(x.role));
  return { key: 'columns', table: one.id, list: cols.map(x => ({ col: x.c, label: x.label, samples: samples(x.c), guess: x.was ?? roleOut(x) })).filter(x => x.samples.length) };
}
