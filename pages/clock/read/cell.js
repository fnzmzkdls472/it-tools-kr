// 값이 든 칸 하나를 읽는다. 엑셀의 시각, 날짜가 붙은 시각, 숫자로 적은 시각, 글로 적은 시각을 한 꼴로 돌려준다
import { clean, dateIn, textOf } from './date.js';
import { excelTime, numberTime, packed, plain } from './digits.js';
import { glance } from './glance.js';
import { lengthIn } from './length.js';
import { timesIn } from './time.js';
import { isLeave, isNone, wordIn } from './words.js';

const pad = n => String(n).padStart(2, '0');
const clock = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
const NONE = [];
const timed = (t, on = null) => ({ t, next: false, on, half: false, star: false, side: '' });
const found = (times, more = {}) => ({ times, spans: NONE, rest: NONE, away: NONE, odd: NONE, brk: null, gone: null, len: null, sum: null, num: null, word: '', bad: false, ...more });
const single = t => ({ times: [timed(t)], spans: NONE, rest: NONE, away: NONE, odd: NONE, brk: null, gone: null, len: null, sum: null, num: null, word: '', bad: false });

const LONE = /^(\D{0,8})(\d{1,2})([0-5]\d)(?!\d|\s*(?:분|원|시|호|명|개|회|%))(\D{0,12}|\D{0,3}\+\s?1\D{0,6})$/; // '0446(+1)', '익일 0120', '0905 지각'
const DOTTED = /(^|[^\d.])(\d{1,2})\.([0-5]\d)(?![\d.])/g; // '09.05', '익일 00.15'
const TYPO = /^[\dOolI|]?\s?[\dOolI|]\s?[:;]{1,2}\s?[\dOolI|]\s?[\dOolI|]$/;
// 손으로 치다 흠이 난 시각: 'O8:57', 'l8:04', '18:0 4', '1 8:04', '18::04'
function mend(text) {
  const made = TYPO.test(text) ? text.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/\s+/g, '').replace(/[:;]+/, ':') : text;
  return /^\d{1,2}:[0-5]\d$/.test(made) ? made : text;
}
// 시각 칸. 비었거나 없다는 표시면 null, 숫자는 있는데 읽지 못하면 bad.
// loose 는 '9-18' 처럼 시만 적은 것도 시각으로 보는 자리(날짜나 이름이 옆으로 놓인 표의 칸), scale 은 숫자를 무엇으로 볼지
export function clockIn(v, { scale = {}, loose = false, dated: hasDate = false } = {}) {
  if (typeof v === 'number') {
    if (loose && v >= 36526 && v < 73051) { // '9-18' 이 엑셀에서 날짜로 바뀐 것
      return dated(textOf(Math.floor(v) - 25569), loose, scale, hasDate);
    }
    if (loose && v === 0 && !scale.mils && !scale.fracs) { // 날짜 아래의 0 은 일하지 않은 것이다
      return null;
    }
    const t = numberTime(v, scale);
    return loose && (v >= 1 || (!scale.fracs && String(v).length < 5)) ? found(NONE, { num: v }) : Number.isNaN(t) ? found(NONE, { bad: true }) : found([timed(t)]);
  }
  if (typeof v !== 'string' || !v) {
    return null;
  }
  const quick = plain(v);
  if (!Number.isNaN(quick)) {
    return single(quick);
  }
  const kind = glance(v);
  if (!kind || isNone(clean(v))) {
    return null;
  }
  if (kind === 1 && !/[\d０-９정자]/.test(v)) {
    return found(NONE, { word: clean(v) });
  }
  if (/[가-힣]/.test(v) && isLeave(clean(v))) {
    return found(NONE, { word: clean(v), bad: /\d\s*:\s*\d|\d\s*[~-]\s*\d/.test(v) && !/절|날/.test(v) });
  }
  const excel = excelTime(v);
  if (!Number.isNaN(excel)) {
    return single(excel);
  }
  if (kind === 5 || kind === 4) {
    return dated(v, loose, scale, hasDate);
  }
  const text = scale.dots ? clean(v).replace(DOTTED, '$1$2:$3') : clean(v);
  if (/^\d+(?:\.\d+)?\s*(?:명|건|회|개|원|%|점)$/.test(text)) { // '5명' 은 다섯 시간이 아니다
    return found(NONE, { word: text });
  }
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const pack = /^\d{3,4}$/.test(text) && !scale.packs ? packed(text) : Number.NaN;
    return !Number.isNaN(pack) ? found([timed(pack)]) : clockIn(Number(text), { scale, loose });
  }
  if (loose && /[a-z]{3}|[년월]/i.test(text) && dateIn(text, true)?.m && !dateIn(text, true).rest) { // '18-Sep', '09월 18일' 로 보이는 '9-18'
    return dated(text, loose, scale, hasDate);
  }
  const x = timesIn(mend(text).replace(LONE, '$1$2:$3$4'), loose, scale.dots);
  const isSaid = !x.vague && x.word && ['late', 'off', 'away'].includes(wordIn(x.word)); // '조퇴 2시간' 은 못 읽은 시각이 아니라 하루의 말이다
  if (x.vague || (!isSaid && !x.times.length && !x.spans.length && !x.rest.length && !x.away.length && x.num === null && x.len === null && x.brk === null && x.gone === null && x.sum === null && /\d/.test(text) && !/^\D+\d{1,2}$/.test(text))) {
    return found(NONE, { bad: true, word: x.word });
  }
  return x;
}
// '2026-12-03 09:05:12', '20261203 090512', '20261203090512'. 시각 없이 날짜만 있으면 그날 0시(엑셀이 그렇게 준다) 또는 '9-18' 이 날짜로 바뀐 것
function dated(v, loose, scale, hasDate) {
  const space = v.length > 11 && v[10] === ' ' ? 10 : 0;
  const day = dateIn(space ? v.slice(0, 10) : v, true);
  if (!day) {
    const x = timesIn(v, loose, scale.dots);
    return x.times.length || x.spans.length ? x : found(NONE, { bad: true });
  }
  const rest = (space ? v.slice(11) : day.rest).replace(loose ? /^\(?[월화수목금토일](?:요일)?\)?$|^0?0:00(?::00)?$/ : /^\(?[월화수목금토일](?:요일)?\)?$/, '');
  if (!rest) {
    return loose ? found(NONE, { spans: [[timed(day.m * 60), timed(day.d * 60)]] }) : hasDate ? found([timed(0, day)]) : found(NONE, { bad: true });
  }
  const quick = plain(rest);
  if (!Number.isNaN(quick)) {
    return found([timed(quick, day)]);
  }
  const digits = /^\d{3,6}$/.test(rest) ? packed(rest.length > 4 ? rest.slice(0, -2) : rest) : Number.NaN;
  if (!Number.isNaN(digits)) {
    return found([timed(digits, day)]);
  }
  const x = timesIn(v, loose, scale.dots);
  return x.times.length || x.spans.length ? x : found(NONE, { bad: true });
}

