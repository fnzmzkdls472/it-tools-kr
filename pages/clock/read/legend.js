// 표 곁에 적은 기호 풀이로 한 글자의 뜻을 안다: '※ 비 = 비번(쉬는 날)', '연: 연차, 반: 반차', '기호 | ○ | 휴무'.
// 그 글자만 든 칸에 뜻을 붙여 둔다. 사람을 줄여 부른 말일 수 있으니 뜻에 그 글자가 든 것과 부호, 알파벳만 본다
import { glance } from './glance.js';
import { wordOf } from './words.js';

const SIGN = '가-힣A-Za-z○●◎△▲▽▼×☆★◇◆□■＊*/@#';
const PAIR = new RegExp(`(?:^|[\\s,.·|※*(\\[<])([${SIGN}])\\s*(?:[:：=→-]|표시는|표는|는|은)\\s*([가-힣]{2,8})`, 'g');
const CODE = new RegExp(`^\\s*([${SIGN}])\\s*$`);
const DAYS = /^[월화수목금토일]$/;
const isSaid = (code, said) => (!/[가-힣]/.test(code) || (said.includes(code) && !DAYS.test(code))) && ['off', 'away', 'late', 'miss'].includes(wordOf(said));

export function explain(rows) {
  const meant = new Map();
  const put = (code, said) => isSaid(code, said) && !meant.has(code) && meant.set(code, `${code}(${said})`);
  for (const row of rows) {
    const cells = row.filter(v => glance(v) === 1);
    row.forEach(v => typeof v === 'string' && v.length > 3 && v.length < 200 && [...v.matchAll(PAIR)].forEach(([, code, said]) => put(code, said)));
    cells.length && cells.length < 21 && cells.length % 2 === 0 && row.every(v => glance(v) < 2) && cells.forEach((v, i) => i % 2 === 0 && CODE.test(v) && /^\s*[가-힣]{2,8}(?:\s*\(.*\))?\s*$/.test(cells[i + 1]) && put(v.trim(), cells[i + 1].replace(/\(.*/, '').trim()));
  }
  return meant.size ? rows.map(row => row.map(v => (typeof v === 'string' && v.length < 6 && meant.get(v.trim())) || v)) : rows;
}
