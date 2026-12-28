const CHECK_WEIGHTS = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5];
// 이 날부터 새로 받은 번호는 뒤의 여섯 자리가 임의번호라 규칙으로 볼 수 없다(주민등록법 시행규칙 제2조, 2020. 10. 5. 개정)
const FREE_FROM = '2020-10-05';

interface GenderCenturyInfo {
  century: number
  gender: string
  foreigner: boolean
}

const GENDER_CODE_MAP: Record<string, GenderCenturyInfo> = {
  0: { century: 1800, gender: '여성', foreigner: false },
  9: { century: 1800, gender: '남성', foreigner: false },
  1: { century: 1900, gender: '남성', foreigner: false },
  2: { century: 1900, gender: '여성', foreigner: false },
  3: { century: 2000, gender: '남성', foreigner: false },
  4: { century: 2000, gender: '여성', foreigner: false },
  5: { century: 1900, gender: '남성', foreigner: true },
  6: { century: 1900, gender: '여성', foreigner: true },
  7: { century: 2000, gender: '남성', foreigner: true },
  8: { century: 2000, gender: '여성', foreigner: true },
};

export function getDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function formatRrn(raw: string): string {
  const d = getDigits(raw);
  return [d.slice(0, 6), d.slice(6)].filter(Boolean).join('-');
}

export interface RrnInfo {
  birthDate?: string
  late?: boolean // 아직 오지 않은 날
  age?: number
  gender?: string
  foreigner?: boolean
  checksumValid: boolean
  free?: boolean // 규칙으로 볼 수 없는 번호(2020년 10월 5일부터 태어난 내국인)
}

function parseBirthDate(digits: string): { iso: string; date: Date } | null {
  const info = GENDER_CODE_MAP[digits[6]];
  if (!info) {
    return null;
  }
  const year = info.century + Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const day = Number(digits.slice(4, 6));

  const date = new Date(year, month - 1, day);
  // 실제로 존재하는 날짜인지 확인 (예: 2월 30일 거름)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { iso, date };
}

function calcKoreanAge(birth: Date): number {
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday
    = now.getMonth() < birth.getMonth()
    || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) {
    age -= 1;
  }
  return age;
}

export function validateChecksum(digits: string): boolean {
  if (digits.length !== 13) {
    return false;
  }
  const n = digits.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += n[i] * CHECK_WEIGHTS[i];
  }
  // 외국인등록번호(일곱째 자리 5~8)는 같은 셈에 2를 더한다. 전자정부 표준프레임워크의 EgovNumberCheckUtil.java 와 같다
  const check = (11 - (sum % 11) + (n[6] >= 5 && n[6] <= 8 ? 2 : 0)) % 10;
  return check === n[12];
}

// 2000년부터 2009년까지 태어난 분의 번호는 0으로 시작해서, 엑셀이 숫자로 여기면 앞의 0이 사라진다. 0을 채웠을 때 그 사이의 날짜가 되는지 본다
export function lostZero(raw: string): boolean {
  const digits = getDigits(raw);
  return digits.length >= 10 && digits.length <= 12 && Boolean(parseBirthDate(digits.padStart(13, '0'))?.iso.startsWith('200'));
}

export function analyzeRrn(raw: string): RrnInfo | null {
  const digits = getDigits(raw);
  if (digits.length !== 13) {
    return null;
  }

  const info = GENDER_CODE_MAP[digits[6]];
  const parsed = parseBirthDate(digits);
  const late = Boolean(parsed && parsed.date > new Date());

  return {
    birthDate: parsed?.iso,
    late,
    age: parsed && !late ? calcKoreanAge(parsed.date) : undefined,
    gender: info?.gender,
    foreigner: info?.foreigner,
    checksumValid: validateChecksum(digits),
    free: Boolean(parsed && !info?.foreigner && parsed.iso >= FREE_FROM),
  };
}
