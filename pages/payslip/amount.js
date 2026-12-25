// 칸에 적힌 돈, 시간, 날짜를 읽는다
import { read, round } from '../phone/core/money.js';
import { flat, spaced } from './labels.js';

const BROKEN = /^#(?:N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!|SPILL!|CALC!)$/i;
export const isBroken = x => typeof x === 'string' && BROKEN.test(x.trim());

// 돈: 숫자, '2,300,000원', '₩2,300,000', '-', '△128,400', '(128,400)', '230만원'. 비었으면 null, 돈이 아니면 NaN
export function won(x) {
  if (typeof x === 'number') {
    return round(x);
  }
  const text = flat(x).replace(/^([^(]*\d원?)\([^)\d]+\)$/, '$1'); // '1,980,000(수습)'
  if (!text) {
    return null;
  }
  if (/^(?:[-–—−]+|없음|해당없음)원?$/.test(text)) {
    return 0;
  }
  const [, minus, n] = text.match(/^[₩\\]?([-–−△▲(]?)[₩\\]?(\d[\d,]*(?:\.\d+)?|\.\d+)원?\)?-?$/) ?? [];
  if (n !== undefined) {
    return round(Number(n.replace(/,/g, '')) * (minus ? -1 : 1));
  }
  const short = /^\d[\d,.]*[만억천]/.test(text) ? read(text) : Number.NaN;
  return Number.isFinite(short) ? short : Number.NaN;
}

// 시간이나 날수: 12.5, '12:30', '12시간 30분', 엑셀이 시각으로 담은 것(1899-12-30 이 0일이다). 비었으면 null, 아니면 NaN
export function hours(x) {
  if (typeof x === 'number') {
    return Number(x.toFixed(4));
  }
  const text = spaced(x);
  if (!text) {
    return null;
  }
  if (/^[-–—−]+$/.test(text)) {
    return 0;
  }
  const span = text.match(/^(1899|19[0-2]\d)-(\d\d)-(\d\d)(?: (\d\d):(\d\d))?$/);
  if (span) {
    const days = (Date.UTC(Number(span[1]), Number(span[2]) - 1, Number(span[3])) - Date.UTC(1899, 11, 30)) / 864e5;
    return Number((days * 24 + Number(span[4] ?? 0) + Number(span[5] ?? 0) / 60).toFixed(4));
  }
  const [, h, m] = text.match(/^(\d+)(?::| ?시간 ?)(\d{1,2})(?::\d\d| ?분)?$/) ?? [];
  if (h !== undefined) {
    return Number((Number(h) + Number(m) / 60).toFixed(4));
  }
  const [, n] = text.match(/^(\d[\d,]*(?:\.\d+)?|\.\d+) ?(?:시간|시|h|hr|hrs|일|회|공수)?$/i) ?? [];
  return n === undefined ? Number.NaN : Number(n.replace(/,/g, ''));
}

// ---- 날짜와 달
function real(y, m, d) {
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCMonth() === m - 1 && day.getUTCDate() === d ? day.toISOString().slice(0, 10) : '';
}
const year = text => text.length === 2 ? 2000 + Number(text) : Number(text);
const LATE = 2050; // '93-03-03' 은 생년월일이지 2093년이 아니다
const DAY = /(?:^|[^\d.])(20\d\d|\d\d) ?[.\-/년] ?(\d{1,2}) ?[.\-/월] ?(\d{1,2})(?!\d)/;
export function dayIn(x) {
  const text = spaced(x);
  const [, y, m, d] = text.match(DAY) ?? text.match(/(20\d\d)(\d\d)(\d\d)(?!\d)/) ?? [];
  return y && year(y) < LATE ? real(year(y), Number(m), Number(d)) : '';
}
// '2026년 12월분', '26.12월', '2026-12', '귀속:2026년12월' → '2026-12'. 해가 없으면 fallback 해
export function monthIn(x, fallback) {
  const text = spaced(x);
  // 두 자리 해는 앞이 '숫자와 줄표' 가 아닐 때만 읽는다. '1993-03-03' 의 '03-03' 은 달이 아니다
  const [, long, brief, after] = text.match(/(?:(?:^|\D)(20\d\d)|(?:^|[^\d.\-/]|\D[.\-/])(\d\d)) ?(?:년도?|[.\-/]) ?(\d{1,2})(?: ?월|(?=\D|$))/) ?? [];
  const [, whole, tail] = after ? [] : text.match(/(20\d\d)(0[1-9]|1[0-2])(?!\d)/) ?? [];
  const [y, m] = [long ?? brief ?? whole, after ?? tail];
  const only = y ? undefined : text.match(/(?:^|\D)(\d{1,2}) ?월/)?.[1];
  const month = Number(m ?? only);
  const full = y ? year(y) : fallback;
  return month >= 1 && month <= 12 && full > 2000 && full < LATE ? `${full}-${String(month).padStart(2, '0')}` : '';
}
// 생년월일. 1990-01-01, 900101, '90.1.1', 주민등록번호의 앞 일곱 자리로 세기를 안다. 모르면 빈 글
export function bornIn(x) {
  const text = typeof x === 'number' && x > 0 && x < 1e5 ? String(x).padStart(6, '0') : flat(x); // 000101 을 숫자로 담으면 101 이 된다
  const id = text.match(/^(\d\d)(\d\d)(\d\d)[-.]?([0-9])[\d*xX●○]{0,6}$/);
  if (id && !/^(?:19|20)\d{6}$/.test(text)) {
    const century = { 9: 1800, 0: 1800, 1: 1900, 2: 1900, 5: 1900, 6: 1900, 3: 2000, 4: 2000, 7: 2000, 8: 2000 }[id[4]];
    return real(century + Number(id[1]), Number(id[2]), Number(id[3]));
  }
  const [, y, m, d] = text.match(/^((?:19|20)\d\d)[.\-/년](\d{1,2})[.\-/월](\d{1,2})일?\.?$/) ?? text.match(/^((?:19|20)\d\d)(\d\d)(\d\d)$/) ?? text.match(/^(\d\d)[.\-/년]?(\d{1,2})[.\-/월]?(\d{1,2})일?\.?$/) ?? [];
  if (!y) {
    return '';
  }
  return real(y.length === 4 ? Number(y) : Number(y) > 30 ? 1900 + Number(y) : 2000 + Number(y), Number(m), Number(d));
}
