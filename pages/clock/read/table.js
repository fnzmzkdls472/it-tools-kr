// 시트에서 표를 찾고 칸마다 무엇인지 정한다. 머리 한 줄, 여러 줄, 날짜나 이름이 옆으로 놓인 것, 옆으로 나란한 것을 한 길로 본다
import { flat } from '../../payslip/labels.js';
import { cellText, glance, isBlank } from './glance.js';
import { headsOf, isGhost } from './grid.js';
import { shiftNames } from './lead.js';
import { nameLike, nameOf } from './names.js';
import { ANCHOR, PAIR, TIMED, VALUE, lastRow, segmentsOf } from './segments.js';
import { isSum } from './total.js';
import { isOffice, whoIn } from './who.js';
import { bandOf, labelOf, unitIn } from './words.js';

// 아무도 없는 날의 머리글 바로 아래에 다음 날의 머리글이 오기도 한다. 두 줄에 걸쳐 합친 칸은 되풀이된 것이 아니다
const isAgain = (grid, heads, { r, hits, axis }) => hits.length > 1 && !axis.length && hits.every(x => !isGhost(grid, r, x.c)) && heads.some(x => x.hits.length === hits.length && x.hits.every((y, i) => y.c === hits[i].c && y.text === hits[i].text));
// 머리인 줄이 잇따르면 한 묶음이다. 사이에 빈 줄이나 짧은 줄 하나쯤은 끼어도 된다
function clustersOf(grid) {
  const list = [];
  for (const head of headsOf(grid)) {
    const last = list[list.length - 1];
    const isName = c => last?.heads.some(x => x.hits.some(y => y.c === c && y.role === 'name'));
    const isDate = c => last?.heads.some(x => x.hits.some(y => y.c === c && ['date', 'at'].includes(y.role)));
    if (head.bare?.every(isName) || (head.axis.length && head.axis.length < 3 && head.axis.every(x => isDate(x.c)))) { // 이름만 적힌 줄은 머리가 아니라 안 나온 사람들이고, '날짜' 아래의 날짜 하나는 기록이다
      continue;
    }
    const gap = last ? head.r - last.bottom : 9;
    if ((head.units || head.isUnder) && gap > 1) {
      continue;
    }
    const between = gap === 2 && grid.rows[head.r - 1];
    const isOwner = between && last.heads.some(x => x.hits.some(y => y.role === 'name' && nameLike(between[y.c]))); // '성명 | 부서' 아래에 '김보기 | 홀' 을 적은 것은 다음 표의 주인이다
    const joined = gap === 1 || (between && !isOwner && (isBlank(between) || !between.some(v => glance(v) > 1)));
    // 요일이나 날짜 줄이 두 번째로 나오거나 같은 머리글이 되풀이되면 새 묶음이다
    if (joined && !isAgain(grid, last.heads, head) && !(head.axis.length && last.heads.some(x => x.axis.length && differs(x.axis, head.axis)))) {
      last.heads.push(head);
      last.bottom = head.r;
    }
    else {
      list.push({ top: head.r, bottom: head.r, heads: [head] });
    }
  }
  return list;
}
function differs(a, b) {
  return a.some(x => b.some(y => y.c === x.c && y.day.d !== x.day.d));
}

