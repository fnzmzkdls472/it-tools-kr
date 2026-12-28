// 표의 칸(세로줄) 하나에 무엇이 얼마나 들었는지 센다
import { cellText, glance } from './glance.js';
import { isGhost } from './grid.js';
import { dateIn, weekOnly } from './date.js';
import { excelTime, plain } from './digits.js';
import { timesIn } from './time.js';
import { nameLike } from './names.js';
import { modeOf } from './modes.js';
import { labelOf, wordOf } from './words.js';

const LINES = new Set(['in', 'out', 'break', 'restin', 'restout', 'away', 'back', 'gone', 'told', 'sum', 'word', 'start', 'stop', 'shift', 'date', 'week']);
const NEXT = /^(?=.{4,16}$)(?=.*\d\d).*(?:익일|다음\s?날|이튿날|\+\s?1(?!\d))/; // '01.11 (익일)' 은 날짜가 아니라 시각이다
// 표의 줄 가운데 삼백 줄쯤을 골고루 뽑는다
export function sampleOf(start, end) {
  const step = Math.max(1, Math.floor((end - start + 1) / 300));
  const list = [];
  for (let r = start; r <= end; r += step) {
    list.push(r);
  }
  return list;
}
// 칸 하나에 무엇이 얼마나 들었는가
export function statOf(grid, rows, c) {
  const s = { n: 0, time: 0, span: 0, date: 0, at: 0, week: 0, name: 0, mode: 0, line: 0, num: 0, small: 0, word: 0, text: 0, values: new Map(), nums: [] };
  for (const r of rows) {
    const v = grid.rows[r]?.[c];
    const kind = glance(v);
    if (!kind || isGhost(grid, r, c)) {
      continue;
    }
    s.n += 1;
    s.values.size < 400 && s.values.set(v, (s.values.get(v) ?? 0) + 1);
    if (kind === 3) {
      const spans = typeof v === 'string' && !/^-\d+:\d\d(?::\d\d)?$/.test(v) && Number.isNaN(plain(v)) && Number.isNaN(excelTime(v)) && timesIn(v).spans.length;
      s[spans ? 'span' : 'time'] += 1;
    }
    else if (kind === 4) {
      s.date += 1;
    }
    else if (kind === 5) {
      s[/[가-힣A-Za-z]{2}/.test(v.replace(/오전|오후|[AP]M|\(?[월화수목금토일]요일\)?/gi, '')) ? 'text' : 'at'] += 1; // '2026-12-01 09:02 김보기 출근' 은 일시가 아니다
    }
    else if (kind === 2) {
      const n = Number(v);
      s.num += 1;
      s.nums.push(n);
      s.small += Number(n >= 0 && n < 16 && Number.isInteger(n));
    }
    else if (NEXT.test(v)) {
      s.time += 1;
    }
    else {
      const text = cellText(v);
      s.text += 1;
      s.week += Number(Boolean(weekOnly(text)));
      s.date += Number(text.length < 14 && /^\d/.test(text) && Boolean(dateIn(text, true))); // '1일(금)'
      s.mode += Number(Boolean(modeOf(text)));
      s.line += Number(LINES.has(labelOf(text)?.role));
      s.word += Number(Boolean(wordOf(text)));
      s.name += Number(nameLike(text));
      s.span += Number(/^[\d?-]/.test(text) && text.length < 20 && timesIn(text, true).spans.length > 0);
    }
  }
  return s;
}
// 번호마다 이름이 하나씩인가. '정문', '후문' 처럼 번호와 따로 노는 것은 이름이 아니다
export function isTied(grid, { start, end }, a, b) {
  const seen = new Map();
  for (const r of sampleOf(start, end)) {
    const [x, y] = [grid.rows[r]?.[a], grid.rows[r]?.[b]].map(cellText);
    if (x && y) {
      seen.has(x) || seen.set(x, new Set());
      seen.get(x).add(y);
    }
  }
  return [...seen.values()].filter(x => x.size > 1).length <= seen.size * 0.2;
}
export const most = (s, key, share = 0.6) => s.n > 0 && s[key] >= s.n * share;
// 든 것이 모두 그러한가. 맨 아래의 '총 | 46건' 하나쯤은 괜찮다
export const nearly = ({ n, values }, test) => n > 0 && [...values].reduce((odd, [v, count]) => odd + (test(cellText(v)) ? 0 : count), 0) <= Number(n > 9);
