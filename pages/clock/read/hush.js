// 전화번호와 주민등록번호는 어느 칸에 있든 표를 읽기 전에 지운다. 읽지도 돌려주지도 않는다
import { spaced } from '../../payslip/labels.js';

const PHONE = '(?:\\+?82[-. ]?\\(?0?|\\((?=0\\d{1,2}\\))0|0)(\\d{1,2})\\)?([-. ]{0,2})(\\d{3,4})([-. ]?)(\\d{4})';
const BORN = '\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])(?:\\s?[-–]\\s?(?:\\d{7}|\\d?\\*{1,7}|\\d{1,6}\\*{1,6})|[1-4]\\d{6})';
const SECRET = new RegExp(`(^|[^\\d.:-])(?:${PHONE}|${BORN})(?![\\d:])`, 'g');
const SAID = /((?:주민(?:등록)?번호|생년월일|계좌(?:번호)?|연락처|휴대(?:폰|전화)|핸드폰|전화(?:번호)?|HP)\s*[:：]?\s*)\d[\d*./년월일 -]{4,}/gi; // '생년월일: 900101'
const OLD = /([^\d.:-]\s*)(?:19[3-9]\d|200\d)([-./])\d{1,2}\2\d{1,2}(?!\d|[\sT]*\d{1,2}\s?[:시])/g; // '김보기⏎1990-01-01'
const isClock = x => Number(x) < 2400 && Number(x) % 100 < 60;
function wipe(all, ahead, area, gap, mid, gap2, last) {
  const isApart = Boolean(gap2 && (gap || all.includes(')')));
  const isPhone = area === '10' || isApart; // 붙여 쓴 '02345678' 은 사번이다
  const isTimes = /^ +$/.test(`${gap}${gap2}`) && isClock(mid) && isClock(last) && Number(mid) !== Number(last); // '02 0857 1804' 는 2일의 출근과 퇴근이다
  return area !== undefined && (!isPhone || isTimes) ? all : ahead;
}
const isDate = v => v[4] === '-' && v[7] === '-' && v.length < 20;
export function hush(rows) {
  if (!Array.isArray(rows)) {
    return rows;
  }
  const isBad = v => typeof v === 'string' && v.length > 7 && !isDate(v) && (v.search(SECRET) >= 0 || (v.length > 11 && (v.search(OLD) >= 0 || v.search(SAID) >= 0)));
  return rows.map(row => (Array.isArray(row) && row.some(isBad) ? row.map(v => (isBad(v) ? v.replace(SECRET, wipe).replace(OLD, '$1').replace(SAID, '$1') : v)) : row));
}
// 화면에 돌려줄 글. 계좌번호 꼴은 사번일 수도 있어 읽을 때는 두고 여기서 지운다
const ACCOUNT = /\d{2,6}-\d{2,6}-\d{4,}(?:-\d+)*/g;
export function tidy(given) {
  if (given.length < 40 && !/\d{4}|\s\s|^\s|\s$|[^ -~가-힣]/.test(given)) { // 거의 모두 '08:57 | 18:04' 다
    return given;
  }
  const text = spaced(given.length > 300 ? given.slice(0, 300) : given);
  return /\d{4}/.test(text) ? text.replace(ACCOUNT, '').trim() : text;
}
