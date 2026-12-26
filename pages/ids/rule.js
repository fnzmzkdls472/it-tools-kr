// 번호 하나가 규칙에 맞는지 본다. 사업자등록번호, 주민등록번호와 외국인등록번호, 법인등록번호.
// 맞는 끝자리가 무엇인지는 어디에서도 알려 주지 않는다. 번호를 지어 주는 도구가 되면 안 된다(주민등록법 제37조 제1항 제4호, 출입국관리법 제33조의3)
// 셈하는 식은 전자정부 표준프레임워크의 EgovNumberCheckUtil.java 와 같다. 법령에는 식이 없다
const BIZ = [1, 3, 7, 1, 3, 7, 1, 3, 5];
const PERSON = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5];
const FIRM = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2];
// 이 날부터 새로 받은 주민등록번호는 뒤의 여섯 자리가 임의번호라 검사 숫자가 없다(주민등록법 시행규칙 제2조, 2020. 10. 5. 개정)
export const FREE = '2020-10-05';

const sum = (digits, by) => by.reduce((n, x, i) => n + x * Number(digits[i]), 0);
export const isForeign = digits => /[5-8]/.test(digits[6]);
const fits = {
  biz: x => (10 - (sum(x, BIZ) + Math.floor(Number(x[8]) * 5 / 10)) % 10) % 10 === Number(x[9]),
  person: x => (11 - sum(x, PERSON) % 11 + (isForeign(x) ? 2 : 0)) % 10 === Number(x[12]), // 외국인등록번호는 2를 더한다
  firm: x => (10 - sum(x, FIRM) % 10) % 10 === Number(x[12]),
};
export const SIZE = { biz: 10, person: 13, firm: 13 };
export const obeys = (kind, digits) => digits.length === SIZE[kind] && fits[kind](digits);

const pad = n => String(n).padStart(2, '0');
// 앞의 여섯 자리와 일곱째 자리로 태어난 날을 안다. 없는 날짜면 ''
export function bornOf(digits) {
  const century = { 1: 19, 2: 19, 5: 19, 6: 19, 3: 20, 4: 20, 7: 20, 8: 20, 9: 18, 0: 18 }[digits[6]];
  const [year, month, day] = [century * 100 + Number(digits.slice(0, 2)), Number(digits.slice(2, 4)), Number(digits.slice(4, 6))];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? `${year}-${pad(month)}-${pad(day)}` : '';
}

// 사업자등록번호 가운데 두 자리로 아는 구분
export function sortOf(digits) {
  const code = Number(digits.slice(3, 5));
  return code >= 90
    ? '개인 면세'
    : code && code < 80
      ? '개인 과세'
      : { 80: '단체 등', 81: '법인', 82: '비영리법인', 83: '국가·지자체', 84: '외국법인', 85: '법인 지점', 86: '법인', 87: '법인', 88: '법인', 89: '종교단체 등' }[code] ?? '';
}

// 시험 삼아 적은 번호. 모두 같은 숫자이거나 1234567890 처럼 차례로 적은 것
const isMade = x => /^(\d)\1+$/.test(x) || '01234567890123456789'.includes(x.slice(0, 10)) || (x.length === 10 && '01234567890123456789'.includes(x.slice(0, 9)));

// 숫자만 남긴 번호를 본다 → { state, born?, sort? }
// ok 맞음 / free 검사 숫자가 없는 번호(2020년 10월 5일 뒤 출생) / check 검사 숫자가 안 맞음 / short, long 자릿수 / zero 맨 앞의 0 이 빠짐(full: 0 을 넣은 것)
// date 없는 날짜 / late 아직 오지 않은 날 / old 1800년대 / made 시험 삼아 적은 번호
export function judge(kind, digits, today) {
  const size = SIZE[kind];
  if (digits.length !== size) {
    const full = digits.padStart(size, '0');
    // 0 이 빠지는 것은 2000년부터 2009년까지 태어난 분의 주민등록번호뿐이다. 날짜와 검사 숫자까지 맞을 때만 그렇게 본다
    if (kind === 'person' && digits.length >= 10 && digits.length < size && /[3478]/.test(full[6]) && bornOf(full)) {
      return obeys(kind, full) ? { state: 'zero', full, born: bornOf(full) } : { state: 'short', maybe: true }; // 날짜만 맞으면 그럴 수 있다고만 알린다
    }
    return { state: digits.length < size ? 'short' : 'long' };
  }
  if (isMade(digits)) {
    return { state: 'made' };
  }
  if (kind === 'person') {
    const born = bornOf(digits);
    const state = !born ? 'date' : born > today ? 'late' : born < '1900' ? 'old' : obeys(kind, digits) ? 'ok' : born >= FREE && !isForeign(digits) ? 'free' : 'check';
    return { state, born };
  }
  return { state: obeys(kind, digits) ? 'ok' : 'check', ...kind === 'biz' && { sort: sortOf(digits) } };
}
