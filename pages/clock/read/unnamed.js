// 이름표가 없거나 모르는 말인 칸을 든 것과 놓인 자리로 안다
import { flat } from '../../payslip/labels.js';
import { dateIn } from './date.js';
import { cellText } from './glance.js';
import { lengthIn } from './length.js';
import { isTied, most, nearly } from './stat.js';
import { wordOf } from './words.js';

// 시각이 든 칸이 잇따른 것: '1회 | 2회 | 3회 | 4회', '기록1 | 기록2 | 기록3', '시각 | | | |', '근무시간 | '
const NTH = /\d{1,2}(?:차|회|번째?|회차)?$/;
const stem = x => flat(x.label).replace(NTH, '');
function middle(s) {
  const list = [...s.values.keys()].map(lengthIn).filter(n => typeof n === 'number' && !Number.isNaN(n)).sort((a, b) => a - b);
  return list[Math.floor(list.length / 2)] ?? 0;
}
function runOf(cols, i, isTimed) {
  const x = cols[i];
  if (!x.label || !['', 'range', 'time', 'told', 'shift'].includes(x.role) || !isTimed(x)) {
    return [];
  }
  const alike = x.role ? [] : cols.filter(y => !y.role && NTH.test(flat(y.label)) && stem(y) === stem(x) && isTimed(y));
  const end = cols.findIndex((y, k) => k > i && (y.label || y.role || !isTimed(y)));
  return alike.length > 2 ? alike : [x, ...cols.slice(i + 1, end < 0 ? cols.length : end)];
}
export function listed(cols, stat) {
  if (cols.some(x => x.day || x.who || ['in', 'out'].includes(x.role))) {
    return;
  }
  const isTimed = x => stat(x).n > 0 && most(stat(x), 'time');
  const run = cols.map((x, i) => runOf(cols, i, isTimed)).reduce((a, b) => (b.length > a.length ? b : a), []);
  const [a, b] = run.map(x => middle(stat(x)));
  const isSpan = (a < b || a > 720) && Math.max(a, b) < 1800 && cols.some(x => ['date', 'dom', 'week'].includes(x.role)); // '근무시간 | ' 은 일한 시간과 연장 시간일 수도 있다
  if (run.length > 2 || (run.length > 1 && (isSpan || !['told', 'shift'].includes(run[0].role)))) {
    const isOdd = !run[0].role && !run[0].group;
    run.forEach((x, i) => Object.assign(x, { role: run.length > 2 ? 'time' : ['in', 'out'][i], group: '', unsure: isOdd && run.length < 3 }));
    return;
  }
  if (cols.some(x => x.role === 'range')) {
    return;
  }
  const times = cols.filter(x => (x.role === 'time' || (!x.role && (x.nth || !x.label || /^\d{1,2}$/.test(x.label)))) && isTimed(x));
  const twin = cols.findIndex((x, i) => ['time', 'told'].includes(x.role) && [x, cols[i + 1]].every(y => y?.role === x.role && y.label === x.label && isTimed(y)));
  if (twin >= 0 && times.length < 3 && cols[twin + 1].c === cols[twin].c + 1) { // '근무시간' 하나를 두 칸에 걸쳐 적고 아래에 처음과 끝을 나누어 적은 것
    [cols[twin].role, cols[twin + 1].role] = ['in', 'out'];
    return;
  }
  if (times.length > 2 && (times.filter(x => x.nth).length > 2 || times.some(x => x.role === 'time'))) {
    times.forEach(x => (x.role = 'time'));
  }
}

