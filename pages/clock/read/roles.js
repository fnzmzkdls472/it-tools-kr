// 칸에 든 것을 보고 뜻을 바로잡는다. 이름표가 없거나, 있어도 뜻이 여럿인 칸('시간', '구분', '번호', '근무시간')이 많다
import { flat } from '../../payslip/labels.js';
import { cellText } from './glance.js';
import { behindDates, surnames, turned } from './lead.js';
import { isTied, most, nearly, sampleOf, statOf } from './stat.js';
import { isAside } from './total.js';
import { codeColumn, fillUnnamed, listed, sameTurn, unknownTimes } from './unnamed.js';
import { deducted, extraLength, restParts, tally, twoEach } from './tally.js';
import { cardIn } from './pairs.js';
import { isMethod, modeOf } from './modes.js';
import { isMore, unitIn, wordOf } from './words.js';

const isHours = s => s.nums.length > s.n * 0.6 && s.nums.filter(n => n <= 13 || n > 30).length > s.nums.length * 0.9 && s.nums.every(n => n < 100 || !Number.isInteger(n)); // '시간' 칸의 8, 7.5 는 찍은 때가 아니라 일한 시간이다
const isTold = s => most(s, 'time') || (s.nums.length > s.n * 0.6 && s.nums.filter(n => n >= 3.5 && n < 25).length > s.nums.length * 0.6);
const isSpanned = s => s.span > 0 && s.span >= (s.n - s.word) * 0.4; // 쉰 날이 많아도 나머지가 '0901-1752' 이면 구간이다
const NOON = /^\s*(?:오전|오후|[ap]\.?m\.?|午前|午後|上午|下午)\s*$/i;
const SAYING = /\d\s*(?::\s*\d\d|시)[^~\d]{0,8}(?:출근|퇴근)|(?:출근|퇴근)\D{0,4}\d{1,2}\s*(?::|시)|\d:\d\d\s*[~-]\s*\d{1,2}:\d\d/; // '08:57 출근 / 18:04 퇴근'
const HOLIDAY = /절$|날$|연휴|공휴일|휴무|휴일|기념일/;
const MISSED = /지각|조퇴|결근|late|early|absen/i;
const PLANNED = /일정|스케줄|시프트|편성|계획|예정|타임|시간표|근무조|교대|패턴/;

