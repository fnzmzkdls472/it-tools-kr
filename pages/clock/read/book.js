// 읽은 것을 화면에 줄 꼴로 옮긴다. 하루, 칸의 뜻, 알릴 것
import { shown } from './cell.js';
import { textOf } from './date.js';
import { glance } from './glance.js';
import { tidy } from './hush.js';
import { saidOf } from './merge.js';
import { clock } from './pair.js';
import { most, sampleOf, statOf } from './stat.js';

const MOST = 50;
export const nameOf = who => who?.person?.name || who?.name || who?.person?.id || who?.id || '';
const dateOf = day => (day && day.n !== null && !day.lost ? textOf(day.n) : '');

// 알릴 것을 갈래마다 모은다. x 는 쪽지나 찍힌 것
export function noting() {
  const found = new Map();
  return {
    list: () => [...found.values()],
    note(what, x, text) {
      const one = found.get(what) ?? found.set(what, { what, count: 0, list: [] }).get(what);
      one.count += 1;
      one.list.length < MOST && one.list.push({ who: nameOf(x.who), date: dateOf(x.day), text: tidy(String(text)).slice(0, 120), at: [x.f, x.s, x.r] });
    },
  };
}
export const unreadOf = (x, { c, v }) => ({ who: nameOf(x.who), date: dateOf(x.day), text: tidy(shown(v)).slice(0, 60), at: [x.f, x.s, x.r, c] });

// 하루
export function dayOut(x) {
  const { word, kinds } = saidOf(x.words?.length ? x.words.filter(y => !x.shifts.length || y.kind !== 'done') : []);
  const seen = x.seen ?? [];
  const [first] = seen;
  const raw = x.raw ?? [...seen].sort((a, b) => a.at - b.at).map(y => `${clock(y.t)}${y.mode ? ` ${String(y.mode).trim()}` : ''}`);
  const at = seen.length === 1 && !first.rows ? null : new Map(seen.flatMap(y => [y.r, ...y.rows ?? []].map(r => [`${y.f}/${y.s}/${r}`, [y.f, y.s, r]])));
  return {
    date: textOf(x.n),
    shifts: x.shifts,
    one: x.one,
    break: x.brk ?? null,
    rest: x.rest,
    away: x.away,
    gone: x.gone ?? 0,
    only: x.only ?? null,
    told: x.told ?? null,
    word: word || seen.find(y => y.word)?.word || '',
    off: kinds.includes('off') && !(x.shifts.length && /^(?:공?휴일|휴일근무)$/.test(word)), // 휴일이라고 적혀 있어도 나와서 일한 날
    marks: [...x.marks],
    more: x.more.length ? [...new Set(x.more)].sort((a, b) => a - b) : [],
    raw: tidy((raw.length > 2 || raw[0] === raw[1] ? [...new Set(raw)] : raw).join(' | ')).slice(0, 200),
    at: at ? [...at.values()].slice(0, 12) : [[first.f, first.s, first.r]],
  };
}

const ROLES = { at: 'time', time: 'time', range: 'in', restin: 'rest', restout: 'rest', back: 'away', gone: 'away', dateout: 'date', dom: 'date', week: 'date', mon: 'date', year: 'date', line: 'mode', next: 'mode', prev: 'mode' };
const NAMED = new Set(['name', 'id', 'dept', 'date', 'in', 'out', 'mode', 'break', 'away', 'told']);
export function roleOut(x) {
  if (x.own) { // 비어 있어 쓰지 않은 이름 칸
    return x.own;
  }
  if (['in', 'out', 'range'].includes(x.role) && (x.group === 'plan' || x.group === 'fixed')) {
    return x.group;
  }
  return NAMED.has(x.role) ? x.role : ROLES[x.role] ?? (x.day || x.week ? 'date' : x.who && !x.role ? 'time' : 'skip');
}

// 시각이나 쉬는 시간이 든 것 같은데 쓰지 않은 칸
const [RESTED, LENGTHS] = [/휴게|휴식|쉬는|쉰시간|공제시간|브레이크|break/i, /원래|원본|연장|야간|휴일|지각|조퇴|잔업|초과|시간외|예정|계획|기준|소정|인정|수당|합계|총|누계|평균|단말|기기|번호|시급|일급|등록|수정|승인|결재|확인|업로드|생성/];
function unusedIn({ grid, block }, note, at, seen) {
  const rows = sampleOf(block.start, block.end);
  for (const x of block.cols.filter(y => ['', 'skip', 'other', 'word', 'sum'].includes(y.role) && y.label && !y.private)) {
    const isRest = RESTED.test(x.label);
    const s = seen.has(x.label) || (!isRest && (x.role === 'sum' || LENGTHS.test(x.label))) ? null : statOf(grid, rows, x.c);
    const isTime = s && !isRest && most(s, 'time') && s.time > 1 && [...s.values.keys()].filter(v => /^(?:\D*)(?:0?[5-9]|1\d|2[0-3])\s*[:시]/.test(shown(v))).length > s.values.size * 0.6;
    if (s && ((isRest && s.num + s.time > 0) || isTime)) {
      seen.add(x.label);
      note('unused', at, x.label);
    }
  }
}
// 이름이나 날짜를 알 수 없는 줄, 합계 줄, 요일이 안 맞는 날도 말없이 버리지 않는다
export function leftovers(tables, note) {
  const seen = new Set(); // 사람마다 나눈 표에서 같은 칸 이름을 거듭 알리지 않는다
  for (const one of tables) {
    const { t, block, grid, f, s } = one;
    const text = r => block.cells.map(x => grid.rows[r][x.c]).filter(v => glance(v)).map(shown).slice(0, 8).join(' | ');
    const at = { f, s, r: block.head ?? block.top, who: null, day: null };
    unusedIn(one, note, at, seen);
    const rests = block.axis ? [] : [...new Set(block.cols.filter(x => x.role === 'break' && x.label && x.group !== 'plan').map(x => x.label))];
    rests.length > 1 && !seen.has(rests.join()) && seen.add(rests.join()) && note('rests', at, rests.join(' + '));
    t.totals.forEach(x => note('total', { ...x, day: null }, text(x.line)));
    t.nameless.forEach(x => note('nameless', x, x.text ?? text(x.line)));
    t.odd.forEach(({ day, w, who }) => note('weekday', { f, s, r: block.start, day, who }, `${w}요일이라고 적힘`));
    one.from === 'sheet' && one.first.who && note('sheetname', { f, s, r: 0, who: one.first.who }, one.sheet);
  }
}
