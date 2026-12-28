// 칸에 든 것이 글인지, 숫자인지, 시각인지, 날짜인지 어림한다
import { clean } from './date.js';

// '9시', '9시 반' 의 시. '휴게1 시작', '8시간', '1 시각' 의 것은 아니다
export const OCLOCK = '시(?!간|급|수|작(?!업)|점(?!심)|각|트|행|험|즌|스템|설|장|청)';
const CLOCKED = new RegExp(`\\d\\s?(?:[:;：]\\s?\\d|${OCLOCK})`);
const HOURLY = new RegExp(`^\\d{1,2}(?:\\s?${OCLOCK}|;\\d\\d(?!\\d))`);
// 칸에 든 것을 어림한다. 0 빈칸, 1 글, 2 숫자, 3 시각, 4 날짜, 5 날짜와 시각. 6만 줄을 빨리 지나가려고 앞 글자부터 본다
export function glance(v) {
  if (typeof v === 'number') {
    return v > 0 && v < 1 && isTimeOfDay(v, String(v)) ? 3 : 2;
  }
  if (typeof v !== 'string' || !v) {
    return 0;
  }
  const first = v.charCodeAt(0);
  if (first < 48 || first > 57) {
    if (first < 33 || first === 160) {
      const text = v.trim();
      return text ? glance(text) : 0;
    }
    if (first > 0xFF0F && first < 0xFF1A) { // 전각 숫자
      return glance(v.normalize('NFKC'));
    }
    return v.length < 60 && CLOCKED.test(v) ? 3 : 1;
  }
  if (v.length > 9 && /^\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d\d\s+\d/.test(v)) { // '12/1/2026 8:57:12 AM'
    return 5;
  }
  const fifth = v[4];
  if (v.length > 7 && (fifth === '-' || fifth === '.' || fifth === '/' || fifth === '년') && /^(?:18|19|20)\d\d.\s?\d{1,2}\s?[-./월]/.test(v)) {
    return v.startsWith('18') || v.startsWith('190') ? 3 : v.length > 11 && v.includes(':') ? 5 : 4;
  }
  if (v[2] === ':' || v[1] === ':' || v.includes(':')) {
    return /^\d{8}\s/.test(v) ? 5 : 3;
  }
  if (v.length > 12 && v[8] === ' ' && /^20\d{6}\s+\d{4,6}$/.test(v)) {
    return 5;
  }
  if (/^\d+(?:\.\d+)?$/.test(v)) {
    return v.length === 14 && v.startsWith('20') ? 5 : v.length === 8 && v.startsWith('20') ? 4 : /^0\.\d{3,}$/.test(v) && isTimeOfDay(Number(v), v) ? 3 : 2;
  }
  return HOURLY.test(v) ? 3 : /^\d{1,2}\s?[/월]\s?\d/.test(v) || /^[2-4]\d[.-]\s?\d{1,2}[.-]\s?\d{1,2}(?!\d)/.test(v) || /^\d{4}\.\s?\d/.test(v) ? 4 : 1;
}

// 0.378472 처럼 하루를 1로 적은 시각인가. 초까지 딱 떨어지지 않으면 비율이다: 0.8289(82.89%)
function isTimeOfDay(n, text) {
  const left = Math.abs(n * 86400 - Math.round(n * 86400));
  return left < 0.001 || left <= 43200 * 10 ** (2 - text.length) + 0.001;
}

export const isBlank = row => !row || row.every(x => x === '' || x === null || x === undefined || (typeof x === 'string' && !x.trim()));
export const cellText = v => (typeof v === 'number' ? String(v) : clean(v).replace(/\s+/g, ' '));
