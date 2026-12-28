// 머리글이 아예 없는 표. 칸에 든 것만으로 무엇인지 짐작한다
import { most, sampleOf, statOf } from './stat.js';
import { cellText, glance } from './glance.js';
import { lengthIn } from './length.js';
import { timesIn } from './time.js';
import { labelOf } from './words.js';

const cellsOf = (grid, rows, c) => rows.map(r => grid.rows[r][c]).filter(v => glance(v) > 0).map(cellText);
const isBoth = x => x.times.length + x.spans.length * 2 === 2;
// labels: 아는 말이 드물어 머리글로 치지 못한 줄. 아는 말이 있는 칸은 짐작하지 않는다
export function guessCols(grid, start, end, labels = []) {
  const rows = sampleOf(start, end);
  const wide = Math.min(60, Math.max(0, ...rows.map(r => grid.rows[r].length)));
  const cols = Array.from({ length: wide }, (_, c) => ({ c, role: labelOf(labels[c] ?? '')?.role ?? '', group: '', nth: 0, unit: '', label: labels[c] ?? '', day: null, week: '', who: '', dept: '', guess: true, s: statOf(grid, rows, c) }));
  const least = Math.max(2, rows.length * 0.2);
  const free = test => cols.filter(x => !x.role && x.s.n >= least && test(x.s));
  const take = (role, test) => {
    const [first] = [...cols.filter(x => x.role === role), ...free(test)];
    first && (first.role = role);
    return first;
  };
  const at = take('at', s => most(s, 'at'));
  const day = at ?? take('date', s => most(s, 'date') || (s.nums.length > 2 && s.nums.length > s.n * 0.8 && s.nums.every(n => n > 36526 && n < 73051)));
  day ?? take('date', s => s.nums.length === s.n && s.n > 4 && s.nums.every(n => n > 0 && n < 32 && Number.isInteger(n)) && s.nums.filter((n, i) => i && n - s.nums[i - 1] === 1).length > s.n * 0.5);
  take('name', s => most(s, 'name', 0.6)) ?? cols.filter(x => !x.role && x.s.n && x.s.name === x.s.n).slice(0, 1).forEach(x => (x.role = 'name')); // 사람마다 한 번만 적은 이름
  take('week', s => most(s, 'week'));
  const isPair = x => cellsOf(grid, rows, x.c).every(v => isBoth(timesIn(v, true))); // '09:00~18:00', '출근 09:00 퇴근 18:00', '09:00 18:00'
  cols.filter(x => !x.role && x.s.n >= least && (most(x.s, 'span', 0.5) || isPair(x))).slice(0, 1).forEach(x => (x.role = 'range'));
  const times = free(s => most(s, 'time', 0.5) || (s.nums.length > 2 && s.nums.length > s.n * 0.6 && s.nums.every(n => n >= 100 && n < 3000 && n % 100 < 60) && s.values.size > 4));
  if (!cols.some(x => x.role === 'range')) {
    if (at || times.length === 1) {
      times.length === 1 && !at && (times[0].role = 'time');
      const mode = take('mode', s => most(s, 'mode'));
      const after = Math.max(...cols.filter(x => x.role === 'at' || x.role === 'time').map(x => x.c), -1);
      mode ?? cols.filter(x => x.c > after && !x.role && x.s.n > rows.length * 0.9 && x.s.small === x.s.n && x.s.values.size > 1 && x.s.values.size < 8).slice(0, 1).forEach(x => (x.role = 'mode'));
    }
    else {
      times.forEach((x, i) => (Object.assign(x, i < 2 || times.length === 4 ? { role: i % 2 ? 'out' : 'in', nth: times.length === 4 ? Math.floor(i / 2) + 1 : 0 } : { role: 'break' })));
      times.length === 3 && isWhole(grid, rows, times) && (times[2].role = 'told');
    }
  }
  const last = Math.max(-1, ...cols.filter(x => ['out', 'range'].includes(x.role)).map(x => x.c));
  const rests = last < 0 ? [] : cols.filter(x => x.c > last && !x.role && x.s.nums.length >= least && x.s.nums.length > x.s.n * 0.7);
  rests.filter(x => x.s.nums.every(n => n === 0 || (n >= 10 && n <= 240 && n % 5 === 0) || (n > 0 && n <= 2))).slice(0, 1).forEach(x => Object.assign(x, { role: 'break', unit: x.s.nums.some(n => n >= 10) ? 'min' : x.s.nums.some(n => n > 0) ? 'hour' : '' }));
  // 번호는 이름 곁에서 이름마다 같은 수
  const isId = s => (s.num === s.n || /^[A-Z]{0,3}-?\d{2,}$/i.test([...s.values.keys()][0] ?? '')) && s.values.size < Math.max(2, s.n * 0.6) && s.n > 3 && !s.nums.includes(0) && s.nums.every(Number.isInteger);
  cols.some(x => x.role === 'id') || cols.filter(x => !x.role && !x.label && x.s.n >= least && isId(x.s)).slice(0, 1).forEach(x => (x.role = 'id')); // 이름표를 모르는 '체온' 은 번호가 아니다
  take('word', s => most(s, 'word', 0.5) || (s.text > 0 && s.text === s.n && s.n < rows.length * 0.5));
  take('dept', s => s.text === s.n && s.values.size < Math.max(3, s.n * 0.3));
  cols.forEach((x) => {
    x.money = x.s.nums.length > 1 && x.s.nums.length > x.s.n * 0.6 && x.s.nums.filter(n => Math.abs(n) >= 1000 && n % 10 === 0).length > x.s.nums.length * 0.8 && !x.role;
    x.unsure = ['in', 'out', 'break', 'told'].includes(x.role);
    delete x.s;
  });
  return cols;
}
// 셋째 시각이 둘째에서 첫째를 뺀 것인가
function isWhole(grid, rows, times) {
  const list = rows.map(r => times.map(x => lengthIn(grid.rows[r][x.c]))).filter(x => x.every(n => typeof n === 'number' && !Number.isNaN(n)));
  return list.length > 1 && list.filter(([a, b, n]) => Math.abs((b - a + 1440) % 1440 - n) <= 120).length > list.length * 0.6;
}
// 머리 없는 기록인가: 날짜나 이름이 있고 시각이 있다. 돈이 적힌 거래내역은 아니다
export const looksLikeRecord = cols => !cols.some(x => x.money) && cols.some(x => ['date', 'at', 'name'].includes(x.role)) && cols.some(x => ['in', 'range', 'time', 'at'].includes(x.role));
