// 하루치 쪽지. 시각이 든 칸을 하나씩 적어 넣는다. 짝을 짓는 것은 days.js 가 한다
import { clockIn, isYes, length, shown } from './cell.js';
import { dateIn } from './date.js';
import { numberTime } from './digits.js';
import { glance } from './glance.js';
import { dayOf } from './row.js';
import { modeOf } from './modes.js';
import { labelOf, wordIn, wordOf } from './words.js';

const DAY = 1440;
const NIL = Object.freeze([]);
// 거의 비어 있는 묶음은 하나를 함께 쓴다. 넣을 때는 add 로
export const slipOf = ({ who, day }, r, hidden) => ({ who, day, r, hidden, sides: NIL, spans: NIL, bare: NIL, hours: null, brk: null, rest: NIL, rin: NIL, rout: NIL, aw: NIL, bk: NIL, away: NIL, gone: 0, told: null, next: false, prev: false, outOn: null, shift: '', words: NIL, bad: NIL, raw: NIL, more: NIL });
const add = (slip, key, ...list) => list.length && (slip[key] = slip[key].length ? [...slip[key], ...list] : list);

const SIDES = { in: 'in', out: 'out', start: 'in', stop: 'out', range: '', at: '', time: '', told: 'told', sum: 'sum', break: 'break', restin: 'restin', restout: 'restout', away: 'away', back: 'back', gone: 'gone', word: 'word', shift: 'shift', mode: 'word', next: 'next', date: 'skip', week: 'skip', pay: 'skip', skip: 'skip', private: 'skip', name: 'skip' };
const SHORT = { 휴: 'break', 쉼: 'break', 연: 'sum', 야: 'sum', 잔: 'sum', 특: 'sum' }; // '출 | 퇴 | 휴 | 연 | 야 | 계' 로 줄여 적은 줄들
// 줄의 이름표: '출근', '퇴근2', '휴게', '비고'. 모르는 말이면 빈 뜻. 출근 줄과 퇴근 줄이 다 있으면(isPaired) 모르는 줄의 시각은 세지 않고 남긴다
export function lineOf(v, isPaired = false) {
  const label = labelOf(v);
  const mode = modeOf(v);
  const other = isPaired && glance(v) === 1 ? SHORT[v.trim()] ?? 'extra' : '';
  const role = label ? isPaired && label.role === 'time' ? 'told' : SIDES[label.role] ?? 'skip' : ['in', 'out', 'away', 'back', 'restin', 'restout'].includes(mode) ? mode : other;
  return { role, nth: label?.nth ?? 0, group: label?.group ?? '' };
}
// 하루의 말을 적는다. sure 이면 비고의 글도 남기고, 아니면 아는 말만 남긴다
function say(slip, v, sure) {
  const kind = wordIn(v);
  (sure || (kind && kind !== 'done')) && add(slip, 'words', { text: v, kind, note: !kind });
  kind && kind !== 'done' && add(slip, 'raw', shown(v));
}
// '00:00 | 00:00 | 결근' 의 0:00 은 묻지 않아도 기록이 없다는 뜻이다
export const isNil = (slip, a, b) => !a && !b && slip.words.some(x => x.kind === 'off' || (x.kind === 'miss' && a === 0 && b === 0));
const ordered = list => list.filter(x => x[0] && x[1]).map(([a, b]) => [a.t, b.t < a.t ? b.t + DAY : b.t]);
const plain = t => ({ t, next: false, on: null, half: false, star: false, side: '' });

