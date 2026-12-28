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
  // '1,980,000(수습)', '150,000(3일)', "'620,000", '620,000.-', '*620,000', '620,000 KRW'
  const text = flat(x).replace(/^([^(]*\d원?)\((?![\d,.]+\)$)[^)]+\)$/, '$1').replace(/^['*=~≒약]+(?=[₩\\]?\d)|(?:,|\.-|[+?*!✓✔]+|krw)$/gi, '');
  if (!text) {
    return null;
  }
  if (/^(?:[-–—−]+|없음|해당없음)원?$/.test(text)) {
    return 0;
  }
  const [, minus, n] = text.match(/^[₩\\]?([-–−△▲(]?)[₩\\]?(\d[\d,]*(?:\.\d+)?|\.\d+)원?\)?-?$/) ?? [];
  if (/^\d{1,3}(?:\.\d{3})+$/.test(n ?? '') && !n.startsWith('0')) { // '620.000' 은 쉼표 대신 점을 찍은 것이다
    return Number(n.replace(/\./g, '')) * (minus ? -1 : 1);
  }
  if (n !== undefined) {
    // '620,00' 처럼 쉼표 뒤가 세 자리가 아니면 한 자리를 빠뜨린 것일 수 있다. 짐작하지 않는다
    const isEven = !n.includes(',') || /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$|^\d{1,4}(?:,\d{4})+$/.test(n);
    return isEven ? round(Number(n.replace(/,/g, '')) * (minus ? -1 : 1)) : Number.NaN;
  }
  const short = /^\d[\d,.]*[만억천]/.test(text) ? read(text) : Number.NaN;
  if (Number.isFinite(short)) {
    return short;
  }
  // 금액 하나의 앞뒤에 짧은 말이 붙은 것: '약 350,000', '620,000 지급완료', '현금 620,000', '620,000*'
  const [, around] = text.match(/^(?:약|현금|계좌|통장|선|총|계|합|금)?[₩\\]?(\d{1,3}(?:,\d{3})+|\d{4,8})원?[/]?(?:정|지급|지급완료|완료|지급함|이체|이체완료|입금|입금완료|현금|계좌|통장|예정|지급예정|확인|수습|인상)?$/) ?? [];
  return around === undefined ? Number.NaN : Number(around.replace(/,/g, ''));
}

// 시급이나 일급. 월급을 209로 나눈 값에는 소수가 있다. 자르면 곱해도 금액이 맞지 않는다
export function rateIn(x) {
  const n = typeof x === 'number' ? x : Number(flat(x).match(/^[₩\\]?(\d[\d,]*\.\d+)원?$/)?.[1].replace(/,/g, '') ?? won(x) ?? Number.NaN);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : 0;
}

// 시간이나 날수: 12.5, '12:30', '12시간 30분', '12시30분', '750분', 엑셀이 시각으로 담은 것(1899-12-30 이 0일이다). 비었으면 null, 아니면 NaN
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
  const [, h, m] = text.match(/^(\d+) ?(?::|시간?|h|hrs?) ?(\d{1,2})(?::\d\d| ?(?:분|m|min))?$/i) ?? [];
  if (h !== undefined) {
    return Number((Number(h) + Number(m) / 60).toFixed(4));
  }
  const [, only] = text.match(/^(\d[\d,]*(?:\.\d+)?) ?(?:분|min)$/i) ?? [];
  if (only !== undefined) {
    return Number((Number(only.replace(/,/g, '')) / 60).toFixed(4));
  }
  const [, n] = text.match(/^(\d[\d,]*(?:\.\d+)?|\.\d+) ?(?:시간|시|h|hr|hrs|일|회|공수)?$/i) ?? [];
  return n === undefined ? Number.NaN : Number(n.replace(/,/g, ''));
}

