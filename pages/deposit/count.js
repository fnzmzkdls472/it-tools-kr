// 몇 사람 몫인지, 몇 개를 샀는지. '2명', '두 박스', '외 1명', '+1', '부부'
import { tidy } from '../ship/people.js';

const WORDS = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const SAID = Object.keys(WORDS).join('|');
const UNIT = '(?:명|인분|인(?!실|용|조|승)|개(?!월|당|인|년)|박스|상자|세트|봉지|봉|팩|망|병|통(?!장)|판|포대|포기|포|구좌|좌|장|권|매|마리|켤레|자리|석|묶음|박)';
const END = '(?=$|[^가-힣]|씩|요|이요|입니다|추가|더|부탁|신청|주문|참석|참가)';
const MANY = new RegExp(`(?:(\\d{1,3})|(?:^|[\\s,/(])(${SAID}))\\s?${UNIT}${END}(?:씩)?`, 'g');
// 이름을 적은 분은 빼고 세는 말. '+82 10-…', '1+1', '해외1팀' 은 아니다. 맨 앞 글자는 이름의 것이라 되돌려 놓는다
const MORE = /(^|[^\d\s해국야시교])\s*\(?\s*(?:외\s*(\d{1,2})(?!\d)|\+\s*(\d(?!\d)|\d\d(?=\s*[명인분])))\s*[명인분]?\s*\)?/;
const PAIR = /\(?\s*(?:부부|내외|커플)(?=$|[\s)\d,.!~]|동반|참석|참가|이?요|입니다|예요|이에요|로|같이|함께)\s*(?:동반|참석|참가)?\s*\)?/; // '내외상사' 는 가게 이름이다

// 칸 하나에 적힌 수. 수가 아니면 undefined
export function countOf(x) {
  const [, n, word] = tidy(x).match(new RegExp(`^(?:(\\d{1,3})|(${SAID}))\\s*(?:${UNIT})?(?:씩)?$`)) ?? [];
  return n ? Number(n) : WORDS[word];
}
// 글에서 수를 찾아 { count, rest: 그 말을 뺀 글 }. 적히지 않았으면 count 는 undefined
export function takeCount(text) {
  const all = tidy(text);
  const more = all.match(MORE);
  if (more) {
    return { count: 1 + Number(more[2] ?? more[3]), rest: tidy(all.replace(MORE, '$1 ')) };
  }
  const found = Array.from(all.matchAll(MANY));
  if (found.length) { // '사과 두 박스, 배 1박스' 는 세 개다
    return { count: found.reduce((n, x) => n + (x[1] ? Number(x[1]) : WORDS[x[2]]), 0), rest: tidy(all.replace(MANY, ' ').replace(PAIR, ' ').replace(/\(\s*\)/g, ' ')) };
  }
  return PAIR.test(all) ? { count: 2, rest: tidy(all.replace(PAIR, ' ')) } : { count: undefined, rest: all };
}