// 칸 하나. x 는 { c, v, unit, nth, group, loose, scale, dated, label }
export function put(slip, role, x) {
  const { v, unit } = x;
  if (role === 'next' || role === 'prev') {
    slip[role] ||= isYes(v);
  }
  else if (role === 'flag') { // '결근' 칸에 1, '연차' 칸에 O
    (Number(v) > 0 || isYes(v)) ? add(slip, 'words', { text: x.label, kind: wordOf(x.label), note: false }) : glance(v) === 1 && say(slip, v, false);
  }
  else if (role === 'word' || role === 'shift' || role === 'other') {
    role === 'shift' && (slip.shift = String(v));
    glance(v) === 1 ? say(slip, v, role === 'word') : role === 'word' && typeof v === 'string' && add(slip, 'words', { text: v, kind: wordIn(v), note: true });
  }
  else if (role === 'dateout') {
    const day = dateIn(v, true);
    slip.outOn = day && dayOf(day);
  }
  else if (role === 'extra') {
    const found = clockIn(v, x);
    found && add(slip, 'more', ...[...found.times, ...found.spans.flat()].filter(Boolean).map(y => y.t));
    glance(v) === 1 && say(slip, v, false);
  }
  else if (role === 'break' || role === 'told' || role === 'gone') {
    measure(slip, role, x, length(v, unit, role === 'told' ? 25 : 10));
  }
  else {
    const found = clockIn(v, x);
    found && add(slip, 'raw', shown(v));
    found?.bad ? add(slip, 'bad', { c: x.c, v }) : found && clocks(slip, role, x, found);
  }
}
function measure(slip, role, { c, v }, n) {
  if (n === null) {
    return;
  }
  if (n.spans) {
    role === 'break' ? add(slip, 'rest', ...n.spans) : role === 'gone' && add(slip, 'away', ...n.spans);
  }
  else if (Number.isNaN(n) || (role === 'break' && n >= 600)) { // 휴게 칸의 '12:00' 은 열두 시간이 아니다
    glance(v) === 1 && (role === 'told' || !/시간|분$|\d/.test(v)) ? say(slip, v, true) : add(slip, 'bad', { c, v }); // '한 시간쯤' 은 짐작하지 않는다
  }
  else {
    const key = { break: 'brk', told: 'told', gone: 'gone' }[role];
    slip[key] = (slip[key] ?? 0) + n;
  }
  role === 'told' || add(slip, 'raw', `${role === 'break' ? '휴게' : '외출'} ${shown(v)}`);
}
const isRound = x => x.t % 10 === 0;
// 출근이나 퇴근 칸의 '18:04 (18:00)' 은 하나만 찍힌 시각이다. 딱 떨어지지 않는 쪽, 둘 다 그러면 괄호 밖의 것. 나머지는 세지 않은 시각으로 남긴다
function mainOf(times, side, slip) {
  const [out, aside] = [times.filter(x => !x.aside), times.filter(x => x.aside)];
  if (!side || !out.length || !aside.length) {
    return times;
  }
  const [mine, rest] = out.every(isRound) && !aside.some(isRound) ? [aside, out] : [out, aside];
  add(slip, 'more', ...rest.map(x => x.t));
  return mine;
}
const INSIDE = { restin: 'rin', restout: 'rout', away: 'aw', back: 'bk' };
function clocks(slip, role, x, found) {
  found.word && add(slip, 'words', { text: found.word, kind: wordIn(found.word), note: false });
  if (x.ahead) {
    found.times = found.times.map(y => (y.next || y.on || y.t >= DAY ? y : { ...y, t: y.t + x.ahead * DAY, next: x.ahead > 0 }));
  }
  if (INSIDE[role]) {
    add(slip, INSIDE[role], ...found.times, ...found.spans.flat().filter(Boolean));
    return;
  }
  const { nth, group, turn = 0 } = x;
  const side = role === 'in' || role === 'out' ? role : '';
  if (found.spans.length || found.rest.length || found.away.length || found.odd.length) {
    found.spans.forEach(([a, b]) => (side && !(a && b) ? add(slip, 'sides', { side, at: a ?? b, nth, turn, group }) : add(slip, 'spans', { a, b, nth, group, side }))); // 퇴근 칸의 '~18:04' 는 그냥 퇴근이다
    add(slip, 'rest', ...ordered(found.rest));
    add(slip, 'away', ...ordered(found.away));
    found.odd.forEach(y => add(slip, 'bad', { c: x.c, v: x.v, half: true, t: y.t }));
  }
  found.brk !== null && (slip.brk = (slip.brk ?? 0) + found.brk);
  found.gone !== null && (slip.gone += found.gone);
  found.sum !== null && (slip.told ??= found.sum);
  mainOf(found.times, side, slip).forEach(y => (y.side || side ? add(slip, 'sides', { side: y.side || side, at: y, nth, turn, group }) : add(slip, 'bare', y)));
  if (found.num !== null) { // 이름표 없는 칸의 숫자는 시각 '905' 이거나 일한 시간 '8.5' 다
    const t = side || x.scale.mils || x.scale.fracs || (found.num >= 1000 && found.num < 2500) ? numberTime(found.num, x.scale) : Number.NaN;
    if (!Number.isNaN(t)) {
      side ? add(slip, 'sides', { side, at: plain(t), nth, turn, group }) : add(slip, 'bare', plain(t));
    }
    else if (found.num <= DAY) {
      slip.hours = (slip.hours ?? 0) + (found.num <= 24 ? Math.round(found.num * 60) : found.num);
    }
    else {
      add(slip, 'bad', { c: x.c, v: x.v });
    }
  }
  if (found.len !== null) { // 시각 둘과 함께 적힌 길이는 사이보다 훨씬 짧으면 쉰 시간, 비슷하면 일한 시간이다
    const [a, b] = found.spans[0] ?? found.times;
    const whole = a && b ? (b.t - a.t + DAY) % DAY : 0;
    const isRest = whole && found.len <= 180 && found.len * 2 <= whole;
    isRest ? slip.brk = (slip.brk ?? 0) + found.len : side || a ? slip.told ??= found.len : slip.hours = (slip.hours ?? 0) + found.len;
  }
}
