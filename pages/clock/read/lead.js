// 이름과 날짜가 한 칸에 섞였거나, 이름표와 든 것이 어긋났거나, 성과 이름을 나누어 적은 표의 앞쪽 칸
import { flat } from '../../payslip/labels.js';
import { cellText, glance } from './glance.js';
import { dateIn } from './date.js';
import { nameLike } from './names.js';
import { most, sampleOf } from './stat.js';
import { timesIn } from './time.js';

const VALUED = new Set(['in', 'out', 'range', 'time', 'told', 'break', 'sum']);

// 머리글과 든 것이 다른 첫 칸: 옆으로 놓인 '날짜' 줄 아래의 이름들, 이름 줄과 날짜 줄이 한 칸에 번갈아 놓인 것
export function turned(grid, rows, { axis, cols }, stat) {
  if (axis) {
    const col = cols.some(x => x.role === 'name') ? null : cols.find(x => ['date', 'week', 'dom'].includes(x.role) && !x.day && !stat(x).date && most(stat(x), 'name', 0.5));
    col && (col.role = 'name');
    return;
  }
  const mixed = cols.find(x => ['name', 'date'].includes(x.role) && stat(x).name > 0 && stat(x).date > 0);
  const own = mixed && rows.filter(r => glance(grid.rows[r][mixed.c]) && cols.some(x => x !== mixed && glance(grid.rows[r][x.c]) === 3));
  if (own?.length) { // 시각이 적힌 줄에 든 쪽이 그 칸의 뜻이고, 나머지는 사이에 끼운 제목이다
    mixed.role = own.filter(r => dateIn(grid.rows[r][mixed.c], true)).length * 2 > own.length ? 'date' : 'name';
  }
}
// '12/1 김보기' 처럼 날짜 뒤에 이름을 이어 적은 칸. 이름은 없는 칸을 하나 만들어 옮긴다
export function behindDates(grid, { axis, start, end, cols }) {
  const date = cols.find(x => x.role === 'date');
  if (axis || !date || cols.some(x => ['name', 'id'].includes(x.role) || x.who)) {
    return;
  }
  const nameAt = (r) => {
    const v = grid.rows[r]?.[date.c];
    const { rest } = (typeof v === 'string' && v.length < 40 && dateIn(v, true)) || {};
    return rest && nameLike(rest) ? rest : '';
  };
  const rows = sampleOf(start, end).filter(r => glance(grid.rows[r]?.[date.c]));
  if (!rows.length || rows.filter(nameAt).length < rows.length * 0.6) {
    return;
  }
  const c = Math.max(...cols.map(x => x.c), ...rows.map(r => grid.rows[r].length)) + 1;
  for (let r = start; r <= end; r += 1) {
    grid.rows[r] = Object.assign([...grid.rows[r]], { [c]: nameAt(r) });
  }
  cols.push({ ...date, c, role: 'name', label: '' });
}

// '오픈 | 출근 | 퇴근 | 마감 | 출근 | 퇴근' 의 '오픈' 과 '마감', '오전 근무자 | 시간 | 오후 근무자 | 시간' 에는 그때 일한 사람의 이름이 들었다. '시간 | 오전 담당 | 시간 | 오후 담당' 처럼 뒤에 오기도 한다
export function shiftNames(grid, cols, start, end) {
  const rows = sampleOf(start, end);
  const mostly = (x, test) => {
    const list = rows.map(r => cellText(grid.rows[r]?.[x.c])).filter(Boolean);
    return list.length > 0 && list.filter(test).length > list.length * 0.7;
  };
  const told = cols.some(x => ['in', 'out', 'range'].includes(x.role) && x.group !== 'plan') ? [] : cols.filter(x => ['time', 'told', 'shift'].includes(x.role));
  told.length > 1 && told.forEach(x => mostly(x, v => timesIn(v).spans.length > 0) && (x.role = 'range')); // '근무시간' 칸이 되풀이되고 '09:00~18:00' 이 든 것
  if (cols.some(x => x.who || x.day || x.role === 'id')) {
    return;
  }
  const starts = cols.map((x, i) => (['in', 'range'].includes(x.role) ? i : -1)).filter(i => i >= 0);
  const isName = x => x?.role === 'name' || (x?.label && ['', 'sum', 'shift'].includes(x.role) && mostly(x, nameLike));
  const [before, after] = [starts.map(i => cols[i - 1]), starts.map(i => cols.slice(i).find(x => !VALUED.has(x.role)))];
  const heads = [before, after].find(list => list.every(isName) && new Set(list).size > 1 && new Set(list).size === starts.length && cols.every(x => x.role !== 'name' || list.includes(x)));
  heads?.forEach(x => Object.assign(x, { role: 'name', nth: 0, group: '', isLast: heads === after }));
}

// 성과 이름이 다른 칸인 것: '성 | 이름', 'Last Name | First Name'. 이름 칸에 이어 붙인다
export function surnames(grid, { start, end, cols }, stat) {
  const [last, first] = [/^(?:성|성씨|lastname|surname|familyname)$/, /^(?:이름|명|firstname|givenname)$/].map(shape => cols.find(x => shape.test(flat(x.label).toLowerCase())));
  if (!last || !first || !stat(last).n) {
    return;
  }
  for (let r = start; r <= end; r += 1) {
    const [a, b] = [last, first].map(x => cellText(grid.rows[r][x.c]));
    if (a && b) {
      grid.rows[r] = [...grid.rows[r]];
      grid.rows[r][first.c] = /[가-힣]/.test(a) ? `${a}${b}` : `${b} ${a}`;
    }
  }
  last.role = 'skip';
  first.role = 'name';
}
