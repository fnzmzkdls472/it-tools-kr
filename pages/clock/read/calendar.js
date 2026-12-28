// 달력 모양(요일 일곱 칸 아래로 주마다 날짜 줄과 내용 줄)을 하루 한 줄로 다시 놓는다. 이름은 달력 위의 글이나 왼쪽 칸에 있다
import { shown } from './cell.js';
import { axisDay, hintIn, numberOf, weekOf } from './date.js';
import { cellText, glance } from './glance.js';
import { headsOf } from './grid.js';
import { nameLike } from './names.js';
import { clock } from './pair.js';
import { isFoot, isSum } from './total.js';
import { labelOf, wordOf } from './words.js';

const OWN = /^\s*(\d{1,2})\s*일?(?:\s*\([월화수목금토일]\))?(?=\s|$)\s*/; // '1\n09:00~18:00' 처럼 날짜와 내용이 한 칸에 든 것
function dayAt(v) {
  const kind = glance(v);
  if (!kind) {
    return null;
  }
  const day = kind === 2 || kind === 4 || typeof v !== 'string' ? axisDay(v) : null;
  if (day) {
    return { ...day, rest: '' };
  }
  const own = typeof v === 'string' ? v.match(OWN) : null;
  return own && Number(own[1]) > 0 && Number(own[1]) < 32 ? { y: 0, m: 0, d: Number(own[1]), rest: v.slice(own[0].length).trim() } : null;
}
// 요일 칸마다의 날짜. 요일만큼 하루씩 늘어나지 않으면 날짜 줄이 아니다. fits 는 제목의 해와 달에서 그 날짜들이 그 요일인가
function daysOf(row, spots, last, fits) {
  const days = spots.map(c => dayAt(row[c]));
  const list = days.map((x, i) => ({ x, i })).filter(({ x }) => x);
  const others = spots.filter((c, i) => glance(row[c]) > 0 && !days[i]).length;
  const steps = list.every(({ x, i }, k) => !k || x.d - list[k - 1].x.d === i - list[k - 1].i || (x.d < 7 && list[k - 1].x.d > 24));
  if (!list.length || others || !steps) {
    return null;
  }
  const lead = list[0].x.d - list[0].i; // 그 주 첫 칸의 날짜
  if (!last) {
    return (list[0].x.d < 8 && (list.length > 1 || list[0].i === spots.length - 1)) || fits(days) ? { days, lead } : null;
  }
  const isSigned = list[0].x.y > 0 && !last.days.some(x => x?.y); // 맨 아래에 '2027년 1월 4일' 이라고 적은 것
  return !isSigned && (lead === last.lead + 7 || (list[0].x.d < 8 && last.lead > 20)) ? { days, lead } : null;
}

// 서식이 사라진 엑셀 시각 0.3694444 는 08:52 로. 그런 칸이 있는 달력이면 0.75 도 18:00 이다
const FRACTION = /^0\.\d{3,}$/;
const seen = (v, hasFraction) => (hasFraction && /^0\.\d+$/.test(String(v)) ? clock(Math.round(Number(v) * 1440)) : shown(v));

