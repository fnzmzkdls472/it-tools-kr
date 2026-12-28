// 이름표와 값이 나란한 줄에서 사람을 찾는다
import { cellText, glance } from './glance.js';
import { isRank, nameLike } from './names.js';
import { idOf, whoIn } from './who.js';
import { labelOf } from './words.js';

// '이름: 서노을     부서: 영어과', '번호: | 101 | 이름: | 김보기' 처럼 이름표와 값이 나란한 줄
const PART = /(이름|성\s*명|성함|직원명|사원명|직원|근로자명|근무자|사번|사원번호|번호|부서|소속|name|id|no|dept|department)\s*[:：]\s*([^:：|\n]*?)(?=\s{2,}|\s*[|,/\n]|\s+[가-힣a-z.]{1,6}\s*[:：]|$)/gi;
export function pairsIn(row) {
  const found = {};
  const put = (role, value) => {
    const text = cellText(value);
    text && !labelOf(text) && (found[role] ??= text);
  };
  row.forEach((v, c) => {
    if (glance(v) !== 1) {
      return;
    }
    const label = labelOf(v);
    if (label && ['name', 'id', 'dept', 'no'].includes(label.role)) {
      const next = row.findIndex((x, i) => i > c && glance(x) > 0 && x !== v);
      next > 0 && next < c + 12 && !labelOf(row[next]) && (!isRank(v) || nameLike(row[next])) && put(label.role, row[next]); // '김보기 | 사원 | 담당 | 점장' 의 담당은 이름이 아니다
    }
    else if (/[:：]/.test(v)) {
      for (const [, key, value] of v.replace(/[\u00A0]/g, ' ').matchAll(PART)) {
        const role = labelOf(key)?.role;
        value.trim() && ['name', 'id', 'dept', 'no'].includes(role) && put(role, value.trim());
      }
    }
  });
  const who = found.name ? whoIn(found.name) : null;
  const id = found.id ?? found.no ?? '';
  return who || (id && /\d/.test(id) && id.length < 16 && found.id) ? { name: who?.name ?? '', id: idOf(id) || who?.id || '', dept: found.dept ?? who?.dept ?? '' } : null;
}
// '사번 | 성명 | 부서' 바로 아래에 '1001 | 김보기 | 홀' 을 적은 두 줄
export function pairsUnder(above, below) {
  const said = above.map((v, c) => (glance(v) === 1 && labelOf(v) ? c : -1)).filter(c => c >= 0);
  const isRow = said.length * 2 > above.filter(v => glance(v)).length && !pairsIn(above); // '성명 | 김보기' 처럼 옆으로 적은 줄이 아닌 것
  return isRow ? pairsIn(said.flatMap(c => (glance(below[c]) && !labelOf(below[c]) ? [above[c], below[c]] : []))) : null;
}
// 날짜 줄 아래에 끼운 '번호: | 101 | 이름: | 김보기' 줄
export const cardIn = row => (row.some(v => glance(v) === 1 && /[:：]\s*$/.test(v)) ? pairsIn(row) : null);