// 숫자만이 아니라 '16시간', '12:30', '2일' 처럼 단위까지 적은 칸. 그 단위. 숫자뿐이거나 시간이 아니면 빈 글
export function writtenUnit(x) {
  if (typeof x !== 'string' || !(hours(x) >= 0)) {
    return '';
  }
  const [, last = ''] = flat(x).match(/(:\d\d|시간?|분|min|hrs?|h|m|일|회|공수)$/i) ?? [];
  return /^(?:1899|19[0-2]\d)-/.test(x.trim()) ? '시간' : !last ? '' : ['일', '회', '공수'].includes(last) ? last : '시간';
}

// ---- 날짜와 달
function real(y, m, d) {
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCMonth() === m - 1 && day.getUTCDate() === d ? day.toISOString().slice(0, 10) : '';
}
const year = text => text.length === 2 ? 2000 + Number(text) : Number(text);
const LATE = 2050; // '93-03-03' 은 생년월일이지 2093년이 아니다
const DAY = /(?:^|[^\d.])(20\d\d|[2-9]\d) ?[.\-/년] ?(\d{1,2}) ?[.\-/월] ?(\d{1,2})(?!\d)/;
export function dayIn(x) {
  const text = spaced(x);
  const [, y, m, d] = text.match(DAY) ?? text.match(/(20\d\d)(\d\d)(\d\d)(?!\d)/) ?? [];
  return y && year(y) < LATE ? real(year(y), Number(m), Number(d)) : '';
}
// 일한 기간: '12/1~12/31', '12월 1일 ~ 12월 31일', '2026.12.01 - 2026.12.31'. 끝나는 날의 달로 본다
export const SPAN = /(?:^|[^\d.\-/])(?:(20\d\d|[2-4]\d) ?[.\-/년] ?)?(\d{1,2}) ?[.\-/월] ?(\d{1,2}) ?일? ?(?:~|∼|부터|[-–—]) ?(?:(20\d\d|[2-4]\d) ?[.\-/년] ?)?(?:(\d{1,2}) ?[.\-/월] ?)?(\d{1,2})(?: ?일)?(?: ?까지)?(?![\d.\-/])/;
export function spanIn(x) {
  const [, y, m, d, y2, m2, d2] = spaced(x).match(SPAN) ?? [];
  const month = Number(m2 ?? m ?? 0);
  return month > 0 && month < 13 && Number(d) < 32 && Number(d2) < 32 ? { month, year: y2 ?? y ? year(y2 ?? y) : 0 } : undefined;
}
// '2026년 12월분', '26.12월', '2026-12', '귀속:2026년12월' → '2026-12'. 해가 없으면 fallback 해
export function monthIn(given, fallback) {
  const span = spanIn(given);
  const text = spaced(given).replace(span ? SPAN : /(?!)/, ' ').replace(/\d ?(?:\/ ?4 ?)?분기/g, ' ');
  // 두 자리 해는 앞이 '숫자와 줄표' 가 아닐 때만 읽는다. '1993-03-03' 의 '03-03' 은 달이 아니다
  const [, long, brief, after] = text.match(/(?:(?:^|\D)(20\d\d)|(?:^|[^\d.\-/]|\D[.\-/])([2-4]\d)) ?(?:년도?|[.\-/]) ?(\d{1,2})(?: ?월|(?=\D|$))/) ?? [];
  const [, whole, tail] = after ? [] : text.match(/(20\d\d)(0[1-9]|1[0-2])(?!\d)/) ?? [];
  const [y, m] = [long ?? brief ?? whole, after ?? tail];
  const only = y ? undefined : text.match(/(?:^|\D)(\d{1,2}) ?월/)?.[1];
  const month = Number(m ?? only ?? span?.month);
  const full = y ? year(y) : m === undefined && only === undefined && span?.year ? span.year : fallback;
  return month >= 1 && month <= 12 && full > 2000 && full < LATE ? `${full}-${String(month).padStart(2, '0')}` : '';
}
const CENTURY = { 9: 1800, 0: 1800, 1: 1900, 2: 1900, 5: 1900, 6: 1900, 3: 2000, 4: 2000, 7: 2000, 8: 2000 };
// 주민등록번호처럼 생긴 것: '900101-1234567', '900101–1******', '(900101 1234567)', '9001011234567'. 어느 칸에 적혀 있든 명세서와 파일 이름에 들어가면 안 된다
const NUMBER = /\(?(^|[^\d])(\d\d)(0[1-9]|1[0-2])([0-2]\d|3[01])(?: ?[-\u2010-\u2015\u2212~∼_./·ㆍ,] ?| )?([\dxX*●○•])([\dxX*●○•]{6})(?!\d)\)?/;
const loose = /(^|[^\d])\d{6} ?[-\u2010-\u2015\u2212~∼_./·ㆍ,]? ?[\dxX*●○•]{7}(?!\d)/; // 달과 날이 이상해도 여섯 자리와 일곱 자리면
// 숫자로 담으면 앞의 0 이 사라진다. 2001년 10월 10일에 태어난 분의 번호는 열두 자리가 된다
const digits = x => typeof x !== 'number' ? spaced(x) : x > 0 && x < 1e5 ? String(x).padStart(6, '0') : x >= 1e9 && x < 1e13 ? String(x).padStart(13, '0') : String(x);
const keep = (_, before) => `${/[가-힣A-Za-z)\]]/.test(before) ? before : ''} `; // 번호 바로 앞의 글자는 이름의 끝 글자일 수 있다
// 글에서 그런 번호를 뺀다. '김보기/900101-1234567' → '김보기'
export function unnumbered(x) {
  let text = digits(x);
  if (!loose.test(text)) {
    return typeof x === 'number' ? String(x) : text;
  }
  while (loose.test(text)) {
    text = text.replace(NUMBER, keep).replace(loose, keep);
  }
  return text.replace(/[([]\s*(?:(?:주민|외국인)(?:등록)?(?:번호)?)?\s*[:：]?\s*(?:[)\]]|$)/g, ' ').replace(/^[^([]*[)\]]\s*$/, all => all.replace(/[)\]]/g, ' ')).replace(/^[\s/,|·:-]+|[\s/,|·:(-]+$/g, '').replace(/\s+/g, ' ').replace(/^(?:주민(?:등록)?|외국인(?:등록)?)번호$/, '');
}
// 생년월일. 1990-01-01, 900101, '90.1.1', 주민등록번호의 앞 일곱 자리로 세기를 안다. 모르면 빈 글
export function bornIn(x) {
  const text = digits(x).replace(/ /g, '');
  const id = text.match(/^(\d\d)(\d\d)(\d\d)[-.]?([0-9])[\d*xX●○]{0,6}$/);
  if (id && !/^(?:19|20)\d{6}$/.test(text)) {
    return real(CENTURY[id[4]] + Number(id[1]), Number(id[2]), Number(id[3]));
  }
  const whole = digits(x).match(NUMBER);
  if (whole) { // 번호 앞뒤에 다른 글이 있거나 줄표가 다른 것
    const [, , yy, mm, dd, first] = whole;
    return real((CENTURY[first] ?? (Number(yy) > 30 ? 1900 : 2000)) + Number(yy), Number(mm), Number(dd));
  }
  const [, y, m, d] = text.match(/^((?:19|20)\d\d)[.\-/년](\d{1,2})[.\-/월](\d{1,2})일?\.?$/) ?? text.match(/^((?:19|20)\d\d)(\d\d)(\d\d)$/) ?? text.match(/^(\d\d)[.\-/년]?(\d{1,2})[.\-/월]?(\d{1,2})일?\.?$/) ?? [];
  if (!y) {
    return '';
  }
  return real(y.length === 4 ? Number(y) : Number(y) > 30 ? 1900 + Number(y) : 2000 + Number(y), Number(m), Number(d));
}
