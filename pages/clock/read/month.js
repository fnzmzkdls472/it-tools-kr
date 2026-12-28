// 해나 달이 적히지 않은 날짜를 정한다. 제목, 기간, 시트와 파일 이름에서 찾고 요일로 맞추어 본다
import { parts } from '../../phone/core/day.js';
import { daysIn, hintIn, numberOf, textOf, weekOf } from './date.js';
import { glance } from './glance.js';

// 달은 '해 × 12 + 달 - 1' 로 셈한다
export const indexOf = (y, m) => y * 12 + m - 1;
const nameOf = i => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
const dayAt = (i, d) => numberOf(Math.floor(i / 12), (i % 12) + 1, d);

// 날마다 첫 달에서 몇 달 뒤인지
function spread(seq) {
  if (seq.every(x => x.m)) {
    const months = [...new Set(seq.map(x => x.m))].sort((a, b) => a - b);
    let [first, widest] = [months[0], months[0] + 12 - months[months.length - 1]];
    months.forEach((m, i) => { // 12월과 1월이 함께 있으면 12월이 먼저다
      const gap = i ? m - months[i - 1] : 0;
      gap > widest && ([first, widest] = [m, gap]);
    });
    return { first, off: seq.map(x => (x.m - first + 12) % 12) };
  }
  const list = seq.map((x, i) => ({ x, i }));
  const steps = list.slice(1).map(({ x }, i) => (x.by === seq[i].by ? x.d - seq[i].d : 0));
  steps.filter(n => n < 0).length > steps.filter(n => n > 0).length && list.reverse();
  const turns = list.filter(({ x }, i) => i && x.by !== list[i - 1].x.by).length;
  const apart = turns === new Set(seq.map(x => x.by)).size - 1; // 사람마다 모여 있으면 사람이 바뀔 때 첫 달로 돌아간다
  if (isMixed(list.map(y => y.x), apart)) {
    return { first: 0, off: seq.map(() => 0) };
  }
  const off = [];
  let k = 0;
  list.forEach(({ x, i }, at) => {
    const before = list[at - 1]?.x;
    k = before && apart && before.by !== x.by ? 0 : before && x.d < before.d - 1 ? k + 1 : k;
    off[i] = k;
  });
  return { first: 0, off };
}

// 차례가 뒤섞인 한 달인가. 달이 바뀐 것이면 월말에서 월초로 크게 줄어든다. 사람마다 같은 날이 두 번 있으면 한 달이 아니다
function isMixed(list, apart) {
  const small = list.filter((x, i) => i && !(apart && x.by !== list[i - 1].by) && x.d < list[i - 1].d - 1 && list[i - 1].d - x.d < 15).length;
  if (!small || new Set(list.map(x => `${x.by?.order ?? x.by?.name}|${x.d}`)).size < list.length) {
    return false;
  }
  const lead = new Set(list.map(x => (x.w ? ('일월화수목금토'.indexOf(x.w) - (x.d % 7) + 7) % 7 : -1))); // 한 달 안에서는 요일이 모두 한 줄로 맞는다
  return lead.has(-1) ? lead.size === 1 && small > 1 : lead.size === 1 && list.length > 2;
}

// 요일과 날수가 맞는지. { hit, miss, wrong }
function fitOf(seq, off, start) {
  const fit = { hit: 0, miss: 0, wrong: 0 };
  seq.forEach((x, i) => {
    const at = start + off[i];
    if (x.d > daysIn(Math.floor(at / 12), (at % 12) + 1)) {
      fit.wrong += Number(Boolean(x.used)); // 기록이 없는 31일 칸은 열한 달 어디에나 있다
    }
    else if (x.w) {
      fit[weekOf(dayAt(at, x.d)) === x.w ? 'hit' : 'miss'] += 1;
    }
  });
  return fit;
}
// 달만 알 때 around 에 가장 가까운 해의 그 달
function closest(m, around) {
  const at = Math.floor(around / 12) * 12 + m - 1;
  return [at - 12, at, at + 12].reduce((a, b) => (Math.abs(b - around) < Math.abs(a - around) ? b : a));
}
const isGood = fit => !fit.wrong && fit.miss * 5 <= fit.hit;

