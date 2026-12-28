// 한 칸에 '12/1 출근', '김보기 퇴근' 처럼 날짜나 이름을 이름표와 함께 적은 머리를 두 줄이나 두 칸으로 나눈다. 나눈 표는 다른 표와 같은 길로 읽는다
import { axisDay } from './date.js';
import { cellText, glance, isBlank } from './glance.js';
import { nameLike } from './names.js';
import { labelOf } from './words.js';

const SIDE = '(?:출근|퇴근|출퇴근|시작|종료|휴게|외출|복귀|근무|in|out|start|end)\\s*(?:시간|시각|일시)?';
const [AFTER, BEFORE] = [new RegExp(`^(.+?)[\\s_:·(\\[-]*(${SIDE})[)\\]]?$`, 'i'), new RegExp(`^(${SIDE})[\\s_:·(\\[-]+(.+?)[)\\]]?$`, 'i')];
const NUMBER = /^\d{1,2}$/;
// { lead: 날짜나 이름, label, plain: 숫자뿐인가 } 또는 null
function split(v) {
  if (typeof v !== 'string' || v.length < 3 || v.length > 30) {
    return null;
  }
  const text = cellText(v);
  const [, a, b] = text.match(AFTER) ?? [];
  const [, d, c] = text.match(BEFORE) ?? [];
  const isLead = x => Boolean(x) && (NUMBER.test(x) || Boolean(axisDay(x)) || nameLike(x));
  const [lead, label] = isLead(a) ? [a, b] : isLead(c) ? [c, d] : [];
  return lead && labelOf(label) && (!labelOf(v) || NUMBER.test(lead)) ? { lead, label, plain: NUMBER.test(lead) } : null;
}
export function cutHeads(grid, sheet) {
  const found = new Map();
  grid.rows.slice(0, 200).forEach((row, r) => {
    const cells = row.map(split);
    const list = cells.filter(Boolean);
    const leads = new Set(list.map(x => x.lead));
    const isPair = ['in', 'out'].every(k => list.some(x => labelOf(x.label).role === k));
    const least = list.some(x => x.plain) ? 7 : isPair ? 1 : 2; // '1출근 | 1퇴근 | 2출근 | 2퇴근' 은 첫째와 둘째 근무다
    leads.size >= least && list.length >= leads.size * 2 && found.set(r, cells);
  });
  if (!found.size) {
    return null;
  }
  const [rows, at, moved] = [[], [], []];
  grid.rows.forEach((row, r) => {
    const cells = found.get(r);
    moved.push(rows.length);
    if (cells) {
      rows.push(row.map((v, c) => cells[c]?.lead ?? v));
      at.push(r);
    }
    rows.push(cells ? row.map((v, c) => cells[c]?.label ?? v) : row);
    at.push(r);
  });
  const last = r => moved[r] + Number(found.has(r));
  const merges = (sheet.merges ?? []).filter(([top, , bottom]) => bottom < moved.length && !(top === bottom && found.has(top))).map(([top, left, bottom, right]) => [moved[top], left, last(bottom), right]);
  return { sheet: { ...sheet, rows, merges, hidden: (sheet.hidden ?? []).filter(r => r < moved.length).map(last) }, at };
}
// 왼쪽 칸에 아래로 '김보기 출근 / 김보기 퇴근' 이나 '12/1 출근 / 퇴근' 처럼 적은 것. 이름과 이름표를 두 칸으로
export function cutSides(grid, sheet) {
  const some = grid.rows.slice(0, 300);
  const wide = Math.max(0, ...some.map(row => row.length));
  for (let c = 0; c < Math.min(4, wide - 1); c += 1) {
    if (!some.some(row => split(row[c]))) {
      continue;
    }
    const cells = grid.rows.map(row => split(row[c]));
    const first = cells.findIndex(x => x && !x.plain);
    const below = first < 0 ? [] : grid.rows.map((row, r) => ({ v: row[c], cut: cells[r], r })).slice(first).filter(x => glance(x.v) > 0);
    const labels = below.map(x => (x.cut && !x.cut.plain ? x.cut.label : labelOf(x.v) ? cellText(x.v) : ''));
    const has = role => labels.some(x => labelOf(x)?.role === role);
    if (!has('in') || !has('out') || labels.filter(Boolean).length < below.length * 0.8) {
      continue;
    }
    const said = new Map(below.map(({ r, v, cut }, i) => [r, labels[i] ? [cut?.lead ?? '', labels[i]] : [v, '']]));
    let head = first - 1;
    while (head >= 0 && isBlank(grid.rows[head])) {
      head -= 1;
    }
    const over = nameLike(cells[first].lead) ? '이름' : '날짜';
    const rows = grid.rows.map((row, r) => [...row.slice(0, c), ...said.get(r) ?? (r === head ? [glance(row[c]) ? row[c] : over, '구분'] : [row[c] ?? '', '']), ...row.slice(c + 1)]);
    const move = x => x + Number(x > c);
    const merges = (sheet.merges ?? []).filter(([top, left, bottom, right]) => !(left <= c && right >= c && bottom >= first && bottom > top)).map(([top, left, bottom, right]) => [top, move(left), bottom, right > c || (right === c && left < c) ? right + 1 : right]);
    return { sheet: { ...sheet, rows, merges, tucked: (sheet.tucked ?? []).map(move) }, at: null };
  }
  return null;
}
