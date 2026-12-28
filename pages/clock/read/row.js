// 줄마다 누구의 어느 날인지 정한다. 이름과 날짜는 한 번만 적고 비워 두거나, 줄 사이에 제목처럼 끼워 넣기도 한다
import { dateIn, numberOf, weekOf, weekOnly } from './date.js';
import { cellText, glance, isBlank } from './glance.js';
import { bannerOf, isGhost, originOf, ownCells } from './grid.js';
import { cardIn, pairsIn } from './pairs.js';
import { crewIn, idOf, whoIn } from './who.js';
import { nameLike } from './names.js';
import { isAside, isCounts, isFoot, isSum } from './total.js';
import { labelOf } from './words.js';

// 해와 달까지 아는 날은 하나를 함께 쓴다. 모르는 것은 month.js 가 n 을 채운다
const whole = new Map();
export function dayOf(x, w = '') {
  if (!x.y || !x.m) {
    return { y: x.y, m: x.m, d: x.d, w: x.w || w, n: null };
  }
  const n = numberOf(x.y, x.m, x.d);
  whole.has(n) || whole.set(n, { y: x.y, m: x.m, d: x.d, w: '', n });
  return whole.get(n);
}
const COUNTED = /(?:출근|근무|연차|휴가|지각|조퇴|결근|휴무|정상|외출|월차|반차)\s*(?:일수|횟수)?\s*[:：]?\s*\d+(?:\.\d+)?\s*(?:일|회|명|번)?(?![\d:])/g; // '출근: 9  연차: 0', '출근 12명'
const counts = v => glance(v) === 1 && /\d/.test(v) && ((v.match(COUNTED)?.length ?? 0) > 1 || /^\s*(?:총|출근|근무)\s*(?:인원)?\s*[:：]?\s*\d+\s*명\s*$/.test(v));

const isWrong = v => typeof v === 'string' && /\d\s*[-./월~]\s*\d/.test(v); // 날짜처럼 적혔지만 없는 날: '11월 31일'
const isTally = v => ['sum', 'told'].includes(labelOf(v)?.role) && /일수|횟수|시간|합/.test(v); // 날짜 칸에 적힌 '출근일수'