// 표 아래에 서명하며 적은 날: '2026년 11월 16일', '작성일 2027.01.04'
export function signedOn(rows) {
  const cells = rows.slice(0, 20).filter(row => row.filter(v => glance(v)).length < 3).flat().filter(v => typeof v === 'string' && v.length < 40 && /20\d\d/.test(v));
  const found = cells.map(hintIn).find(x => x.y && x.m && x.d && !x.from);
  return found ? [{ ...found, isPrint: true, isFoot: true }] : [];
}
// 제목의 기간이 한 달을 넘지 않으면 날마다 달이 하나로 정해진다: '11.21 ~ 12.20' 의 5일은 12월 5일이다. 쪽마다 표가 끊겨 있어도 맞다
function inPeriod(seq, { from, until }) {
  const isNext = from?.d > 1 && until?.d > 0 && (until.m - from.m + 12) % 12 === 1 && until.d < from.d;
  return isNext && seq.every(x => !x.m && (!x.used || x.d <= until.d || x.d >= from.d)) ? seq.map(x => Number(x.d < from.d)) : null;
}
// 표 하나의 첫 달. hints 는 가까운 글부터 [{ y, m, d, from }], near 는 이 파일의 다른 표에서 안 달, now 는 이번 달
function startOf(seq, given, near, now, today) {
  const period = given.find(x => inPeriod(seq, x));
  const { first, off } = period ? { first: 0, off: inPeriod(seq, period) } : spread(seq);
  const hints = period ? [period, ...given.filter(x => x !== period)] : given;
  const last = Math.max(...off);
  const fit = start => fitOf(seq, off, start);
  const isIn = i => i >= now - 60 && i <= now + 14;
  const years = hints.filter(x => x.y);
  const top = Math.max(...seq.filter((x, i) => off[i] === last && x.used).map(x => x.d), 0); // 마지막 달의 끝날
  const tries = []; // [첫 달, 몇째 글에서 알았는지, 짐작인가]
  for (const [i, x] of hints.entries()) {
    const from = x.from ?? null;
    const given = x.y ? x.y : 0;
    const known = given ? null : years.find(y => y.m) ?? years[0];
    const place = (m) => { // 이 글의 달 m 이 어느 해인지
      if (given) {
        return indexOf(given, m);
      }
      if (known) {
        return known.m ? closest(m, indexOf(known.y, known.m)) : indexOf(known.y, m);
      }
      return near === null ? null : closest(m, near);
    };
    if (!first && x.m) {
      const at = place(x.m);
      const isTurned = x !== period && !x.y && years.length > 0 && !years.some(y => y.m) && near !== null && near - at > 9; // '2026년 근태' 의 시트 12월 뒤에 온 1월
      const isPrinted = !from && x.d > (x.isPrint ? 0 : 1); // 하루만 적힌 글은 내려받은 날일 수 있다. 그날보다 뒤의 날이 있으면 앞 달의 것이다. 제목 칸의 1일은 그 달을 적은 엑셀 날짜다
      const two = isPrinted ? [-last - Number(top > x.d), -last - Number(top <= x.d)] : from || !last ? [0] : seq[0].d > 14 ? [-1, 0] : [0, -1]; // '12월' 급여의 11월 26일부터 12월 25일까지
      const isAlone = x.isFoot && !hints.some(y => y !== x && y.m); // 달을 말하는 것이 서명한 날뿐이다
      at !== null && (isTurned ? [12, 0] : two).forEach(n => tries.push([at + n, i, isAlone || (isPrinted && top > x.d)]));
    }
    else if (first && (x.m || x.y)) {
      const at = x.m ? place(x.m) : indexOf(given, first);
      at !== null && tries.push([x.m ? closest(first, at - (last && !from ? last / 2 : 0)) : at, i]);
    }
  }
  near !== null && tries.push([first ? closest(first, near) : near, -1]);
  const good = tries.find(([at]) => isGood(fit(at)));
  if (good) {
    const isGuess = good[2] && !fit(good[0]).hit;
    return { start: good[0], off, sure: !isGuess, need: isGuess ? 'month' : '', clash: good[1] !== tries[0][1] };
  }
  // 글에서 못 찾았거나 요일이 안 맞는다. 요일이 맞는 가장 가까운 달을 찾는다
  const said = tries[0]?.[0] ?? null;
  const months = hints.find(x => x.m)?.m ?? 0;
  const all = Array.from({ length: 74 }, (_, i) => now + 13 - i).filter(i => isIn(i) && (!first || i % 12 === first - 1) && (said !== null || first || !months || i % 12 === months - 1 || (last && i % 12 === (months + 10) % 12)));
  const goal = said ?? now;
  const rank = i => Math.abs(i - goal) + (said === null && (i + last > now || (i + last === now && top > today)) ? 100 : 0); // 아직 오지 않은 달은 나중에
  const list = all.map(i => ({ i, fit: fit(i) })).filter(x => isGood(x.fit)).sort((a, b) => rank(a.i) - rank(b.i));
  const best = list[0];
  if (said !== null && !(best && best.fit.hit > 2)) {
    return { start: said, off, sure: true, need: '', clash: false };
  }
  const need = first || months ? 'year' : 'month';
  return best ? { start: best.i, off, sure: best.fit.hit > 0, need: said === null ? need : 'month', clash: said !== null } : { start: goal, off, sure: false, need, clash: false };
}

