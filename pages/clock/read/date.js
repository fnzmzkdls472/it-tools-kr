// 칸 하나에 적힌 날짜를 읽는다. 해나 달이 없으면 0 으로 둔다. 어느 해 어느 달인지는 month.js 가 정한다
import { date, parts } from '../../phone/core/day.js';

// 전각을 반각으로, 여러 가지 물결과 줄표를 하나로
export function clean(x) {
  if (typeof x !== 'string') {
    return x === null || x === undefined ? '' : String(x);
  }
  return /^[\x20-\x7E가-힣]*$/.test(x) ? x.trim() : x.replace(/ㅡ/g, '-').normalize('NFKC').replace(/\u110B/g, 'ㅇ').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[〜∼˜〰]/g, '~').replace(/[\u2010-\u2015\u2212\u2500]/g, '-').replace(/[→⇒➔➜]/g, '~').replace(/[^\S\n]+/g, ' ').trim();
}

// 날짜를 1970년부터 센 날수로. 6만 줄을 빨리 셈하려고 날수로 다룬다
const EPOCH = 25569; // 엑셀의 1970-01-01
const counted = new Map();
export function numberOf(y, m, d) {
  const key = y * 512 + m * 32 + d;
  let n = counted.get(key);
  if (n === undefined) {
    n = Date.UTC(y, m - 1, d) / 864e5;
    counted.set(key, n);
  }
  return n;
}
const texts = new Map();
export function textOf(n) {
  let text = texts.get(n);
  if (text === undefined) {
    text = date(1970, 1, 1 + n);
    texts.set(n, text);
  }
  return text;
}
export const dayNumber = text => numberOf(...parts(text));
export const weekOf = n => '목금토일월화수'[((n % 7) + 7) % 7];
export const daysIn = (y, m) => numberOf(y + (m === 12 ? 1 : 0), (m % 12) + 1, 1) - numberOf(y, m, 1);

const WEEKS = { mon: '월', tue: '화', wed: '수', thu: '목', fri: '금', sat: '토', sun: '일', 月: '월', 火: '화', 水: '수', 木: '목', 金: '금', 土: '토', 日: '일' };
const WEEK = '[월화수목금토일](?:요일)?|[月火水木金土日](?:曜日)?|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?';
const ONLY = new RegExp(`^[([]?\\s*(${WEEK})\\s*[)\\]]?$`, 'i');
const weekIn = text => text ? WEEKS[text.toLowerCase().slice(0, 3)] ?? WEEKS[text[0]] ?? text[0] : '';
// 요일만 적힌 칸: '화', '(화)', '화요일', 'Tue'
export const weekOnly = given => typeof given === 'string' && given.length < 12 && !/^\s*[\dA-EG-LN-RUVX-Z가-글]/.test(given) ? weekIn(clean(given).match(ONLY)?.[1]) : '';

const AFTER = `(?:\\s*일(?!요일))?\\s*[.,]?\\s*(?:[([]?\\s*(${WEEK})(?![가-힣a-z])\\s*[)\\]]?)?`;
const make = body => new RegExp(`^(?:[([]?\\s*(${WEEK})\\s*[)\\]]?\\s*)?${body}${AFTER}`, 'i');
const FULL = make('\'?((?:19|20)\\d\\d)\\s*(?:[-./,\\s]|년도?)\\s*(\\d{1,2})\\s*(?:[-./,\\s]|월)\\s*(\\d{1,2})(?!\\d|\\s*(?:주|째|번|명|건))');
const EIGHT = make('((?:19|20)\\d\\d)(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])(?=\\D|$|\\d{4}(?:\\d\\d)?$)');
const BRIEF = make('\'?([2-4]\\d)\\s*(?:[-./]|년)\\s*(\\d{1,2})\\s*(?:[-./]|월)\\s*(\\d{1,2})(?!\\d)');
const WEST = make('(\\d{1,2})\\s*[-./]\\s*(\\d{1,2})\\s*[-./]\\s*((?:19|20)\\d\\d)(?!\\d)');
const SHORT = make('(0?[1-9]|1[0-2])\\s*[-./]\\s*(\\d{1,2})\\s*[-./]\\s*([2-4]\\d)(?![\\d:])'); // '12/01/26'
const MONTH = make('(\\d{1,2})\\s*(?:[/]|월)\\s*(\\d{1,2})(?![\\d:/]|\\s*(?:주|째|번|명|건))');
const DOTTED = make('(\\d{1,2})\\s*[-.]\\s*(\\d{1,2})(?![\\d:])');
const DAY = make(`(\\d{1,2})(?=\\s*$|\\s*일(?![가-힣])|\\s*일?\\s*[,([]|\\s+(?:${WEEK})(?![가-힣])|[화수목금토](?![가-힣])|일\\s*(?:${WEEK})(?![가-힣]))`); // '12월' 은 12일 월요일이 아니다
const isDay = (m, d, y = 0) => m >= 1 && m <= 12 && d >= 1 && d <= (y ? daysIn(y < 100 ? y + 2000 : y, m) : m === 2 ? 29 : 30 + ((m + (m > 7 ? 1 : 0)) % 2)); // 11월 31일은 없는 날이다