// 이름표가 있는 표의 칸을 바로잡는다
export function settleRoles(grid, block) {
  const rows = sampleOf(block.start, block.end).filter(r => (!block.axis || !cardIn(grid.rows[r])) && !isAside(grid.rows[r])); // 합계 줄은 칸의 뜻을 흐린다
  const { cols } = block;
  const stats = new Map();
  const stat = (col) => {
    stats.has(col.c) || stats.set(col.c, statOf(grid, rows, col.c));
    return stats.get(col.c);
  };
  const has = (...roles) => cols.some(x => roles.includes(x.role));
  const real = () => cols.some(x => ['in', 'out', 'range'].includes(x.role) && x.group !== 'plan' && !isMore(x));

  // 이름 칸이 비었고 날마다 한 줄이면 한 사람의 표다. 주인은 제목에서 찾는다
  const [day, whose] = [cols.find(x => ['date', 'dom'].includes(x.role)), cols.filter(x => ['name', 'id'].includes(x.role))];
  day && stat(day).n > 1 && stat(day).values.size > stat(day).n * 0.9 && whose.every(x => !stat(x).n) && whose.forEach(x => Object.assign(x, { own: x.role, role: 'skip' }));

  // 옆에 이름이 하나뿐인데 시각도 없고 다른 이름표가 많으면 사람마다 한 칸인 표가 아니다
  const lone = new Set(cols.map(x => x.who).filter(Boolean)).size === 1 ? cols.filter(x => x.who && !x.role) : [];
  cols.some(x => x.label && !x.who && !['date', 'dom', 'week', 'no', 'word'].includes(x.role)) && lone.forEach(x => most(stat(x), 'time', 0.3) || most(stat(x), 'span', 0.3) || Object.assign(x, { who: '', other: x.who }));

  cols.forEach((x, i) => x.role === 'told' && i > 1 && [1, 2].every(k => MISSED.test(flat(cols[i - k].label))) && (x.role = 'sum')); // 'Late | Early | Absence | Total' 의 Total 은 일한 시간이 아니라 늦고 빠진 시간이다
  cols.some(x => flat(x.label) === '입') && cols.forEach(x => ['입', '출'].includes(flat(x.label)) && (x.role = flat(x.label) === '입' ? 'in' : 'out')); // '출' 은 출근이지만 '입' 곁에서는 나간 것이다
  // '출퇴근' 칸에 '출근', 'OUT' 이 들었으면 시각이 아니라 상태다. '확인' 칸의 O 는 아니다
  const isSaid = x => most(stat(x), 'mode', 0.8) && [...stat(x).values.keys()].some(v => v.length > 1 && modeOf(v));
  cols.forEach(x => ['range', 'in', 'out', 'time', 'word', 'shift'].includes(x.role) && !x.day && !x.who && cols.some(y => y !== x && ['time', 'at', 'told'].includes(y.role)) && isSaid(x) && (x.role = 'mode'));
  const isCoded = x => stat(x).values.size > 1 && stat(x).values.size < 9 && nearly(stat(x), v => /^F?\d{1,2}$/i.test(v));
  has('time', 'at') && !has('in', 'out') && cols.forEach(x => x.role === 'word' && /상태|구분|유형/.test(flat(x.label)) && isCoded(x) && (x.role = 'mode')); // '근태상태' 에 1, 4
  // '출퇴근' 칸이 비었거나 'F1' 같은 부호뿐이고 시각은 딴 칸에 있는 것
  cols.forEach((x) => {
    const { n, time, span, at } = stat(x);
    if (x.role === 'range' && !x.group && !x.who && !x.day && !(time + span + at) && cols.some(y => ['time', 'at'].includes(y.role) && stat(y).n)) {
      x.role = n ? 'mode' : 'skip';
    }
  });
  // '날짜' 칸에 찍힌 때까지 든 것: '2026-12-01 08:57:12'
  has('at', 'time', 'in', 'out', 'range', 'start', 'stop') || block.axis || cols.forEach(x => x.role === 'date' && most(stat(x), 'at') && [...stat(x).values.keys()].some(v => !/\s0?0:00(?::00)?$/.test(v)) && (x.role = 'at'));
  // 시작과 종료는 출근과 퇴근이 따로 있으면 짜 둔 시각이다
  const soft = cols.filter(x => x.role === 'start' || x.role === 'stop');
  const isPlan = real();
  const lacks = side => !cols.some(x => [side, 'range'].includes(x.role) && x.group !== 'plan' && !isMore(x));
  const isHalf = has('start') !== has('stop') && lacks(has('start') ? 'in' : 'out'); // '첫 시각 | 끝 시각' 처럼 한쪽만 그렇게 적은 것
  soft.forEach((x) => {
    x.role = x.role === 'start' ? 'in' : 'out';
    x.group ||= isPlan && !isHalf && !isMore(x) ? 'plan' : '';
  });
  // '첫 출근 | 실퇴근' 처럼 한쪽에만 '실' 을 붙인 것은 두 가지 시각이 아니라 한 쌍이다
  const [ins, outs] = ['in', 'out'].map(k => new Set(cols.filter(x => x.role === k && x.group !== 'plan').map(x => x.group)));
  ins.size === 1 && outs.size === 1 && [...ins][0] !== [...outs][0] && cols.forEach(x => ['in', 'out'].includes(x.role) && x.group !== 'plan' && (x.group = ''));
  // '근무시간' 에 '09:00~18:00' 이 들었으면 구간이다
  for (const col of cols) {
    if (['told', 'time', 'shift', 'break', 'sum', ''].includes(col.role) && !col.day && !col.week && !col.who && isSpanned(stat(col))) {
      const isBeside = !col.role && cols.some(x => x.role === 'at' && most(stat(x), 'at')); // 찍힌 일시가 따로 있다
      if (col.role === 'break' || isBeside || (!col.role && !has('date') && most(stat(col), 'date'))) { // 이름표를 모르는 칸의 '12-10' 은 날짜다
        continue;
      }
      const planned = PLANNED.test(flat(col.label)) || (col.role === 'shift' && real());
      Object.assign(col, { role: 'range', group: col.group || (planned ? 'plan' : '') });
    }
  }
  cols.forEach(x => ['in', 'out'].includes(x.role) && !x.day && stat(x).date === stat(x).n && stat(x).n > 0 && (x.role = 'skip')); // '부터 | 까지' 에 날짜만 든 것
  if (!has('in', 'out', 'range', 'time', 'at') && !block.axis && !cols.some(x => x.who)) { // 시각 칸이 따로 없고 '내용' 칸의 글에 들어 있는 것
    const said = x => [...stat(x).values.keys()].filter(v => SAYING.test(v)).length;
    const best = cols.filter(x => ['', 'word', 'other', 'skip', 'shift'].includes(x.role)).sort((a, b) => said(b) - said(a))[0];
    best && said(best) >= stat(best).values.size * 0.5 && said(best) > 0 && Object.assign(best, { role: 'range', group: '' });
  }
  const paired = has('in', 'out', 'range');
  // '근무시간대' 는 출근과 퇴근 칸이 따로 있으면 짜 둔 시각이다
  has('in') && has('out') && isPlan && cols.forEach(x => x.role === 'range' && !x.group && !/출근|퇴근|출퇴|실제|기록/.test(flat(x.label)) && (x.group = 'plan'));
  for (const col of cols) {
    if (col.role === 'time' && (paired || (!has('mode') && isHours(stat(col))))) {
      col.role = 'told';
    }
    else if (col.role === 'shift' && paired && !col.day && isTold(stat(col))) { // '시작 | 종료 | 휴식 | 근무'
      col.role = 'told';
    }
    else if (['next', 'prev'].includes(col.role) && most(stat(col), 'time')) { // '익일퇴근' 에 표시가 아니라 시각이 든 것
      Object.assign(col, col.role === 'next' ? { role: 'out', ahead: 1 } : { role: 'in', ahead: -1 });
    }
    else if (col.role === 'at' && paired) {
      const { n, time } = stat(col);
      col.role = n > time && !has('date', 'dom') ? 'date' : 'skip'; // 출근과 퇴근 칸 곁의 '일시' 는 날짜 칸이 따로 없으면 날짜다
    }
    else if (col.role === 'gone' && most(stat(col), 'time') && has('back')) { // '외출시간' 이 길이가 아니라 나간 때인 것
      col.role = 'away';
    }
    else if (col.role === 'mode' && (block.axis || cols.some(x => x.who))) {
      col.role = 'line';
    }
    else if (col.role === 'mode' && paired) {
      col.role = 'word';
    }
    else if (col.role === 'told' && !paired && has('time', 'at') && most(stat(col), 'time')) {
      col.role = 'skip';
    }
  }
  surnames(grid, block, stat);
  turned(grid, rows, block, stat);
  dayParts(cols, stat);
  halves(cols, stat);
  listed(cols, stat);
  fillUnnamed(grid, block, stat);
  unknownTimes(block, stat);
  sameTurn(block);
  cols.some(x => x.role === 'break') && cols.forEach(x => !x.role && !x.day && !x.who && /^(?:아침|저녁|조식|석식|간식|야식|새참)(?:시간|식사)?$/.test(flat(x.label)) && !stat(x).text && (x.role = 'break')); // '점심 | 저녁' 에 60 과 30
  tally(grid, rows, block);
  restParts(grid, rows, block);
  extraLength(grid, rows, block);
  deducted(block, stat);
  twoEach(block, stat);
  behindDates(grid, block);
  const own = cols.find(x => ['in', 'out', 'range'].includes(x.role) && x.group !== 'plan' && !isMore(x));
  own && cols.forEach(x => ['in', 'out'].includes(x.role) && isMore(x) && (x.group = own.group)); // 연장 칸은 '실제 출근' 과도, '출근' 과도 한편이다
  modeColumn(block, stat);
  codeColumn(grid, block, stat);
  oneOf(cols, 'id', stat, (a, b) => isTied(grid, block, a, b));
  oneOf(cols, 'name', stat);
  cols.forEach(x => x.role === 'skip' && x.label && !x.day && !x.who && [...stat(x).values.keys()].some(v => ['off', 'away'].includes(wordOf(v))) && (x.role = 'other')); // 서명 칸에 적은 '연차'
  return stats;
}