const isUnder = row => row.some(isSum) || isFoot(row) || /^\s*(?:총|\*)/.test(row.find(v => glance(v)) ?? ''); // 달력 아래에 붙은 줄인가
// 마지막 주 아래에 붙은 근무코드나 시급 줄을 가린다. 칸의 절반이 그런 말이면 달력의 것이 아니다. 처음 보는 꼴은 빈 줄 뒤에 있을 때만 의심한다
const shapeOf = text => (/\d/.test(text) ? text.replace(/\d+/g, x => '9'.repeat(Math.min(3, Math.ceil(x.length / 2)))).replace(/[가-힣]+/g, '가') : text);
const TIMES = /\d{1,2}\s*(?::\s*\d\d|시(?:\s*\d{1,2}\s*분?|\s*반)?)/g;
const ODD = /^[A-Z]{1,3}\d?\s*(?:[:：=]|$)|^[\d,.]+\s*[가-힣]{0,2}$|\d\s*[일회건명원]$|기준|특이|문의|문서|인쇄|출력|작성|확인|니다|\d{4}\s*[-./년]\s*\d/;
function isUsual(text, known) {
  if (known.has(shapeOf(text)) || ODD.test(text)) {
    return known.has(shapeOf(text));
  }
  const left = text.replace(TIMES, ' ').replace(/[~\-()[\],/]/g, ' ').trim();
  const word = wordOf(left);
  if (left === text || /^\d{3}/.test(text)) { // 시각이 없는 글
    return !/\d/.test(left) && Boolean(nameLike(left) || (word && word !== 'done'));
  }
  return left === '' || Boolean(word) || nameLike(left) || ['in', 'out', 'break'].includes(labelOf(left)?.role);
}
const isOdd = (text, known) => !isUsual(text, known) && (ODD.test(text) || !['', 'in', 'out', 'range'].includes(labelOf(text)?.role ?? ''));
function strangeRow(grid, weeks, next, look) {
  const cellsOf = r => grid.rows[r].filter((v, c) => glance(v) && !grid.ghosts.has(r * 4096 + c)).map(v => cellText(look(v)));
  const last = weeks[weeks.length - 1];
  const known = new Set(weeks.flatMap(x => x.days).map(x => shapeOf(cellText(x?.rest ?? ''))).filter(Boolean));
  for (let r = weeks[0].r + 1; r < last.r; r += 1) {
    weeks.some(x => x.r === r) || cellsOf(r).forEach(x => known.add(shapeOf(x)));
  }
  const isUnderDay = weeks.some((x, i) => weeks[i + 1]?.r > x.r + 1 && cellsOf(x.r + 1).length > 0); // 날짜 줄 바로 아래는 그 주의 것이다. 'OFF' 하나뿐이어도
  let isApart = false;
  for (let r = last.r + (isUnderDay ? 2 : 1); r < next; r += 1) {
    const cells = cellsOf(r);
    const [odd, usual] = [isOdd, isUsual].map(test => cells.filter(x => test(x, known)).length);
    if (cells.length && (odd * 2 >= cells.length || ((odd || isApart) && usual * 2 <= cells.length))) {
      return r;
    }
    isApart ||= !cells.length;
  }
  return next;
}
export function cutCalendar(grid, sheet) {
  const heads = headsOf(grid).filter(x => x.weeks.length > 4 && !x.axis.length);
  const [rows, at, also] = [[], [], new Map()]; // at 은 온 줄, also 는 하루가 여러 줄일 때 나머지 줄
  let [floor, found, named] = [0, 0, false];
  const hasFraction = heads.length > 0 && grid.rows.some(row => row.some(v => FRACTION.test(v)));
  heads.forEach((head, k) => {
    const names = head.weeks.filter((x, i) => !i || x.w !== head.weeks[i - 1].w);
    const spots = names.map(x => x.c);
    const months = [...grid.rows.slice(floor, head.r).flat(), sheet.name].filter(v => typeof v === 'string').map(hintIn).filter(x => x.y && x.m);
    const isBare = !grid.rows.slice(head.r).some(row => row.slice(0, spots[0]).some(v => glance(v))); // 왼쪽에 이름이 있는 주간표가 아니다
    const fits = days => isBare && months.some(({ y, m }) => days.every((x, i) => !x || weekOf(numberOf(y, x.m || m, x.d)) === names[i].w));
    const next = heads[k + 1]?.r ?? grid.tall;
    const weeks = [];
    for (let r = head.r + 1; r < next; r += 1) {
      const week = daysOf(grid.rows[r], spots, weeks[weeks.length - 1], fits);
      week && weeks.push({ ...week, r });
      if (!weeks.length && r > head.r + 2) {
        break;
      }
    }
    if (weeks.length < 3 && !(weeks.length && weeks.every(x => fits(x.days)))) { // 며칠만 있는 달력은 요일이 맞을 때만
      return;
    }
    found += 1;
    for (let r = floor; r < head.r; r += 1) {
      rows.push(grid.rows[r].filter((v, c) => !grid.ghosts.has(r * 4096 + c)));
      at.push(r);
    }
    rows.push(['이름', '날짜', '출퇴근']);
    at.push(head.r);
    const end = strangeRow(grid, weeks, next, v => seen(v, hasFraction));
    weeks.forEach(({ days, r: from }, w) => {
      let until = Math.min(weeks[w + 1]?.r ?? end, from + 40);
      for (let r = from + 1; r < until && !weeks[w + 1]; r += 1) {
        isUnder(grid.rows[r]) && (until = r);
      }
      days.forEach((day, i) => {
        if (!day) {
          return;
        }
        const [left, right] = [spots[i], spots[i + 1] ?? spots[i] + (spots[1] - spots[0])];
        const byName = new Map();
        for (let r = from; r < until; r += 1) {
          if (r > from && isUnder(grid.rows[r])) {
            continue;
          }
          const label = grid.rows[r].slice(0, spots[0]).filter(v => glance(v) === 1).map(cellText).pop() ?? '';
          const name = nameLike(label) ? label : '';
          const cells = [];
          for (let c = left; c < right; c += 1) {
            const v = r === from && c === left ? day.rest : grid.rows[r][c];
            glance(v) && !grid.ghosts.has(r * 4096 + c) && cells.push(String(v).split('\n').length > 1 ? v.split('\n').map(x => seen(x, hasFraction)).join('\n') : seen(v, hasFraction));
          }
          cells.length && !byName.has(name) && byName.set(name, { list: [], from: [] });
          cells.length && byName.get(name).from.push(r);
          cells.length && byName.get(name).list.push(`${!name && ['in', 'out', 'break'].includes(labelOf(label)?.role) ? `${label} ` : ''}${cells.join(' ')}`);
        }
        const text = day.y ? `${day.y}-${day.m}-${day.d}` : day.m ? `${day.m}/${day.d}` : day.d;
        (byName.size ? [...byName] : [['', { list: [], from: [from] }]]).forEach(([name, { list, from: [r, ...rest] }]) => {
          rest.length && also.set(rows.length, rest);
          named ||= name !== '';
          rows.push([name, text, list.join('\n')]);
          at.push(r);
        });
      });
    });
    floor = until(grid, weeks, next);
  });
  named || rows.forEach(x => x[0] === '이름' && (x[0] = '번호')); // 이름이 달력 안에 없으면 제목에서 찾게 한다
  return found ? { sheet: { ...sheet, rows, merges: [], hidden: [], tucked: [] }, at, also } : null;
}
// 달력이 끝난 줄. 그 아래의 글은 다음 달력의 제목이다
function until(grid, weeks, next) {
  let r = weeks[weeks.length - 1].r + 1;
  while (r < next && grid.rows[r].some(v => glance(v) > 0)) {
    r += 1;
  }
  return r;
}
