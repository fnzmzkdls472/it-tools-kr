// 셈으로 맞춰 본다. 이름표를 모르는 칸이라도 출근에서 퇴근까지에서 다른 칸을 뺀 것과 늘 같으면 그것이 쉰 시간이나 일한 시간이다
import { flat } from '../../payslip/labels.js';
import { clockIn, length } from './cell.js';
import { glance } from './glance.js';
import { isMore } from './words.js';

const DAY = 1440;
const LOOSE = /^(?:합계?|총?계|소계|총합|일계|누적|(?:공제|차감|제외|비근무)(?:시간)?)$/;
const UNIT = /[([](?:분|시간|시간:분|min|h|hr)[)\]]$/i;
const LESS = /^(?:공제|차감|제외|비근무)(?:시간)?$/;
const isLength = n => typeof n === 'number' && !Number.isNaN(n);

function clockOf(v) {
  const found = clockIn(v);
  return found?.times.length === 1 && !found.bad ? found.times[0].t : null;
}
export function tally(grid, rows, { axis, cols }) {
  const [[a, a2], [b, b2]] = ['in', 'out'].map(side => cols.filter(x => x.role === side && x.group !== 'plan'));
  const free = cols.filter(x => !x.group && !x.day && (['', 'other'].includes(x.role) || (['sum', 'skip'].includes(x.role) && LOOSE.test(flat(x.label).replace(UNIT, '')))));
  if (axis || !a || !b || a2 || b2 || !free.length || cols.some(x => x.who || x.mins)) {
    return;
  }
  const lines = rows.slice(0, 60).map(r => ({ row: grid.rows[r], from: clockOf(grid.rows[r][a.c]), to: clockOf(grid.rows[r][b.c]) })).filter(x => x.from !== null && x.to !== null).map(x => ({ ...x, whole: (x.to - x.from + DAY) % DAY }));
  const valuesOf = (x) => {
    const values = lines.map(y => y.row[x.c]);
    const unit = x.unit || (values.some(v => glance(v) === 2 && Number(v) >= 25) ? 'min' : 'hour');
    return values.map(v => (glance(v) ? length(v, unit) : null));
  };
  const known = role => valuesOf(cols.find(x => x.role === role && x.group !== 'plan') ?? { c: -1 });
  // 견줄 수 있는 줄이 둘은 넘고 거의 모두 맞아야 한다
  const find = (role, test) => {
    const one = free.find((x) => {
      const list = valuesOf(x).map((n, i) => ({ n, i })).filter(y => isLength(y.n));
      return !cols.some(y => y.role === role) && x.role !== 'break' && x.role !== 'told' && list.length > 1 && list.some(y => y.n > 0) && list.filter(y => test(y.n, y.i)).length >= list.length * 0.8;
    });
    one && (one.role = role);
  };
  const rests = known('break');
  find('told', (n, i) => (isLength(rests[i]) ? Math.abs(lines[i].whole - rests[i] - n) <= 30 : n > 180 && n <= lines[i].whole && n >= lines[i].whole - 150));
  const told = known('told');
  find('break', (n, i) => isLength(told[i]) && Math.abs(lines[i].whole - told[i] - n) <= 2);
}
// '휴게시간 | 야간휴게' 의 뒤엣것은 앞엣것의 한 부분일 수도, 따로 쉰 것일 수도 있다. 적힌 일한 시간과 셈이 맞는 쪽으로 읽는다
export function restParts(grid, rows, { axis, cols }) {
  const list = cols.filter(x => x.role === 'break' && x.group !== 'plan');
  const [a, b, told] = ['in', 'out', 'told'].map(role => cols.filter(x => x.role === role && x.group !== 'plan'));
  if (axis || list.length < 2 || a.length !== 1 || b.length !== 1 || told.length !== 1 || cols.some(x => x.who || x.mins)) {
    return;
  }
  const lengthOf = (row, x) => (glance(row[x.c]) ? length(row[x.c], x.unit || (Number(row[x.c]) >= 25 ? 'min' : 'hour')) : 0);
  const lines = rows.slice(0, 80).map((r) => {
    const row = grid.rows[r];
    const [from, to] = [clockOf(row[a[0].c]), clockOf(row[b[0].c])];
    return { gap: from === null || to === null ? null : (to - from + DAY) % DAY - lengthOf(row, told[0]), rests: list.map(x => lengthOf(row, x)) };
  }).filter(x => x.gap !== null && x.rests.every(isLength) && x.rests.filter(n => n > 0).length > 1);
  const fits = of => lines.filter(x => Math.abs(of(x.rests) - x.gap) <= 2).length;
  const all = fits(rests => rests.reduce((n, x) => n + x, 0));
  const k = list.findIndex((x, i) => fits(rests => rests[i]) >= Math.max(1, lines.length * 0.8));
  k >= 0 && all * 2 < lines.length && list.forEach((x, i) => i === k || (x.role = 'sum'));
}
// '연장근로' 아래의 '시작 | 종료 | 시간' 에서 시간은 그날 일한 시간이 아니라 더 일한 길이다
export function extraLength(grid, rows, { axis, cols }) {
  const at = new Map(cols.map(x => [x.c, x]));
  axis || cols.filter(x => x.role === 'told' && /^(?:시간|시간수|시수)$/.test(flat(x.label).replace(UNIT, ''))).forEach((x) => {
    const [a, b] = [at.get(x.c - 2), at.get(x.c - 1)];
    if (a?.role !== 'in' || b?.role !== 'out' || !isMore(a) || !isMore(b)) {
      return;
    }
    const list = rows.slice(0, 60).map(r => grid.rows[r]).filter(row => glance(row[x.c])).map((row) => {
      const [from, to, n] = [clockOf(row[a.c]), clockOf(row[b.c]), length(row[x.c], x.unit || (Number(row[x.c]) >= 25 ? 'min' : 'hour'))];
      return n === 0 || (from !== null && to !== null && Math.abs((to - from + DAY) % DAY - n) <= 2);
    });
    list.length && list.filter(Boolean).length >= list.length * 0.8 && (x.role = 'sum');
  });
}
// '공제시간' 은 거의 쉬는 시간이지만 늦은 시간일 수도 있다. 셈으로 알 수 없으면 쉰 시간으로 보고 묻는다
export function deducted({ axis, cols }, stat) {
  if (axis || cols.some(x => ['break', 'restin', 'restout'].includes(x.role))) {
    return;
  }
  const one = cols.find(x => ['', 'other', 'sum', 'skip'].includes(x.role) && LESS.test(flat(x.label).replace(UNIT, '')) && stat(x).n > 0);
  one && Object.assign(one, { role: 'break', unsure: true });
}
// 날짜나 사람마다 두 칸씩 시각이 든 표에서 이름표를 모르는 것: 앞은 출근, 뒤는 퇴근이다. 모른다고 버리면 퇴근이 말없이 사라진다
export function twoEach({ axis, cols }, stat) {
  const at = new Map(cols.map(x => [x.c, x]));
  const spots = cols.filter(x => (x.day || x.who) && !x.role && stat(x).n > 0);
  const mates = spots.map(x => at.get(x.c + 1));
  const isOpen = x => x && !x.role && !x.day && !x.week && !x.who;
  if (!spots.length || cols.some(x => ['in', 'out', 'range', 'line', 'mode'].includes(x.role)) || !mates.every(isOpen)) {
    return;
  }
  const sum = (list, key) => list.reduce((n, x) => n + stat(x)[key], 0);
  const isTimed = list => sum(list, 'time') > 1 && sum(list, 'time') >= (sum(list, 'n') - sum(list, 'word') - sum(list, 'line')) * 0.6;
  isTimed(spots) && isTimed(mates) && spots.forEach((x, i) => {
    x.role = 'in';
    Object.assign(mates[i], axis ? { role: 'out', day: x.day, week: x.week } : { role: 'out', who: x.who, tag: x.tag });
  });
}