const NAMED = /..(?:표|부|대장|현황|카드|일지)$/; // '근무표' 는 '실제' 곁에서는 예정이고 홀로는 표의 이름이다
const EDGES = ['in', 'out', 'range', 'start', 'stop'];
const PIVOT = /^\s*(?:열\s?레이블|column\s?labels)\s*$/i; // 피벗 표의 맨 윗줄: '최소값 : 시각 | 열 레이블'
const isSaid = v => Boolean(labelOf(v) || bandOf(v).group || bandOf(v).nth); // 이름표이거나 '예정', '오전' 처럼 아래를 묶는 말
// 머리 바로 위의 묶음 줄: '평일근무시간 | 휴일근무시간', '예정 | 실제', '김보기 | | 이하늘 |'. 제목이나 결재 칸은 아니다
function bandsOf(grid, cluster, floor) {
  const list = [];
  const lead = grid.rows[cluster.top].findIndex(v => glance(v));
  for (let r = cluster.top - 1; r > floor && r > cluster.top - 4; r -= 1) {
    const row = grid.rows[r];
    if (isBlank(row) || row.some(v => glance(v) > 2 || PIVOT.test(v))) {
      break;
    }
    const spots = row.map((v, c) => ({ v, c })).filter(({ v, c }) => glance(v) === 1 && !isGhost(grid, r, c));
    if (spots.filter(({ v }) => isOffice(v)).length > 1) { // '작성 | 검토 | 승인' 은 결재 칸이다
      break;
    }
    const isTitle = x => Boolean(x && isSaid(x.v));
    const isOwner = ({ v }, i) => ['name', 'id', 'dept', 'rank'].includes(labelOf(v)?.role) && !isTitle(spots[i + 1]); // '직원 | | 실제 | | 예정' 의 직원은 칸 이름이다
    if (spots.some(isOwner) && spots.filter(({ v }) => nameLike(v)).length < 2) { // '이름 | 김보기 | 부서 | 홀' 은 이 표의 주인이다
      break;
    }
    const under = spots.map(({ c }) => labelOf(grid.rows[cluster.top][c])?.role ?? '');
    const isDates = ['at', 'date', 'dom', 'week'].includes(labelOf(spots[0].v)?.role); // '일시 | 김보기 | | 이하늘' 은 주인이 아니라 머리글의 윗줄이다
    if (!isDates && spots.length > 1 && spots.length < 4 && !spots.every(isTitle) && !TIMED.has(under[0]) && (under[0] ? spots[0].c <= lead && !under.includes(under[0], 1) : spots[0].c < lead)) { // '날짜 | 요일' 위의 '김보기 | 목공' 도 주인이다. 나란한 표라면 이름마다 '날짜' 위에 있다
      break;
    }
    const known = spots.filter(({ v, c }, i) => {
      const band = bandOf(v);
      if (NAMED.test(flat(v)) && !spots.some(x => x.v !== v && bandOf(x.v).group)) {
        return false;
      }
      const until = spots[i + 1]?.c ?? row.length;
      const isOver = () => cluster.heads.some(x => grid.rows[x.r].slice(c, until).some(y => glance(y))); // 표의 오른쪽 바깥에 적은 이름은 묶음이 아니라 제목이다
      return band.group || band.nth || (nameLike(v) && isOver()) || ['shift', 'break', 'in', 'out', 'gone', 'away'].includes(labelOf(v)?.role);
    });
    const isWhole = known.length === 1 && nameLike(known[0].v); // 이름이 하나뿐이면 어느 칸의 것이 아니라 표의 주인이거나 적은 사람이다
    if (!known.length || isWhole || (spots.length === 1 && spots[0].c <= lead)) {
      break;
    }
    list.unshift(r);
  }
  return list;
}

