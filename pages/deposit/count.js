// 몇 사람 몫인지, 몇 개를 샀는지. '2명', '두 박스', '외 1명', '+1', '부부'
import { tidy } from '../ship/people.js';

const WORDS = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const SAID = Object.keys(WORDS).join('|');
const UNIT = '(?:명|인분|인(?!실|용|조|승)|개(?!월|당|인|년)|박스|상자|세트|봉지|봉|팩|망|병|통(?!장)|판|포대|포기|포|구좌|좌|장|권|매|마리|켤레|자리|석|묶음|박)';
const LONG = '(?:인분|박스|상자|세트|봉지|포대|포기|구좌|마리|켤레|자리|묶음)';
const ORDER = '(?:요|이요|입니다|추가|더|부탁|신청|주문|참석|참가|주세요|주셔|줘|할게|할께|할래|하겠|합니다|살게|살래|구매|구입|예약|변경|수정|바꾸|바꿀|바꿔|바꿉|늘릴|늘려|줄일|줄여|입금|가능)';
const ALSO = '(?:송이|그루|다발|바구니|봉다리|셋트|벌|근(?!처|무)|줄(?!넘)|톳|접|갑|곽|컵|잔|족|box|ea|set)'; // '한송이', '한잔' 은 이름이나 별명이다. 숫자 뒤이거나 띄어 썼을 때만 단위다
const END = `(?=$|[^가-힣]|씩|${ORDER})`;
const SAYS = `(?=$|[^가-힣]|씩|(?:만|로|으로|도)?\\s?${ORDER})`; // '2박스로 할게요', '2개만 주세요'. '1박스만 왔어요' 는 아니다
const MANY = new RegExp(`(?:(\\d{1,3})\\s?(?:${UNIT}|${ALSO})${SAYS}|(?:^|[\\s,/(])(${SAID})(?:\\s?${LONG}${SAYS}|\\s(?:${UNIT}|${ALSO})${SAYS}|${UNIT}${END}))(?:씩)?`, 'gi'); // '한병도 참석', '한석만 신청' 은 이름이다
// 이름을 적은 분은 빼고 세는 말. '+82 10-…', '1+1', '해외1팀' 은 아니다. 맨 앞 글자는 이름의 것이라 되돌려 놓는다
const MORE = /(^|[^\d\s해국야시교참])\s*\(?\s*(?:(?:외|동반(?:자|인)?)\s*(\d{1,2}(?!\d)|(?:한|두|세|네)(?=\s?(?:명|분|사람)))|\+\s*(\d(?!\d|\s?[만천억원,])|\d\d(?=\s*[명인분])))\s*(?:[명인분]|사람)?\s*\)?/;
const MATE = /(^|[\s(,])(?:배우자|남편|아내|와이프|신랑|부인|아이|아들|딸|친구|애인|여자친구|남자친구)(?:\s?(?:포함|동반|함께|같이)|(?:이?랑|와|과|하고)\s?(?:함께|같이|참석|참가|갑니다|갈게요))\s*\)?/; // '(배우자 포함)' 은 두 사람이다
const AGES = /(?:어른|성인|대인|아이|어린이|소인|유아|아동|청소년)\s?(\d{1,2})\s?[명인]?(?!\d|\s?[세살])/g; // '어른 2 아이 1'
const TOTAL = new RegExp(`\\(?\\s*총\\s*(\\d{1,3})\\s?${UNIT}\\s*\\)?`); // '어른 2명 아이 1명 총 3명'
const APART = '(?![^()]*(?:추가|더|별도|따로|외|\\+))';
const INSIDE = [new RegExp(`(\\d{1,3}\\s?[명인])\\s*\\(${APART}[^()]*\\d[^()]*\\)`, 'g'), new RegExp(`((?:\\d{1,3}|${SAID})\\s?(박스|상자|세트|봉지|봉|팩|망|병|통|판|포))\\s*\\(${APART}(?:(?!\\2)[^()])*\\d(?:(?!\\2)[^()])*\\)`, 'g')];
const PAIR = /\(?\s*(?:부부|내외|커플)(?=$|[\s)\d,.!~+]|동반|참석|참가|이?요|입니다|예요|이에요|로|같이|함께)\s*(?:동반|참석|참가)?\s*\)?/; // '내외상사' 는 가게 이름이다

const LATE = new RegExp(`(?:\\d{1,3}|${SAID})\\s?${UNIT}\\s*(?:에서|말고|대신|추가\\s?(?:해서|하여)|→|->|=>|⇒)\\s*(?=.*(?:\\d|${SAID})\\s?${UNIT})(?!.*(?:취소|빼))`, 'g'); // '3박스 → 2박스', '3박스 말고 2박스' 는 나중 것이다

// 칸 하나에 적힌 수. 수가 아니면 undefined
export function countOf(x, any = false) { // any: 수량 칸이라 무엇이 붙어 있어도 수다. '2kg', '3단'
  const [, n, word] = tidy(x).match(new RegExp(`^(?:(\\d{1,3})|(${SAID}))\\s*(?:${UNIT}|${ALSO}${any ? '|[가-힣a-z]{1,3}' : ''})?(?:씩)?$`, 'i')) ?? [];
  return n ? Number(n) : WORDS[word];
}
// 글에서 수를 찾아 { count, rest: 그 말을 뺀 글 }. 적히지 않았으면 count 는 undefined
export function takeCount(text) {
  const all = INSIDE.reduce((x, shape) => x.replace(shape, '$1'), tidy(tidy(text).replace(LATE, ' ')));
  const [more, whole] = [all.match(MORE), all.match(TOTAL)];
  const base = more ? tidy(all.replace(MORE, '$1 ')) : all;
  const found = Array.from(base.matchAll(MANY));
  const ages = Array.from(base.matchAll(AGES));
  const [old, two] = [ages.length > 1, PAIR.test(base) || MATE.test(base)];
  if (!whole && !more && !old && !found.length && !two) {
    return { count: undefined, rest: all };
  }
  const own = old ? ages.reduce((n, x) => n + Number(x[1]), 0) : found.length ? found.reduce((n, x) => n + (x[1] ? Number(x[1]) : WORDS[x[2]]), 0) : two ? 2 : 1; // '사과 두 박스, 배 1박스' 는 세 개다
  const rest = tidy((old ? base.replace(AGES, ' ') : base).replace(TOTAL, ' ').replace(MANY, ' ').replace(PAIR, ' ').replace(MATE, '$1').replace(/\(\s*\)/g, ' '));
  return { count: whole ? Number(whole[1]) : own + (more ? WORDS[more[2]] ?? Number(more[2] ?? more[3]) : 0), rest };
}