// 'Dec 1', '01-Dec-2026', 'December 2026' 의 달 이름을 숫자로
const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const ENGLISH = /(?:(?:^|[^\d:])(\d{1,2})(?:st|nd|rd|th)?[\s./-]*)?\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?(?:[\s./-]*(\d{1,2})(?:st|nd|rd|th)?(?![\d:]))?(?:[\s,./-]*((?:19|20)\d\d))?/gi;
export function english(text) {
  return /[a-z]{3}/i.test(text)
    ? text.replace(ENGLISH, (all, a, name, b, said) => {
      const y = said ?? (a && /^[2-4]\d$/.test(b) ? `20${b}` : ''); // '1-Dec-26'
      const [m, d] = [MONTHS.split('|').indexOf(name.slice(0, 3).toLowerCase()) + 1, a ?? b];
      return !d && !y && all.trim() !== text.trim() ? all : ` ${y ? `${y}년 ` : ''}${m}월${d ? ` ${d}일` : ''}`; // 시트 이름 'Dec' 는 달이다
    }).trim()
    : text;
}

const kept = [new Map(), new Map()];
// 글에서 날짜 하나. { y, m, d, w, rest }. rest 는 날짜 뒤에 남은 글이다. sure 이면 날짜 칸이라 '12.3', '3', '1203', '261203' 도 날짜로 본다
export function dateIn(given, sure = true) {
  const store = kept[Number(sure)];
  let found = store.get(given);
  if (found === undefined) {
    found = typeof given === 'number' ? ofNumber(given, sure) : ofText(english(clean(given)), sure);
    store.size > 90000 && store.clear();
    store.set(given, found);
  }
  return found;
}
function ofNumber(n, sure) {
  if (n >= 36526 && n < 73051 && sure) { // 2000년부터 2099년까지
    const [y, m, d] = parts(textOf(Math.floor(n) - EPOCH));
    const left = Math.round((n % 1) * 1440);
    return { y, m, d, w: '', rest: left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '' };
  }
  return sure && Number.isInteger(n) ? ofText(String(n), true) : null;
}
function ofText(given, sure) {
  const text = given.replace(/^\(([^()]*)\)$/, '$1');
  if (!text || text.length > 60 || !/\d/.test(text)) {
    return null;
  }
  const hit = (shape, y, m, d) => {
    const x = text.match(shape);
    const [a, b, c] = x ? [y ? Number(x[y]) : 0, m ? Number(x[m]) : 0, Number(x[d])] : [];
    return x && (m ? isDay(b, c, a) : c >= 1 && c <= 31) ? { y: a && a < 100 ? a + 2000 : a, m: b, d: c, w: weekIn(x[1] ?? x[x.length - 1]), rest: text.slice(x[0].length).replace(/^T(?=\d)/, '').trim() } : null;
  };
  const whole = hit(FULL, 2, 3, 4) ?? hit(EIGHT, 2, 3, 4) ?? hit(WEST, 4, 2, 3) ?? hit(BRIEF, 2, 3, 4) ?? hit(SHORT, 4, 2, 3) ?? hit(MONTH, 0, 2, 3);
  if (whole || !sure) {
    return whole;
  }
  if (/^\d{5}(?:\.\d+)?$/.test(text)) { // 서식이 사라진 엑셀 날짜가 글로 온 것
    return Number(text) >= 36526 && Number(text) < 73051 ? ofNumber(Number(text), true) : null;
  }
  const six = text.match(/^([2-4]\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/);
  if (six) {
    return { y: 2000 + Number(six[1]), m: Number(six[2]), d: Number(six[3]), w: '', rest: '' };
  }
  const four = text.match(/^(0?[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/);
  if (four) {
    return { y: 0, m: Number(four[1]), d: Number(four[2]), w: '', rest: '' };
  }
  return hit(DOTTED, 0, 2, 3) ?? hit(DAY, 0, 0, 2);
}

const TURNED = new RegExp(`^(${WEEK})\\s*[([]?\\s*(\\d{1,4}(?:\\s*[-/.년월]\\s*\\d{1,2}){0,2}\\s*일?)\\s*[)\\]]?$`, 'i'); // '월(7)', '화 12/8', 'TUE(2026-12-01)'
// 옆으로 늘어선 날짜의 머리 하나: 1, '1일', '1(화)', '01 화', '12/1', 진짜 날짜. 다른 글이 붙어 있으면 아니다. hasPack 이면 '0119', 1201 도 달과 날로 본다
export function axisDay(given, hasPack = false) {
  if (hasPack && /^(?:0?[1-9]|1[0-2])[0-3]\d$/.test(String(given).trim())) {
    return dateIn(String(given).trim().padStart(4, '0'), true);
  }
  if (typeof given === 'number' ? !(given >= 1 && given <= 31) && !(given >= 36526 && given < 73051) : typeof given !== 'string' || given.length > 24) {
    return null;
  }
  const [, w, body] = typeof given === 'string' ? clean(given).match(TURNED) ?? [] : []; // '월(7)', '화 12/8'
  const day = w ? { ...dateIn(body, true), w: weekIn(w) } : dateIn(given, true);
  return day?.d && !day.rest.replace(/^0?0:00(?::00)?$/, '') && (typeof given === 'number' ? Number.isInteger(given) : !/^\d{3,4}$/.test(given.trim())) ? day : null;
}

const SHEETS = /근무|근태|출근|출퇴근|출결|출석|일지|현황|기록|일일|일보/;
// 제목처럼 따로 적은 하루: '[12.03 목]', '■ 13일(금)', '13일(금) 근무현황'. 요일이나 '일' 이 없는 수는 아니다
export function loneDay(given) {
  const text = clean(given).replace(/^[^\d가-힣A-Za-z(']+|[\]>】」]+$/g, '');
  const x = text.length < 30 ? dateIn(text, true) : null;
  if (x && (x.m || x.w || /일/.test(text)) && (!x.rest || (x.w && !/\d/.test(x.rest)))) {
    return x;
  }
  const hint = SHEETS.test(text) && !/[※:]\s*\D*$/.test(text) ? hintIn(text) : null; // '일일 근무일지 (2026.12.15)', '1월 15일 출퇴근 현황'
  return hint?.d && !hint.from && !hint.isPrint ? { ...hint, rest: '' } : null;
}

// ---- 제목, 기간, 시트 이름, 파일 이름에서 해와 달을 찾는다
const PRINTED = /(?:출력|인쇄|작성|발행|조회|다운로드|내려받은|저장|생성|업데이트|수정|등록|발급|확인|결재|제출|지급|입금|납부|마감)\s*(?:일시|일자|날짜|연월일|년월일|일|시각|시간)?\s*[:：]?\s*(?:20)?\d\d\s*[-./년]\s*\d{1,2}\s*[-./월]\s*\d{1,2}(?:\s*일)?(?:\s*\d{1,2}:\d\d(?::\d\d)?)?/g;
const ASIDE = /(?:^|\s)(?:문서\s?번호|공지|알림|안내|문의|특이\s?사항|참고|메모|비고)\s*[:：].*|page\s*\d+\s*(?:\/|of)\s*\d+|\d+\s*\/\s*\d+\s*(?:쪽|페이지)/gi; // 표의 달과 상관없는 글
const Y = '(?:(20\\d\\d|\'?[2-4]\\d)\\s*(?:[-./]|년도?)\\s*)';
const PERIOD = new RegExp(`(?:^|[^\\d.])${Y}?(\\d{1,2})\\s*(?:[-./]|월)\\s*(\\d{1,2})\\s*일?\\s*\\.?\\s*(?:\\(?(?:${WEEK})\\)?)?\\s*(?:~|-|부터|에서)\\s*${Y}?(?:(\\d{1,2})\\s*(?:[-./]|월)\\s*)?(\\d{1,2})(?![\\d:])`, 'i');
const EIGHTS = /(?:^|\D)((?:20)?[2-4]\d)(\d\d)(\d\d)\s*[~-]\s*((?:20)?[2-4]\d)(\d\d)(\d\d)(?!\d)/;
const YM = /(?:^|[^\d.\-/])(?:(20\d\d|'[2-4]\d)\s*(?:년도?|[-./])\s*(\d{1,2})|([2-4]\d)\s*(?:년도?\s*(\d{1,2})|[-./]\s*(\d\d|\d(?=\s*월))))(?:\s*월|\.(?!\s*\d)|(?![\d.\-/:]))/; // '25.5' 는 스물다섯 시간 반이다
const SOLID = /(?:^|\D)(20\d\d)(0[1-9]|1[0-2])(?!\d)/;
const long = y => y ? Number(String(y).replace('\'', '')) % 2000 + 2000 : 0;
// { y, m, d, w, from: {y, m, d}, until: {y, m, d} }. 모르는 것은 0
export function hintIn(given) {
  const text = english(clean(given)).replace(PRINTED, ' ').replace(ASIDE, ' ');
  const none = { y: 0, m: 0, d: 0, w: '' };
  if (!/\d/.test(text)) {
    return none;
  }
  const eights = text.match(EIGHTS)?.slice(1).map((x, i) => (i % 3 ? Number(x) : long(x)));
  if (eights && isDay(eights[1], eights[2]) && isDay(eights[4], eights[5]) && [0, 1].includes(eights[3] - eights[0])) { // '20270104-231211' 의 뒤는 시각이다
    return { ...none, y: eights[0], m: eights[1], from: { y: eights[0], m: eights[1], d: eights[2] }, until: { y: eights[3], m: eights[4], d: eights[5] } };
  }
  const [, title] = text.match(/(?:^|\D)(20[2-4]\d)(?:\s*년|(?!\d))/) ?? [];
  const x = text.match(PERIOD);
  if (x && isDay(Number(x[2]), Number(x[3])) && Number(x[6]) <= 31 && Number(x[6]) > 0 && Number(x[5] ?? 1) <= 12) {
    const [m, last] = [Number(x[2]), Number(x[5] ?? x[2])];
    const y = long(x[1]) || (x[4] ? long(x[4]) - Number(last < m) : Number(title ?? 0));
    return { ...none, y, m, from: { y, m, d: Number(x[3]) }, until: { y: long(x[4]) || (y ? y + Number(last < m) : 0), m: last, d: Number(x[6]) } };
  }
  for (const part of text.replace(/(월)\s+(?=\d{1,2}\s*월)/, '$1|').split(/[|\n]| {2,}/)) { // 하루만 적힌 제목: '별빛국밥 12/24(목) 출근부', '2026년 12월 3일 목요일'
    const at = part.search(/(?:20)?\d\d\s*[-./년]\s*\d{1,2}\s*[-./월]\s*\d|\d{1,2}\s*(?:\/|월)\s*\d|(?:^|\D)20\d{6}(?!\d)/);
    const day = at < 0 ? null : dateIn(part.slice(at).replace(/^\D+/, ''), false);
    if (day) { // '기간: 2026-12-01 ~' 은 하루가 아니라 첫날이다
      return /기간|부터|~\s*$/.test(part) ? { ...none, y: day.y, m: day.m, from: { y: day.y, m: day.m, d: day.d } } : { y: day.y, m: day.m, d: day.d, w: day.w, isPrint: /\d:\d/.test(day.rest.replace(/^0?0:00(?::00)?$/, '')) };
    }
  }
  const ym = (text.match(YM) ?? text.match(SOLID) ?? []).slice(1).filter(Boolean);
  if (Number(ym[1]) >= 1 && Number(ym[1]) <= 12) {
    return { ...none, y: long(ym[0]), m: Number(ym[1]) };
  }
  const [, m] = text.match(/(?:^|\D)(1[0-2]|0?[1-9])\s*월/) ?? [];
  return { ...none, y: Number(title ?? 0), m: Number(m ?? 0) };
}
