// 열마다 무엇이 들었는지 본다. 엑셀은 CSV를 열면서 010 의 0 을 지우고 긴 번호를 1.23E+12 로 바꾸고 1-2 를 1월 2일로 바꾼다.
// 여기서는 값이 바뀔 만한 열은 글자로 두고, 계산할 숫자와 날짜만 숫자로 넣는다
import { serial } from '../phone/core/xlsx.js';

const LONG = 11; // 쉼표 없이 이만큼 길면 금액이 아니라 번호로 본다
const PLAIN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const COMMA = /^-?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/;
const PERCENT = /^-?(?:0|[1-9]\d*)(?:\.\d+)?%$/;
const DAY = /^(\d{4})(?:-|\/|\. ?|년 ?)(\d{1,2})(?:-|\/|\. ?|월 ?)(\d{1,2})(?:\.|일)?(?:[ T]+(오전|오후|AM|PM)? ?(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?: ?(AM|PM))?(Z|[+-]\d{2}:?\d{2})?)?$/i;
const NONE = /^(?:-|–|―|N\/?A|null|없음|해당 ?없음|합계|총계|소계|계|total)$/i;
const FORCED = /^="([^"]*)"$/; // 엑셀에서 글자로 보이게 하려고 ="0101234" 로 적는 프로그램이 있다

export const bare = text => FORCED.exec(text)?.[1] ?? text;