// 화면에 원래 글로 보일 것. 엑셀이 시각으로 담은 것은 '09:05' 로 되돌린다
export function shown(v) {
  if (typeof v === 'number') {
    return v > 0 && v < 2 && !Number.isInteger(v) ? String(Math.round(v * 1e4) / 1e4) : String(Math.round(v * 100) / 100);
  }
  const n = excelTime(v);
  return Number.isNaN(n) ? v.replace(/\s+/g, ' ').trim() : clock(n);
}

// 다음 날이라는 칸('익일')에 든 표시
export const isYes = v => (typeof v === 'number' ? v === 1 : /^(?:1|y|yes|o|○|●|◯|v|✓|✔|√|☑|true|t|익일?|다음\s*날|예|네|ㅇ|\+1|1일|해당)$/i.test(clean(v)));

// 길이 칸의 단위. 이름표에 없으면 든 것의 크기로 안다. 갈리면 sure 가 거짓
export function unitOf(col, values) {
  const list = values.map(x => (typeof x === 'number' ? x : /^\s*\d+(?:\.\d+)?\s*$/.test(x) ? Number(x) : Number.NaN)).filter(x => x > 0);
  const top = [...list].sort((a, b) => a - b)[Math.floor(list.length * 0.8)]; // 맨 아래 합계가 섞여도 흔들리지 않게
  if (col.unit === 'min' || (col.unit === 'hour' && !(col.role === 'break' && top > 14))) { // '휴게 (시간)' 의 60 은 예순 시간이 아니다
    return { unit: col.unit, sure: true };
  }
  if (!list.length) {
    return { unit: '', sure: true };
  }
  const whole = list.every(Number.isInteger);
  if (col.role === 'told') {
    return { unit: top > 25 ? 'min' : 'hour', sure: true };
  }
  if (top < 1 && list.some(x => String(x).length > 5)) { // 서식이 사라진 엑셀 시각: 0.0416667 은 한 시간
    return { unit: 'clock', sure: true };
  }
  return { unit: top >= 10 ? 'min' : 'hour', sure: top >= 10 || (!whole && list.some(x => (x * 10) % 5)), samples: [...new Set(list)].slice(0, 6) };
}
// 길이 칸. 단위를 모르는 숫자는 크기로 본다: 쉰 시간 60 은 분, 1 은 시간
export const length = (v, unit, most = 10) => lengthIn(v, unit, most);
