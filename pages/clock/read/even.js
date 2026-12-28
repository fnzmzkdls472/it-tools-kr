// 다른 프로그램이 남긴 꼴을 읽기 전에 고르게 놓는다: 따옴표로 싼 칸, 영어 달 이름, 시간대가 붙은 시각
import { clean, english, hintIn, numberOf, textOf, weekOf, weekOnly } from './date.js';

const QUOTED = /^=?"([^"]*)"$/; // '="0012"'
const TICKED = /^'(?=\d{1,2}:\d|\d{4})/; // 숫자로 바뀌지 말라고 앞에 붙인 것. "'26.12" 는 해를 줄인 표시다
const NAMED = /(?:^|[^a-z])(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]{0,6}[^a-z]/i;
const ZONE = /(?:Z|\+0[09](?::?00)?)$/;
const STAMP = /^(20\d\d)-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(?:Z|\+0[09](?::?00)?)$/;
const pad = n => String(n).padStart(2, '0');

// 1, 2, 3 을 날짜 서식으로 적은 머리나 일 칸은 '1899-12-31', '1900-01-01', '1900-01-02' 로 온다
const serialOf = v => (typeof v === 'string' && v.length === 10 && /^(?:1899-12-31|1900-01-\d\d)$/.test(v) ? numberOf(...v.split('-').map(Number)) + 25569 : 0);
// 옆이나 아래로 하루씩 이어지면 시간이 아니라 며칠인지를 적은 것이다
function isDayNumber(rows, r, c) {
  const n = serialOf(rows[r][c]);
  const near = (at, step) => [1, 2, 3, 4, 5, 6].map(k => at(k * step)).find(v => v !== undefined && v !== null && v !== '');
  return [k => rows[r][c + k], k => rows[r + k]?.[c]].some(at => serialOf(near(at, 1)) === n + 1 || (n > 1 && serialOf(near(at, -1)) === n - 1));
}
const UNSEEN = /[\u00AD\u200B-\u200F\u2060\uFEFF]/; // 웹에서 베낀 글에 섞이는, 눈에 보이지 않는 글자
const hasMark = c => c === 34 || c === 39 || c === 61;
const isGap = c => c < 33 || c === 160;
const isMarked = v => hasMark(v.charCodeAt(0)) || serialOf(v) > 0 || (v.length > 6 && /[a-z]{3}/i.test(v) && NAMED.test(v)) || (v.length > 15 && ZONE.test(v));
function isUneven(v) {
  return typeof v === 'string' && v.length > 0 && (isGap(v.charCodeAt(0)) || isGap(v.charCodeAt(v.length - 1)) || UNSEEN.test(v) || (v.length > 2 && isMarked(v)));
}
// 옛 맥 엑셀은 날짜를 1904년부터 세어 네 해와 하루 이르게 온다. 요일 칸이나 제목의 달과 견주어, 그만큼 뒤로 옮겨야 맞으면 옮길 날수를 준다
const [LAG, ISO] = [1462, /^(20\d\d)-(\d\d)-(\d\d)(?= \d\d:\d\d|$)/];
const isIso = v => typeof v === 'string' && ISO.test(v);
const numberIn = v => numberOf(...v.match(ISO).slice(1).map(Number));
export function lagOf(name, sheets, today) {
  const all = sheets.map(x => (Array.isArray(x.rows) ? x.rows.slice(0, 200).filter(Array.isArray) : []));
  const texts = [name, ...sheets.flatMap((x, i) => [x.name, ...all[i].slice(0, 6).flat()])].filter(v => typeof v === 'string' && v.length < 80 && !isIso(v));
  const said = texts.map(hintIn).find(x => x.y && x.m);
  const month = said ? `${said.y}-${pad(said.m)}` : '';
  const n = { all: 0, told: 0, weeks: 0, fit: 0, past: 0 };
  for (const row of all.flat()) {
    const v = row.find(isIso);
    if (v) {
      const at = numberIn(v) + LAG;
      const w = row.map(x => (typeof x === 'string' && x.length < 5 ? weekOnly(x) : '')).find(Boolean);
      n.all += 1;
      n.told += Number(textOf(at).startsWith(month) && !v.startsWith(month));
      n.weeks += Number(Boolean(w));
      n.fit += Number(w === weekOf(at));
      n.past += Number(textOf(at) <= today && textOf(at - LAG + 1000) < today);
    }
  }
  const isTold = month && n.told > n.all * 0.8;
  const isWeek = n.weeks > 4 && n.fit === n.weeks && n.past === n.all;
  return n.all > 2 && (isTold || isWeek) ? LAG : 0;
}
// '01/12/2026' 은 1월 12일일 수도 12월 1일일 수도 있다. 앞의 수가 열둘을 넘거나 앞의 수만 바뀌면 날이 먼저다
const WEST = /^(\d{1,2})([-./])(\d{1,2})\2(20\d\d)(?!\d)/;
function isDayFirst(rows) {
  const found = rows.slice(0, 400).flatMap(row => (Array.isArray(row) ? row.slice(0, 12) : [])).map(v => (typeof v === 'string' && v.length > 7 ? v.match(WEST) : null)).filter(Boolean);
  const [a, b] = [1, 3].map(k => new Set(found.map(x => Number(x[k]))));
  const [topA, topB] = [a, b].map(x => Math.max(0, ...x));
  return topB < 13 && topA < 32 && (topA > 12 || (b.size === 1 && a.size > 2));
}
const turn = rows => rows.map(row => (Array.isArray(row) ? row.map(v => (typeof v === 'string' && WEST.test(v) ? v.replace(WEST, (all, d, dot, m, y) => `${y}-${pad(m)}-${pad(d)}`) : v)) : row));
const later = (rows, lag) => rows.map(row => (Array.isArray(row) ? row.map(v => (isIso(v) ? v.replace(ISO, textOf(numberIn(v) + lag)) : v)) : row));
export function evenOut(given, lag = 0) {
  if (!Array.isArray(given)) {
    return given;
  }
  const [moved, isTurned] = [lag ? later(given, lag) : given, isDayFirst(given)];
  const rows = isTurned ? turn(moved) : moved;
  return again(rows.map((row, r) => (Array.isArray(row) && row.some(isUneven) ? row.map((v, c) => (!isUneven(v) ? v : !serialOf(v) ? even(v) : isDayNumber(rows, r, c) ? serialOf(v) : v)) : row)));
}
// '〃' 와 '상동' 은 바로 윗칸과 같다는 표시다
const SAME = /^(?:[〃″〞"]|''|상\s?동|위와\s?같음|동일)$/;
const isSame = v => typeof v === 'string' && v.length < 6 && v !== '' && SAME.test(v);
function again(rows) {
  const made = [];
  for (const row of rows) {
    const over = made[made.length - 1];
    made.push(Array.isArray(row) && Array.isArray(over) && row.some(isSame) ? row.map((v, c) => (isSame(v) ? over[c] ?? '' : v)) : row);
  }
  return made;
}
function even(given) {
  const text = given.replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, '').trim().replace(QUOTED, '$1').replace(TICKED, '');
  const named = NAMED.test(text) ? english(clean(text)).replace(/^[a-z]{3,9}[.,]?\s*(?=20\d\d년)/i, '') : ''; // 'Tue Dec 01 2026 08:57:12 GMT+0900 (한국 표준시)'
  const [, y, m, d, rest] = named.match(/^(20\d\d)년\s+(\d{1,2})월\s+(\d{1,2})일(?:[\s,]+(\d.*))?$/) ?? [];
  const full = y ? `${y}-${pad(m)}-${pad(d)}${rest ? ` ${rest.replace(/\s*(?:GMT|UTC)\s*(\+0900)?\s*(?:\([^)]*\))?$/, (all, zone) => zone ?? 'Z')}` : ''}` : text;
  return ZONE.test(full) ? local(full) : full;
}
// 세계시로 적힌 시각은 우리 시각으로
function local(text) {
  const [, y, m, d, h, min, sec = '00'] = text.match(STAMP) ?? [];
  if (!y) {
    return text;
  }
  const at = Number(h) + (/\+09(?::?00)?$/.test(text) ? 0 : 9);
  return `${textOf(numberOf(Number(y), Number(m), Number(d)) + Math.floor(at / 24))} ${pad(at % 24)}:${min}:${sec}`;
}