// walk(r) 가 그 줄의 { kind, who, day } 를 준다. kind: 'data' 'total' 'info'
export function rowReader(grid, block, first, crowd, t) {
  const all = [...block.cols, ...block.shared]; // 옆으로 나란한 표에서는 제 칸이 먼저다
  const at = role => all.find(x => x.role === role)?.c ?? -1;
  const [name, id, dept, mon, year, week, line] = ['name', 'id', 'dept', 'mon', 'year', 'week', 'line'].map(at);
  const banners = at('date') < 0 && !block.axis && !block.cells.some(x => x.dated) ? bannersIn(grid, block) : new Map();
  const date = at('date') < 0 && !first.day && !block.axis && !banners.size ? week : at('date'); // 요일만 아래로 놓인 주간표
  const place = dept >= 0 && /지점|매장|현장|사업장|점포|업장|근무지|장소|센터|가게/.test(all.find(x => x.role === 'dept').label);
  const values = block.cells.map(x => x.c);
  const heads = [...new Set([name, id, date, week, dept, at('no'), at('rank'), at('shift')])].filter(c => c >= 0);
  const least = Math.min(...values, ...(line >= 0 ? [line] : []), 6);
  const spots = [...new Set([...heads, ...Array.from({ length: Math.max(0, least) }, (_, i) => i)])].filter(c => c !== line);
  const mine = new Set(values);
  const has = (row, r) => values.some(c => glance(row[c]) > 0 && (!isGhost(grid, r, c) || mine.has(originOf(grid, r, c)))); // 줄 전체에 걸쳐 합친 알림은 값이 아니다
  const carry = carries(grid, block, { name, id, date, has });
  let [who, crew, day, last, broken] = [first.who ?? first.before?.who ?? null, null, first.day ?? first.before?.day ?? null, null, false]; // crew: 한 칸에 이름이 여럿일 때의 사람들, last: 앞줄의 { who, day, r }, broken: 합계나 빈 줄 뒤

  // 그 줄에 적힌 날짜. 없으면 null
  function dayIn(row) {
    const v = date < 0 ? '' : row[date];
    if (!glance(v)) {
      return null;
    }
    const x = dateIn(v, true);
    if (!x) {
      const w = weekOnly(v);
      return w ? { y: 0, m: 0, d: 0, w, n: null } : null;
    }
    const w = x.w || (week < 0 ? '' : weekOnly(row[week]));
    const m = x.m || (mon < 0 ? 0 : Number.parseInt(row[mon], 10) || 0);
    const y = x.y || (year < 0 ? 0 : Number.parseInt(row[year], 10) || 0);
    const made = dayOf(m === x.m && y === x.y ? x : { ...x, y: y && y < 100 ? y + 2000 : y, m }, w);
    made.n !== null && w && weekOf(made.n) !== w && t.odd.push({ day: made, w, who });
    return made;
  }
  // 아래에 이 표의 기록이 이어지는 줄인가. 표 밑에 적은 확인한 날짜는 누구의 날도 아니다
  function leads(r) {
    for (let k = r + 1; k <= Math.min(block.end, r + 6); k += 1) {
      if (has(grid.rows[k], k) && !isAside(grid.rows[k])) {
        return true;
      }
    }
    return false;
  }
  // 이름표 없이 줄 사이에 끼운 날짜나 이름
  function section(row, r) {
    const filled = row.reduce((list, v, c) => (glance(v) > 0 && !isGhost(grid, r, c) ? [...list, v] : list), []);
    const pair = pairsIn(row);
    if (pair) {
      return { who: crowd.of(pair.name, pair.id, pair.dept) };
    }
    if (filled.length > 2 || !filled.length) {
      return null;
    }
    const x = filled.map(v => dateIn(v, false) ?? (/^\s*\d{1,2}\s*일/.test(v) || glance(v) === 4 ? dateIn(v, true) : null)).find(Boolean);
    if (x && !block.cells.some(y => y.dated) && (date < 0 || !glance(row[date]) || x.m) && leads(r)) { // 시각마다 날짜가 붙은 표에 따로 끼운 날짜는 그 줄들의 날이 아니다
      return { day: t.keep(dayOf(x), null) };
    }
    const one = filled.length === 1 && name < 0 && nameLike(filled[0]) ? whoIn(filled[0]) : null;
    return one ? { who: crowd.of(one.name, one.id, one.dept) } : null;
  }

  // 피벗 표처럼 한 칸에 이름 아래의 날짜들, 날짜 아래의 이름들을 적은 것의 윗줄. 거기 적힌 시각은 아래 것을 모은 값이다
  const tree = !block.axis && id < 0 && (name < 0) !== (at('date') < 0) ? Math.max(name, at('date')) : -1;
  function branch(row, r) {
    const v = row[tree];
    const next = grid.rows[r + 1]?.[tree];
    const [mine, under] = [v, next].map(x => (typeof x === 'string' || typeof x === 'number' ? dateIn(x, true) : null));
    if (name < 0) {
      const one = !mine && under && nameLike(v) ? whoIn(v) : null;
      return one && { who: crowd.of(one.name, one.id, one.dept) };
    }
    return mine?.rest === '' && !under && nameLike(next) ? { day: t.keep(dayOf(mine), null) } : null;
  }

  let summed = -9; // 맨 나중에 본 합계 줄
  t.tail = () => ({ who, day }); // 머리글이 되풀이된 다음 표의 첫 줄이 비어 있으면 이어받는다
  return function read(r) {
    const row = grid.rows[r];
    if (isBlank(row)) {
      broken = true;
      return { kind: 'blank' };
    }
    const card = block.axis ? cardIn(row) : null;
    if (card) {
      who = crowd.of(card.name, card.id, card.dept);
      [last, broken] = [null, false];
      return { kind: 'info', mark: { who } };
    }
    const banner = banners.get(r);
    if (banner && leads(r)) {
      day = t.keep(dayOf(banner), null);
      [last, broken] = [null, false];
      return { kind: 'info', mark: { day } };
    }
    const real = has(row, r);
    const top = real && tree >= 0 ? branch(row, r) : null;
    if (top) {
      who = top.who ?? who;
      day = top.day ?? day;
      [last, broken] = [null, false];
      return { kind: 'total', real };
    }
    const own = dayIn(row);
    const ahead = row.findIndex(v => glance(v) > 0);
    const isDated = own && (own.m || (last?.day && own.d === last.day.d + 1)) && !labelOf(row[name]); // '결근 | 12.15 | 주간 | 8' 은 제 날짜가 있는 기록이다
    if ([...spots, ...(ahead === line ? [] : [ahead])].some(c => isSum(row[c]) && !isGhostName(c, r)) || isTally(row[date]) || row.some(counts) || (line < 0 && !isDated && isCounts(row)) || (real && !own && date >= 0 && !carry.date && summed === r - 1 && row.every(v => glance(v) < 3))) { // '나온 날 | 김보기 | 20' 바로 아래의 ' | 이하늘 | 23' 도 셈 줄이다
      broken = true;
      summed = r;
      return { kind: 'total', real };
    }
    if (isFoot(row) && !(line >= 0 && glance(row[line]))) {
      broken = true;
      return { kind: 'info' };
    }
    const many = name < 0 ? null : crewIn(row[name]);
    const w = name < 0 ? null : glance(row[name]) ? many?.[0] ?? whoIn(row[name]) : null;
    const nobody = !w && name >= 0 && glance(row[name]) > 0;
    const number = id < 0 || !glance(row[id]) || labelOf(row[id]) ? '' : idOf(row[id]);
    const team = dept < 0 || !glance(row[dept]) ? '' : String(row[dept]).replace(/\s+/g, ' ').trim();
    if (own && broken && !real && !w && !number && last?.day && !follows(last.day, own)) { // 표 아래에 따로 적은 확인한 날짜
      return { kind: 'info' };
    }
    if (!w && !own && !number) {
      const mark = real && !(block.cross && line < 0) ? null : section(row, r);
      if (mark) {
        who = mark.who ?? who;
        day = mark.day ?? day;
        last = null;
        broken = false;
        return { kind: 'info', mark };
      }
    }
    if (nobody && !number) {
      return { kind: real ? 'nameless' : 'info', day: own ? t.keep(own, null) : day, real, text: row[name] };
    }
    const isElse = date >= 0 && !own && glance(row[date]) === 1 && /[가-힣A-Za-z]/.test(row[date]); // 날짜 칸에 날짜가 아닌 말이 적힌 줄: 표 아래의 '시급 | 11000', 근무코드 'D | 09:00 | 18:00'
    if (isElse && (labelOf(row[date]) || !w)) {
      broken = true;
      return real && !labelOf(row[date]) ? { kind: 'data', who, crew: null, day: null, real, dated: -1, isNew: true } : { kind: 'info' };
    }
    const same = !w && !number;
    if (w || number) {
      who = crowd.of(w?.name ?? '', number || w?.id || '', team || w?.dept || '', place && Boolean(team));
      crew = many && [who, ...many.slice(1).map(x => crowd.of(x.name, x.id, team || x.dept, place && Boolean(team)))];
    }
    else if (name >= 0 || id >= 0) { // 이름이 빈 줄. 한 번만 적는 표이거나 앞줄에 이어진 둘째 근무일 때만 앞의 이름을 쓴다
      const goes = broken ? own && last?.day && follows(last.day, own) : true;
      const second = !own && (!carry.date || carry.both) && last && last.r === r - 1; // 날짜를 한 번만 적는 표에 어쩌다 하나 있는 이름 없는 줄은 누구인지 모른다
      const ok = goes && who && (carry.name || line >= 0 || second || (block.cross && last?.r === r - 1));
      if (!ok) {
        return { kind: real ? 'nameless' : 'info', day: own ? t.keep(own, null) : carry.date ? day : null, real, text: '' };
      }
    }
    if (own) {
      day = t.keep(own, who);
    }
    else if (date >= 0) {
      const second = last && last.r >= r - 2 && (same || last.who === who);
      if (isWrong(row[date]) || !(carry.date || second || first.day || line >= 0)) {
        day = null;
      }
    }
    broken = false;
    last = { who, day, r };
    return { kind: 'data', who, crew, day, real, dated: own ? date : -1, isNew: Boolean((w && !isGhost(grid, r, name)) || (own && date >= 0 && !isGhost(grid, r, date))) };
  };
  function isGhostName(c, r) {
    return c !== name && isGhost(grid, r, c) && !isSum(grid.rows[r][name] ?? '') && grid.rows[r - 1]?.[c] === grid.rows[r][c];
  }
}
// 줄 사이에 끼운 날짜 줄들. 이름 칸이나 시각 칸에 걸쳐 적혔어도 다른 것이 없으면 아래 줄들의 날이다
function bannersIn(grid, block) {
  const found = new Map();
  for (let r = block.start; r <= block.end; r += 1) {
    const day = bannerOf(ownCells(grid, r).map(c => grid.rows[r][c]));
    day && found.set(r, day);
  }
  return found;
}
// 바로 이어지는 뒷날인가
function follows(a, b) {
  return a.n !== null && b.n !== null ? b.n >= a.n && b.n - a.n < 12 : (b.m * 31 + b.d >= a.m * 31 + a.d) || (a.m === 12 && b.m === 1);
}
// 이름이나 날짜를 한 번만 적고 아래를 비워 두는 표인가
function carries(grid, block, { name, id, date, has }) {
  const c = { rows: 0, name: 0, date: 0, both: 0 };
  const list = [];
  for (let r = block.start; r <= block.end; r += 1) {
    const row = grid.rows[r];
    if (!row || !(has(row, r) || (date >= 0 && glance(row[date]))) || isAside(row)) {
      continue;
    }
    const [noName, noDate] = [name >= 0 && !glance(row[name]) && !(id >= 0 && glance(row[id])), date >= 0 && !glance(row[date])];
    c.rows += 1;
    list.push(r);
    c.name += Number(noName && !noDate);
    c.date += Number(noDate && !noName);
    c.both += Number(noDate && noName);
  }
  const goes = (n, lead, tail) => n > c.rows * 0.35 || (n > 0 && Math.min(name, date) >= 0 && isOnce(grid, list, lead, tail));
  return { name: goes(c.name, name, date), date: goes(c.date, date, name), both: c.both > c.rows * 0.1 };
}
// 한 번씩만 적은 칸(lead)인가: 적힌 것은 되풀이되지 않고, 딸린 것(tail)은 묶음 안에서 겹치지 않으며 다른 묶음에 다시 나온다
function isOnce(grid, rows, lead, tail) {
  const [leads, tails] = [new Set(), new Set()];
  let [own, isAgain] = [new Set(), false];
  for (const r of rows) {
    const [a, b] = [lead, tail].map(c => cellText(grid.rows[r][c]));
    if (a) {
      own.forEach(x => tails.add(x));
      own = new Set();
    }
    if (leads.has(a) || !b || own.has(b)) {
      return false;
    }
    a && leads.add(a);
    own.add(b);
    isAgain ||= tails.has(b);
  }
  return isAgain;
}