// '12.01', '12.02' 처럼 점으로 적어 수로 보이는 날짜. 하루씩 늘어난다
function isDotted({ n, num, values }) {
  const days = [...values.keys()].map(v => dateIn(String(v), true));
  const steps = days.slice(1).map((x, i) => (x && days[i] ? (x.m - days[i].m) * 31 + x.d - days[i].d : 0));
  return num === n && steps.length > 0 && days.every(x => x?.m && x.d) && steps.filter(x => x > 0 && x < 8).length > steps.length * 0.8;
}
// 옆으로 이름이 놓인 표의 왼쪽에 하나씩 늘어나는 1부터 31까지의 수
const isCounted = ({ n, small, nums }) => n > 1 && nums.length === n && small >= 0 && nums.every((x, i) => Number.isInteger(x) && x > 0 && x < 32 && (!i || x > nums[i - 1] || (nums[i - 1] > 27 && x < 4)));
// 이름표가 없는 칸: 이름인지, 날짜인지, 출근과 퇴근 줄을 가르는 칸인지 든 것으로 안다
export function fillUnnamed(grid, block, stat) {
  const { cols } = block;
  const blank = cols.filter(x => !x.role && !x.day && !x.week && !x.who);
  const lacks = role => !cols.some(x => x.role === role) && !block.shared?.some(x => x.role === role);
  const isCross = block.axis || cols.some(x => x.who);
  const whom = lacks('name') && !cols.some(x => x.who) && cols.find(x => ['sum', 'word', 'skip', 'rank', 'line', 'mode', 'shift'].includes(x.role) && !x.day && stat(x).values.size > 1 && most(stat(x), 'name', 0.8)); // '인원', '구분' 칸에 이름이 든 것
  whom && (whom.role = 'name');
  // '날짜 | 1 | 2 | 3' 아래로 '출근', '퇴근' 이 놓인 표의 첫 칸은 날짜가 아니라 줄의 이름표다
  const first = block.axis && lacks('line') && cols.find(x => x.role && !x.day && !x.week && most(stat(x), 'line'));
  first && (first.role = 'line');
  for (const col of blank) {
    const s = stat(col);
    if (!s.n) {
      continue;
    }
    if (isCross && lacks('line') && most(s, 'line')) {
      col.role = 'line';
    }
    else if (!block.axis && lacks('date') && (most(s, 'date') || isDotted(s) || (s.nums.length > 2 && s.nums.every(n => n > 36526 && n < 73051)))) {
      col.role = 'date';
    }
    else if (cols.some(x => x.who) && lacks('date') && lacks('dom') && isCounted(s)) {
      col.role = 'date';
    }
    else if (lacks('at') && !cols.some(x => ['in', 'out', 'range', 'time'].includes(x.role)) && most(s, 'at')) {
      col.role = 'at';
    }
    else if (lacks('week') && !block.axis && most(s, 'week')) {
      col.role = 'week';
    }
    else if (lacks('name') && !cols.some(x => x.who) && most(s, 'name', 0.5) && cols.every(x => x.role !== 'id' || isTied(grid, block, x.c, col.c))) {
      col.role = 'name';
    }
    else if (most(s, 'word') && !most(s, 'time')) {
      col.role = 'word';
    }
    else if (!isCross && s.text > 0 && s.text >= s.n * 0.5) { // 모르는 이름표의 글. 아는 말(연차, 결근)만 읽는다
      col.role = 'other';
    }
    col.guess = Boolean(col.role);
  }
  // 말이 곧 이름표인 칸: '결근' 아래에 1, '연차(일)' 아래에 0.5
  isCross || cols.forEach((x) => {
    const name = cellText(x.label).split(' ').pop().replace(/[([].*$/, '');
    ['sum', 'word', 'other', 'skip'].includes(x.role) && ['off', 'away'].includes(wordOf(name)) && !most(stat(x), 'time') && !most(stat(x), 'word') && Object.assign(x, { role: 'flag', name });
  });
  // 요일만 아래로 놓인 주간표의 '요일' 칸, 날짜 칸이 없고 '구분' 에 날짜가 든 것
  const odd = lacks('date') && cols.find(x => ['word', 'line', 'no', 'skip', 'shift', 'name'].includes(x.role) && most(stat(x), 'date', 0.7));
  !block.axis && odd && (odd.role = 'date');
}

// 이름 칸도 사번 칸도 없을 때 '번호' 나 '카드번호' 가 사람의 번호인가. 줄 번호나 그날의 차례는 아니라야 한다
const CODE = /^[A-Za-z]{0,4}-?\d{1,10}$/;
export function codeColumn(grid, { cols, start, end }, stat) {
  const date = cols.find(x => ['date', 'at'].includes(x.role)) ?? cols.find(x => x.role === 'time' && nearly(stat(x), v => v.length > 11 && Boolean(dateIn(v))));
  if (!date || cols.some(x => x.who || x.day || ['name', 'id'].includes(x.role))) {
    return;
  }
  const isPunch = cols.some(x => ['time', 'at'].includes(x.role));
  const isCode = (x) => {
    const { n, values } = stat(x);
    if (n < 4 || values.size < 2 || values.size > n * 0.7 || !nearly(stat(x), v => CODE.test(v) && (x.role === 'no' || v.length > 2))) {
      return false;
    }
    const pairs = new Map();
    let day = '';
    for (let r = start; r <= Math.min(end, start + 800); r++) {
      const v = cellText(grid.rows[r][x.c]);
      day = cellText(grid.rows[r][date.c]).replace(/\s+(?:(?:오전|오후|[AP]M)\s*)?\d{1,2}:?\d\d.*$/i, '') || day;
      v && pairs.set(`${day} ${v}`, (pairs.get(`${day} ${v}`) ?? 0) + 1);
    }
    const days = new Set([...pairs.keys()].map(k => k.slice(0, k.lastIndexOf(' '))));
    return isPunch ? [...pairs.values()].filter(k => k > 1).length > pairs.size * 0.4 : pairs.size > days.size * 1.5;
  };
  const found = cols.find(x => x.role === 'no' && isCode(x)) ?? cols.find(x => ['', 'other'].includes(x.role) && isCode(x));
  found && Object.assign(found, { role: 'id', unsure: found.role !== 'no' });
}

// 시각이 들었는데 이름표를 모르는 칸들. 차례로 짐작하고 묻는다
export function unknownTimes({ axis, cols }, stat) {
  if (axis || cols.some(x => x.who || ['range', 'time', 'at'].includes(x.role))) {
    return;
  }
  const isTimed = x => most(stat(x), 'time') && stat(x).n > 1;
  cols.some(x => ['out', 'back'].includes(x.role)) || cols.forEach(x => x.role === 'away' && flat(x.label) === '나감' && (x.role = 'out')); // 돌아온 칸이 없으면 외출이 아니라 퇴근이다
  const [come, leave] = ['in', 'out'].map(side => cols.filter(x => x.role === side && x.group !== 'plan'));
  if (come.length || leave.length) { // 한쪽만 알면 그 곁의 것이 나머지다: '접속시간 | 종료시간'
    const [side, known] = come.length ? ['out', come[0]] : ['in', leave[0]];
    const near = come.length && leave.length ? undefined : cols.filter(x => ['', 'other', 'word'].includes(x.role) && !x.group && (side === 'out' ? x.c > known.c : x.c < known.c) && isTimed(x)).sort((a, b) => Math.abs(a.c - known.c) - Math.abs(b.c - known.c))[0];
    near && Object.assign(near, { role: side, group: known.group, nth: known.nth, unsure: !flat(near.label).startsWith('출석') });
    return;
  }
  const list = cols.filter(x => ['', 'other', 'told'].includes(x.role) && isTimed(x));
  const roles = { 1: ['time'], 2: ['in', 'out'], 3: ['in', 'out', 'told'], 4: ['in', 'out', 'in', 'out'] }[list.length] ?? [];
  cols.some(x => ['date', 'week', 'dom', 'name', 'id'].includes(x.role)) && list.forEach((x, i) => roles[i] && Object.assign(x, { role: roles[i], nth: list.length === 4 ? Math.floor(i / 2) + 1 : 0, unsure: true }));
}

// '오전 출근 | 오후 퇴근' 은 두 쌍이 아니라 한 쌍이다
export function sameTurn({ axis, cols }) {
  const [a, b] = ['in', 'out'].map(side => [...new Set(cols.filter(x => x.role === side).map(x => x.nth))]);
  axis || cols.some(x => x.who) || a.length !== 1 || b.length !== 1 || a[0] === b[0] || cols.forEach(x => ['in', 'out'].includes(x.role) && (x.nth = 0));
}
