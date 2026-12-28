// 표에 딸렸지만 기록은 아닌 줄: 합계 줄과 표 아래에 붙은 글
import { SURNAMES, personLike } from '../../mask/words.js';
import { flat, spaced } from '../../payslip/labels.js';
import { glance } from './glance.js';
import { labelOf, wordOf } from './words.js';

const TOTAL = /^(?:총|전체)?(?:(?:나온|일한|근무한|출근한|쉰|안나온|빠진)날(?:수)?(?:[:：]?\d+일?)?|(?:출근|근무|투입|출역)(?:인원|인원수|자수|한?사람수)|현원|합계|소계|총계|총합|합산|누계|월계|일계|주계|계|평균|총합계|총원|총인원|인원|인원수|총시간|합|모두|모두몇명|몇명|명수|total|sum|average|subtotal|grandtotal)(?:\((?:명|인원|시간|분)\))?$/i;
// 엑셀의 부분합과 피벗 표가 끼우는 줄: '김보기 요약', '2026-12-01 평균'. '근태 요약' 은 제목이다
const BRIEF = /^(?:([가-힣]{3,4})|[A-Z]+(?: [A-Z]+)+|(?:\d{2,4}\s?[-./년]\s?)?\d{1,2}\s?[-./월]\s?\d{1,2}\s?일?) (?:요약|평균|개수|최대값|최댓값|최소값|최솟값|total)$/;
function isBrief(text) {
  const [found, name] = text.match(BRIEF) ?? [];
  return Boolean(found) && (!name || (SURNAMES.includes(name[0]) && personLike(name)));
}
const sums = new Map();
export function isSum(given) {
  if (typeof given !== 'string' || !given || given.length > 40) {
    return false;
  }
  let found = sums.get(given);
  if (found === undefined) {
    found = readSum(given);
    sums.size > 50000 && sums.clear();
    sums.set(given, found);
  }
  return found;
}
function readSum(given) {
  const text = flat(given).replace(/^[*※■▶◆<[(]+|[>\])]+$/g, '');
  // '1주 소계', '남산들 합계', '소계(김보기)', '1월 계:', '합계|20일', '총 근무시간 합계'
  return TOTAL.test(text) || isBrief(spaced(given)) || /^(?:합계|소계|총계|총합계|누계|월계|평균)[(:[\d]/.test(text) || /^.{1,14}(?:합계|소계|총계|누계|월계|총합)(?:[(:].*)?$/.test(text) || /^\d{1,2}(?:월|주|주차)계(?:[:(].*)?$/.test(text);
}

// 표에 딸린 글로 시작하는 줄: '작성일 2027-01-04', '- 1 / 1 -', '비고: …'
const FOOT = /^\s*(?:(?:특이\s?사항|비고|참고|메모|유의|공지|알림|문의|안내)\s*[:：]|-\s*\d+\s*(?:\/\s*\d+\s*)?-\s*$|(?:작성|확인|결재|출력|인쇄|발행|승인|검토|조회|저장|제출|다운로드|추출)\s?(?:(?:일시|일자|일|자|란|인|조건|기간)(?![가-힣])|[:：])|문서\s?번호|월\s*합|누적|page\s*\d|\d+\s*\/\s*\d+\s*(?:쪽|페이지))/i;
// 곁에 날짜나 시각이 따로 없을 때만 딸린 글이다: '※ 지각은 …', '이상 없음', '총 근무시간 : 162:30', '지각 기준 09:10'. '★김보기 | 12/1 | 09:00' 은 기록이다
const NOTE = /^\s*(?:※\s*\S|이상\s?(?:없음|끝|입니다)|이상\s무|총\s?[가-힣]{2,6}\s*[:：]\s*\d|[가-힣]{2,4}\s?기준\s*[:：]?\s*\d)/;
const LONE = /^\s*(?:[★▶]\s*\S|이상무\s*$)/; // 다른 칸이 모두 비었을 때만
const SIGN = /^\s*(?:확인|승인|검토|이상|결재|서명)\s*[.:：]?\s*$/;
const SHIFT = '(?:[A-Z]{1,3}\\d?|[A-Z가-하]조|주간|야간|오픈|미들|마감|평일|주말)\\s*';
const SPAN = '\\d{1,2}(?::\\d\\d|시)?\\s*[~-]\\s*\\d{1,2}(?::\\d\\d|시)?\\s*';
const CODE = new RegExp(`^\\s*${SHIFT}[:：=]\\s*${SPAN}`, 'i'); // 'D : 09:00~18:00 | OFF : 휴무'
const CODES = new RegExp(`^\\s*${SHIFT}[:：=]?\\s*${SPAN}[/,·]\\s*${SHIFT}[:：=]?\\s*${SPAN}`, 'i'); // '주간 09:00~18:00 / 야간 22:00~07:00'
export const isNotice = v => FOOT.test(v) || CODES.test(v);
// 근무조마다 한 번씩만 적은 줄. '주간: 09:00~18:00 | 주간: 09:00~18:10' 은 날마다의 기록이다
function isLegend(cells) {
  const names = cells.map(x => String(x).split(/[:：=]/)[0].trim());
  return cells.every(x => /[:：=]/.test(x)) && new Set(names).size === cells.length;
}
const isPacked = v => glance(v) === 2 && /^[1-9]\d{2,3}$/.test(v) && Number(v) % 100 < 60 && Number(v) < 2700 && !/^20[23]\d$/.test(v); // 1804. 2027 은 해다
const firstOf = row => row?.find(v => glance(v) > 0);
export function isFoot(row) {
  const v = firstOf(row);
  if (typeof v !== 'string') {
    return false;
  }
  if (LONE.test(v) || NOTE.test(v) || SIGN.test(v)) {
    const most = LONE.test(v) ? 0 : 2;
    return row.every(x => x === v || glance(x) <= most) && !(SIGN.test(v) && row.some(isPacked)); // 줄마다 '서명' 이라 적힌 칸이 맨 앞인 표가 있다
  }
  return (isNotice(v) && (FOOT.test(v) || row.every(x => x === v || !glance(x)))) || (CODE.test(v) && isLegend(row.filter(x => glance(x) > 0)));
}
// '출근 | 20 | 지각 | 1 | 결근 | 0', '시급 | 11000 | 주휴 | 8시간', '출근 20일 | 휴무 8일' 처럼 말과 수를 번갈아 적은 줄. '출근 | 9 | 퇴근 | 18' 은 기록이다
const EACH = /^\s*[가-힣]{2,6}\s*[:：]?\s*\d+(?:\.\d+)?\s*(?:일|회|번|건|명)\s*$/;
const isSaid = v => glance(v) === 1 && !/^\s*[월화수목금토일]\s*$/.test(v) && Boolean(labelOf(v) || wordOf(v));
export function isCounts(row) {
  if (!isSaid(firstOf(row))) {
    return false;
  }
  const cells = row.filter(v => glance(v) > 0);
  if (cells.length > 1 && cells.every(v => typeof v === 'string' && EACH.test(v) && isSaid(v))) {
    return true;
  }
  const [words, values] = [0, 1].map(k => cells.filter((v, i) => i % 2 === k));
  return cells.length > 3 && words.length === values.length && words.every(isSaid) && values.every(v => /^\s*[\d:.,]+\s*(?:일|회|시간|분|원|명|건)?\s*$/.test(v)) && !words.some(v => labelOf(v)?.role === 'out');
}
export const isAside = row => isFoot(row) || isSum(firstOf(row)) || isCounts(row);