// '2027-01-04 09:30' → { n: 엑셀이 쓰는 숫자, time: 0 날짜만, 1 시와 분, 2 초까지 }. 없는 날이면 undefined
export function dayOf(text) {
  const found = text.length > 7 && text.length < 40 ? DAY.exec(text) : null;
  if (!found) {
    return undefined;
  }
  const [, y, m, d, before, h, min, s, after] = found;
  const [year, month, day] = [y, m, d].map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) {
    return undefined;
  }
  const half = before ?? after;
  const hour = Number(h ?? 0) % (half ? 12 : 24) + (/오후|PM/i.test(half ?? '') ? 12 : 0);
  if (Number(h ?? 0) > 24 || Number(min ?? 0) > 59 || Number(s ?? 0) > 59) {
    return undefined;
  }
  const date = serial(`${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  return { n: date + (hour * 3600 + Number(min ?? 0) * 60 + Number(s ?? 0)) / 86400, time: h === undefined ? 0 : Number(s ?? 0) ? 2 : 1 };
}
// 20261224 처럼 붙여 적은 날짜
export const packedDay = text => /^(?:19|20)\d{6}$/.test(text) ? dayOf(`${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`) : undefined;
export function numberOf(text) {
  if (PLAIN.test(text)) {
    return text.replace(/\D/g, '').length > 15 ? undefined : { n: Number(text) };
  }
  return COMMA.test(text) ? { n: Number(text.replaceAll(',', '')), comma: true } : PERCENT.test(text) ? { n: Number((Number(text.slice(0, -1)) / 100).toPrecision(14)), percent: true } : undefined;
}
const places = text => /\.(\d+)/.exec(text)?.[1].length ?? 0;

// 왜 글자로 두는지
const WHY = [
  ['zero', /^0\d+$/], // 010…, 06236
  ['long', new RegExp(`^\\d{${LONG},}$`)], // 송장 번호, 카드 번호
  ['day', /^\d{1,2}[-/]\d{1,2}$/], // 1-2, 3/4
  ['power', /^\d+E\d+$/i], // 12E10 같은 물건 번호
  ['forced', /^="/],
  ['mark', /^'\d/],
];

export const watch = () => ({ filled: 0, numbers: 0, days: 0, words: 0, none: 0, comma: 0, percent: 0, places: 0, time: 0, wide: 0, why: {}, gone: 0, phone: 0, zip: 0, packed: 0 });
export function note(stat, text) {
  if (text === '' || text === undefined) {
    return;
  }
  stat.filled += 1;
  if (typeof text === 'number') { // 숫자라고 적혀 있는 칸
    stat.numbers += 1;
    stat.wide = Math.max(stat.wide, String(text).length);
    return;
  }
  if (stat.wide < 60) {
    let wide = 0;
    for (let i = 0; i < text.length && wide < 60; i++) {
      wide += text.charCodeAt(i) > 0x10FF ? 2 : 1;
    }
    stat.wide = Math.max(stat.wide, wide);
  }
  const first = text.charCodeAt(0);
  if (!((first > 47 && first < 58) || first === 45 || first === 61 || first === 39)) { // 숫자, -, =, ' 로 시작하지 않으면 글이다
    stat[NONE.test(text) ? 'none' : 'words'] += 1;
    return;
  }
  const why = WHY.find(([, form]) => form.test(text))?.[0];
  if (why) {
    stat.why[why] = (stat.why[why] ?? 0) + 1;
  }
  const number = why ? undefined : numberOf(text);
  if (number) {
    stat.numbers += 1;
    stat.comma += number.comma ? 1 : 0;
    stat.percent += number.percent ? 1 : 0;
    stat.places = Math.max(stat.places, places(text));
    stat.phone += /^(?:1[016789]\d{7,8}|2\d{7,8}|[3-6]\d{7,9})$/.test(text) ? 1 : 0;
    stat.zip += /^\d{4}$/.test(text) ? 1 : 0;
    stat.packed += packedDay(text) ? 1 : 0;
    return;
  }
  const day = why ? undefined : dayOf(text);
  if (day) {
    stat.days += 1;
    stat.time = Math.max(stat.time, day.time);
    return;
  }
  stat.gone += /^\d(?:\.\d+)?E\+\d+$/i.test(text) ? 1 : 0; // 이미 1.23E+12 로 바뀌어 저장된 번호
  why || (stat[NONE.test(text) ? 'none' : 'words'] += 1);
}

// 열을 무엇으로 넣을지. { type: 'text' | 'number' | 'date', why: 글자로 두는 까닭, fix: 0 을 붙여 되돌릴 수 있는지 }
export function decide(stat, name = '') {
  const [why] = Object.entries(stat.why).sort((a, b) => b[1] - a[1])[0] ?? [];
  if (why) {
    return { type: 'text', why };
  }
  if (stat.gone) {
    return { type: 'text', why: 'gone' };
  }
  const solid = stat.numbers + stat.days;
  if (!solid || stat.words > solid * 0.1) {
    return { type: 'text' };
  }
  if (stat.numbers && !stat.comma && !stat.percent && !stat.places) {
    if (/전화|연락처|휴대폰|핸드폰|HP|phone|mobile|tel/i.test(name) && stat.phone >= stat.numbers * 0.8) {
      return { type: 'zero', why: 'phone' };
    }
    if (/우편/.test(name) && stat.zip) {
      return { type: 'zero', why: 'zip' };
    }
    const turn = /^(?:번호|순번|연번|no\.?)$/i.test(name) && stat.wide < 7; // 줄에 매긴 차례. 글자로 두면 1, 10, 2 로 늘어선다
    if (!turn && /번호|코드|바코드|code|no\.?$|id$/i.test(name) && !/수량|금액/.test(name)) { // 더하지 않을 숫자
      return { type: 'text', why: 'code' };
    }
    if (stat.packed === stat.numbers) {
      return { type: 'number', why: 'packed' };
    }
  }
  return { type: stat.days > stat.numbers ? 'date' : 'number' };
}

// 숫자를 어떻게 보일지. 엑셀의 숫자 꼴 글자다
export function formOf(stat, type) {
  if (type === 'date') {
    return ['yyyy-mm-dd', 'yyyy-mm-dd hh:mm', 'yyyy-mm-dd hh:mm:ss'][stat.time];
  }
  const tail = stat.places ? `.${'0'.repeat(Math.min(stat.places, 6))}` : '';
  return type !== 'number' ? '' : stat.percent > stat.numbers / 2 ? `0${tail}%` : stat.comma ? `#,##0${tail}` : '';
}

// 칸 하나를 넣을 값으로. 숫자면 숫자를, 아니면 글을 준다
export function valueOf(text, type) {
  if (typeof text === 'number') {
    return text;
  }
  const now = bare(text);
  if (type === 'number') { // 엑셀은 15자리까지만 센다. 더 길면 글자로 둔다
    return numberOf(now)?.n ?? (/^-?0\d+(?:\.\d+)?$/.test(now) && now.length < 16 ? Number(now) : now);
  }
  if (type === 'date') {
    return (dayOf(now) ?? packedDay(now))?.n ?? now;
  }
  if (type === 'zero') {
    return /^\d{4}$/.test(now) || /^\d{8,10}$/.test(now) ? `0${now}` : now;
  }
  return /^'\d/.test(now) ? now.slice(1) : now;
}