// 한 칸의 머리를 위에서 아래로 이어 읽는다
function columnOf(grid, cluster, c, uppers) {
  const col = { c, role: '', group: '', nth: 0, unit: '', label: '', day: null, week: '', who: '', dept: '' };
  const said = [];
  let upper = null;
  for (const { row, r, head } of uppers) {
    const v = row[c];
    if (!glance(v)) {
      continue;
    }
    const day = head?.days.get(c);
    const week = head?.weekdays.get(c);
    if (day || week) {
      col.day = !day ? col.day : !col.day || (day.y && !col.day.y) || (day.m && !col.day.m) ? { ...day, w: day.w || col.day?.w || '' } : col.day;
      col.week ||= week ?? '';
      continue;
    }
    const text = cellText(v);
    said.includes(text) || said.push(text);
    if (head?.units) {
      col.unit = unitIn(v) || col.unit;
      continue;
    }
    const band = bandOf(v);
    const own = labelOf(v);
    const label = (upper || head?.isUnder) && band.group && own?.role === 'skip' ? null : own; // '출근' 아래의 '단말' 은 기기 이름이 아니라 찍힌 시각이다
    if (label && !(head && head.days.size && head.days.has(c))) {
      const role = upper?.role === 'sum' && !isSum(upper.text) && ['told', 'time'].includes(label.role) ? 'sum' : joined(upper?.role, label.role); // '연장근로' 아래의 '시간' 은 그날 일한 시간이 아니다
      Object.assign(col, { role, group: label.group || band.group || col.group, nth: label.nth || band.nth || col.nth, unit: label.unit || col.unit, ahead: label.ahead, r });
      upper = { ...label, r };
    }
    else {
      upper && !label && !band.group && !band.nth && spans(grid, upper.r, c) && Object.assign(col, { role: '', group: '', nth: 0 }); // '사원' 아래의 '부서코드' 는 이름이 아니다
      col.group ||= band.group;
      col.nth ||= band.nth;
      col.over = Boolean(band.group); // 이름표 윗줄에 따로 적은 '예정', '실제'
      !band.group && !band.nth && nameLike(v) && Object.assign(col, { who: whoIn(v)?.name ?? nameOf(v), tag: whoIn(v), from: r });
      !col.who && !band.group && !band.nth && (col.other = text);
    }
  }
  col.label = said.join(' ');
  return col;
}
// 합치지 않고 앞 칸에만 적은 윗줄을 뒤 칸까지 잇는다: '근무 | | 휴게시간 |' 아래의 '시작 | 종료 | 시작 | 종료'
function carried(row, below) {
  const filled = [...row];
  const roleAt = c => labelOf(below[c])?.role;
  for (let c = 1; c < below.length; c += 1) {
    if (!glance(filled[c]) && isSaid(filled[c - 1]) && ['stop', 'out'].includes(roleAt(c)) && ['start', 'in'].includes(roleAt(c - 1))) {
      filled[c] = filled[c - 1];
    }
  }
  return filled;
}
// 옆으로 합친 칸인가
function spans(grid, r, c) {
  return isGhost(grid, r, c) ? grid.rows[r][c - 1] === grid.rows[r][c] : isGhost(grid, r, c + 1) && grid.rows[r][c + 1] === grid.rows[r][c];
}
// '휴게' 아래의 '시작', '퇴근' 아래의 '일자' 처럼 윗줄과 합쳐야 뜻이 되는 것
function joined(above, role) {
  const pair = { break: { start: 'restin', stop: 'restout', in: 'restin', out: 'restout' }, gone: { start: 'away', stop: 'back', in: 'away', out: 'back' }, away: { start: 'away', stop: 'back', in: 'away' }, in: { time: 'in', at: 'in' }, out: { time: 'out', at: 'out', date: 'dateout', dom: 'dateout' } }[above];
  return pair?.[role] ?? role;
}

// 칸이 비어 있으면 왼쪽 것을 쓴다(합치지 않고 그냥 비워 둔 윗줄). 바로 아래에 출근과 퇴근이 되풀이될 때만
function spread(cols, key) {
  let last = '';
  const isValue = col => VALUE.has(col.role) || TIMED.has(col.role);
  for (const col of cols) {
    if (col[key]) {
      last = col[key];
    }
    else if (last && isValue(col) && !col.alone) {
      col[key] = last;
    }
    else if (!isValue(col) && col.role !== 'sum' && col.label) {
      last = '';
    }
  }
}