// 시트 이름이 '10', '11', '12', '1' 처럼 숫자뿐인 것은, 날이 여럿이고 같은 사람이 되풀이 나오면 달이다. 가게마다의 시트는 사람이 다르다
function numbered(list) {
  const plain = list.filter(x => /^\s*(?:1[0-2]|0?[1-9])\s*$/.test(x.sheet) && !x.hints.some(y => y.m) && new Set(x.t.seq.filter(y => y.n === null && y.d && !y.m).map(y => y.d)).size > 3);
  const isShared = plain.some((x, i) => plain.slice(i + 1).some(y => y.sheet !== x.sheet && [...x.t.names].some(who => y.t.names.has(who))));
  isShared && plain.forEach(x => x.hints.unshift({ y: 0, m: Number(x.sheet), d: 0, w: '' }));
}

// list: [{ t, hints, file }] 표를 나온 차례대로. 물음이 있으면 돌려준다
export function settleMonths(list, { today, answer }) {
  const [y, m, d] = parts(today);
  const now = indexOf(y, m);
  const open = [];
  numbered(list);
  const known = new Map(); // 파일마다 해와 달까지 적힌 표의 달
  list.forEach(({ file, full }) => full !== null && !known.has(file) && known.set(file, full));
  let near = null;
  let from = null;
  for (const one of list) {
    const { hints, file, full } = one;
    near = file === from ? near : known.get(file) ?? null;
    from = file;
    const seq = one.t.seq.filter(x => x.n === null);
    const dated = seq.filter(x => x.d);
    if (dated.length) {
      one.month = startOf(dated, hints, near, now, d);
      one.dated = dated;
      near = one.month.start + Math.max(...one.month.off);
      (one.month.need || one.month.clash) && open.push(one);
    }
    else if (full !== null) {
      near = full;
    }
    one.week = weekStart(seq.filter(x => !x.d && x.w), hints, one.month?.start ?? near, now);
    if (one.week?.open) {
      one.month = { start: indexOf(one.week.y, one.week.m), off: [], sure: true, need: 'year', clash: false };
      open.push(one);
    }
  }
  const guess = open.length ? Math.min(...open.map(x => x.month.start)) : 0;
  const moved = open.length && /^\d{4}-\d\d$/.test(answer ?? '') ? indexOf(...parts(answer)) - guess : 0;
  open.forEach(x => (x.month.start += moved));
  for (const { t, month, dated, week } of list) {
    week && weekly(week, week.open ? month.start : indexOf(week.y, week.m));
    dated?.forEach((x, i) => {
      const at = month.start + month.off[i];
      x.n = dayAt(at, Math.min(x.d, daysIn(Math.floor(at / 12), (at % 12) + 1)));
      x.lost = x.d > daysIn(Math.floor(at / 12), (at % 12) + 1); // 2월 30일
      x.w && !x.lost && weekOf(x.n) !== x.w && t.odd.push({ day: x, w: x.w, who: x.by });
    });
  }
  return open.length ? { key: 'month', need: open[0].month.need || 'month', sure: open.every(x => x.month.sure && !x.month.clash), guess: nameOf(guess) } : null;
}

// 요일만 적힌 주간표는 제목의 기간에서 첫날을 얻는다. 해가 없으면 첫 요일이 맞는 가까운 해로 짐작하고 묻는다
function weekStart(seq, hints, near, now) {
  const x = seq.length ? hints.find(y => y.from) ?? hints.find(y => y.d) : null;
  if (!x) {
    return null;
  }
  const { m, d } = x.from ?? x;
  const said = hints.find(one => one.y);
  const around = near ?? (said ? indexOf(said.y, said.m || m) : null);
  const y = x.from?.y || x.y || (around === null ? 0 : Math.floor(closest(m, around) / 12));
  if (y) {
    return { seq, y, m, d, open: false };
  }
  const here = Math.floor(now / 12);
  const past = Array.from({ length: 7 }, (_, i) => here - i).filter(one => indexOf(one, m) <= now);
  return { seq, y: past.find(one => weekOf(numberOf(one, m, d)) === seq[0].w) ?? past[0], m, d, open: true };
}
function weekly({ seq, d }, start) {
  let at = dayAt(start, d) - 1;
  let last = '';
  for (const one of seq) {
    if (one.w !== last) {
      const start = at + 1;
      at = Array.from({ length: 7 }, (_, i) => start + i).find(n => weekOf(n) === one.w);
      last = one.w;
    }
    one.n = at;
  }
}

// 해가 없는 날짜(m, d)를 base 에 가장 가까운 날로
export function nearDay(x, base) {
  if (x.n !== null && x.n !== undefined) {
    return x.n;
  }
  const [y, m] = parts(textOf(base));
  const near = [-1, 0, 1];
  const all = x.m ? (x.y ? [x.y] : near.map(n => y + n)).map(one => numberOf(one, x.m, x.d)) : near.map(n => numberOf(y + Math.floor((m - 1 + n) / 12), (m - 1 + n + 12) % 12 + 1, x.d));
  return all.reduce((a, b) => (Math.abs(b - base) < Math.abs(a - base) ? b : a));
}