// '년', '월', '일' 이 따로 있거나 '일' 에 날짜가 통째로 든 것
function dayParts(cols, stat) {
  const dom = cols.find(x => x.role === 'dom');
  if (!dom || cols.some(x => x.role === 'date')) {
    cols.forEach(x => ['dom', 'mon', 'year'].includes(x.role) && cols.some(y => y.role === 'date') && (x.role = 'skip'));
    return;
  }
  most(stat(dom), 'week') ? dom.role = 'week' : dom.role = 'date';
}

// 시와 분을 두 칸에 나누어 적은 것: '출근 | 시 | 분'. 앞 칸이 mins 로 뒤 칸을 함께 읽는다
function halves(cols, stat) {
  const unit = x => x.unit || unitIn(x.other ?? '');
  cols.forEach((x, i) => {
    const y = cols.slice(i + 1).find(one => ![...stat(one).values.keys()].every(v => /^\s*[:시]\s*$/.test(v)) || one.label);
    if (['in', 'out'].includes(x.role) && unit(x) === 'hour' && y && unit(y) === 'min' && (y.role === x.role || !y.role)) {
      x.mins = y.c;
      y.role = 'skip';
    }
  });
  // '오전 | 8:57 | 오후 | 6:04' 처럼 오전과 오후를 옆 칸에 따로 적은 것
  const all = cols.filter(x => stat(x).n > 0 && [...stat(x).values.keys()].every(v => NOON.test(v)));
  const isAfter = all.length > 0 && !cols.slice(cols.indexOf(all[all.length - 1]) + 1).some(x => most(stat(x), 'time'));
  const mateOf = x => [cols[cols.indexOf(x) + (isAfter ? -1 : 1)]].find(y => y && most(stat(y), 'time') && ['', 'in', 'out'].includes(y.role));
  const noons = all.length > 1 && all.every(mateOf) ? all : all.filter(x => ['', 'in', 'out'].includes(x.role)); // '구분 | 출근 | 구분 | 퇴근' 도 있다. 하나뿐인 '구분' 은 오전반과 오후반일 수 있다
  noons.forEach((x) => {
    const y = mateOf(x);
    if (y) {
      Object.assign(y, { role: y.role || x.role, nth: y.nth || x.nth, group: y.group || x.group, noon: x.c });
      x.role = 'skip';
    }
  });
}
// 찍힌 것 한 줄인 표에서 출근과 퇴근을 가르는 칸. 모드 칸이 없으면 '정문 출근용' 같은 단말기 이름을 본다
function modeColumn(block, stat) {
  const { cols } = block;
  if (!cols.some(x => x.role === 'time' || x.role === 'at')) {
    return;
  }
  cols.forEach(x => x.role === 'mode' && nearly(stat(x), isMethod) && (x.role = 'skip')); // '유형' 에 지문, 카드가 든 것
  cols.forEach(x => x.role === 'mode' && stat(x).values.size > 40 && !most(stat(x), 'mode', 0.1) && (x.role = 'word')); // 줄마다 다른 말은 상태가 아니다
  const modes = cols.filter(x => x.role === 'mode');
  const best = modes.find(x => most(stat(x), 'mode', 0.5)) ?? modes.find(x => most(stat(x), 'num', 0.9)) ?? modes[0];
  modes.forEach(x => x === best || (x.role = 'word'));
  if (best) {
    return;
  }
  const spoken = cols.find(x => ['skip', 'word', 'other', '', 'shift', 'sum'].includes(x.role) && [...stat(x).values.keys()].filter(v => /출근|퇴근|입실|퇴실/.test(v)).length > 0 && [...stat(x).values.keys()].filter(v => modeOf(cellText(v)) || /출근|퇴근|입실|퇴실/.test(v)).length * 2 > stat(x).values.size);
  spoken && Object.assign(spoken, { role: 'mode', named: spoken.role === 'skip' }); // '정문 출근용' 은 문의 이름일 뿐이라 묻는다
}