// 시트의 표들. 표 하나는 { top, start, end, left, right, cols, axis, titles }
export function blocksOf(grid) {
  const clusters = clustersOf(grid);
  const blocks = [];
  let floor = -1; // 앞 표의 마지막 기록 줄
  let weekly = null; // 달력 모양: 요일 줄은 맨 위에 한 번만 있다
  clusters.forEach((cluster, k) => {
    const bands = bandsOf(grid, cluster, floor);
    const uppers = [...bands.map(r => ({ r, row: grid.rows[r], head: null })), ...cluster.heads.map(head => ({ r: head.r, row: grid.rows[head.r], head: { ...head, days: new Map(head.axis.map(x => [x.c, x.day])), weekdays: new Map(head.weeks.map(x => [x.c, x.w])) } }))];
    uppers.slice(0, -1).forEach((x, i) => x.head?.days.size || x.head?.weekdays.size || (x.row = carried(x.row, uppers[i + 1].row))); // 날짜는 spreadDays 가 잇는다
    const wide = Math.min(400, Math.max(...uppers.map(x => x.row.length), ...grid.rows.slice(cluster.bottom + 1, cluster.bottom + 12).map(x => x.length)));
    const cols = Array.from({ length: wide }, (_, c) => columnOf(grid, cluster, c, uppers));
    cols.forEach((x, i) => { // 합치지 않은 '출근 | | 퇴근 |' 아래의 '예정 | 실제'
      const last = cols[i - 1];
      !x.role && !x.who && (x.group || x.nth) && TIMED.has(last?.role) && (last.group || last.nth) && Object.assign(x, { role: last.role, r: last.r });
    });
    // 출근이나 퇴근과 한 줄에 놓인 것은 이름이 아니라 모르는 이름표다: '전송', '정산'
    const timed = cols.filter(x => TIMED.has(x.role));
    const edged = timed.filter(x => x.role !== 'at'); // '일시 | 김보기 | | 이하늘' 의 일시는 날짜다. 출근과 퇴근은 그 아랫줄에 있다
    const rows = new Set((edged.length ? edged : timed).map(x => x.r));
    cols.forEach(x => x.who && rows.has(x.from) && Object.assign(x, { who: '', other: x.who }));
    const twice = role => cols.filter(x => x.role === role && !x.group && !x.nth).length > 1;
    if (EDGES.some(twice) || cols.some(x => x.who)) {
      spread(cols, 'who');
      cols.some(x => x.who) || spread(cols, 'nth');
    }
    ['in', 'out', 'start', 'stop'].some(role => cols.some(x => x.role === role && x.group)) && (bands.length || cols.some(x => x.over)) && spread(cols, 'group');
    cols.some(x => x.role === 'name') && cols.forEach(x => (x.who = '')); // 이름 칸이 따로 있으면 옆으로 놓인 것은 이름이 아니다
    // 출근과 퇴근 칸 곁의 '일시' 는 날짜 칸이 따로 없으면 날짜다. 반 달씩 나란한 표에는 그것이 둘이다
    ['in', 'out', 'start', 'stop'].some(role => cols.some(x => x.role === role)) && !cols.some(x => ['date', 'dom'].includes(x.role)) && cols.forEach(x => x.role === 'at' && !x.who && (x.role = 'date'));
    const axis = cols.some(x => x.day || x.week);
    if (axis && cols.some(x => x.week) && !cols.some(x => x.day)) {
      weekly = cols;
    }
    else if (axis && weekly && !cols.some(x => x.week)) {
      cols.forEach(x => x.day && (x.week = x.day.w || weekly[x.c]?.week || ''));
    }
    axis && spreadDays(cols);
    const top = bands[0] ?? cluster.top;
    const next = clusters[k + 1]?.top ?? grid.tall;
    const start = cluster.bottom + 1;
    const end = lastRow(grid, start, next, cols);
    const isHollow = x => !x.label && !x.day && !grid.rows.slice(start, end + 1).some(row => glance(row[x.c]));
    shiftNames(grid, cols, start, end);
    const goesWith = (a, b) => { // 두 칸이 같은 줄마다 차 있으면 사이에 빈칸이 있어도 한 표다
      const filled = grid.rows.slice(start, end + 1).map(row => [a, b].map(x => glance(row[x.c]) > 0)).filter(x => x[0] || x[1]);
      return filled.filter(x => x[0] && x[1]).length > filled.length * 0.8;
    };
    const parts = segmentsOf(cols, isHollow, goesWith);
    for (const [left, right] of parts) {
      const mine = cols.slice(left, right + 1);
      const names = [...new Set(mine.map(x => x.who).filter(Boolean))];
      const owner = parts.length > 1 && names.length === 1 && mine.some(x => ['date', 'dom', 'week'].includes(x.role)) ? names[0] : ''; // 옆으로 나란한 표마다 위에 적힌 이름
      owner && mine.forEach(x => (x.who = ''));
      blocks.push({ owner, beside: parts.length > 1, top, head: cluster.top, start, end, floor, left, right, cols: mine, shared: left > cols.findIndex(x => x.role) ? cols.slice(0, left).filter(x => ANCHOR.has(x.role)) : [], axis, segment: left > 0 });
    }
    floor = end;
  });
  return blocks;
}
// 날짜를 두세 칸씩 합치지 않고 앞 칸에만 적은 것. 날짜가 늘 같은 칸마다 나오면 그 사이의 휴게도 그날의 것이다
function spreadDays(cols) {
  const spots = cols.map((x, i) => (x.day || x.week ? i : -1)).filter(i => i >= 0);
  const steps = new Set(spots.slice(1).map((x, i) => x - spots[i]));
  const step = steps.size === 1 ? [...steps][0] : 0;
  let last = null;
  cols.forEach((col, i) => {
    if (col.day || col.week) {
      last = { ...col, i };
    }
    else if (last && !col.who && (PAIR.has(col.role) || (VALUE.has(col.role) && i - last.i < step))) {
      Object.assign(col, { day: last.day, week: last.week });
    }
    else if (col.role && !VALUE.has(col.role)) {
      last = null;
    }
  });
}