// 번호 칸이 둘이면 사번을, 이름 칸이 둘이면 사람 이름이 많은 쪽을 쓴다. '번호' 는 사람마다 되풀이될 때만 사람의 번호다
function oneOf(cols, role, stat, tied) {
  const list = cols.filter(x => x.role === role);
  if (role === 'id' && !list.length) {
    const name = cols.find(x => x.role === 'name');
    const b = name ? stat(name).values.size : 0;
    const no = cols.find(x => x.role === 'no' && b > 1 && stat(x).n > 3 && stat(x).values.size <= b + 1 && stat(x).values.size >= b * 0.8 && stat(x).values.size < stat(x).n * 0.7 && tied(x.c, name.c)); // 날마다 1부터 다시 매긴 번호는 아니다
    no && (no.role = 'id');
    return;
  }
  role === 'name' && list.forEach(x => stat(x).values.size > 2 && [...stat(x).values.keys()].filter(v => HOLIDAY.test(v)).length > stat(x).values.size * 0.6 && (x.role = 'skip')); // 공휴일 표의 '이름'
  if (list.length > 1) {
    const score = x => (role === 'name' ? stat(x).name / Math.max(1, stat(x).n) : 0) + Number(/사번|사원번호|직원번호|사원코드|성명|이름/.test(flat(x.label))) + Number(stat(x).n > 0);
    const best = list.reduce((a, b) => (score(b) > score(a) ? b : a));
    list.forEach(x => x === best || (x.role = 'skip'));
  }
}
