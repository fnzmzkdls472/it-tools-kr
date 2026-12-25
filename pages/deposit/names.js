// 통장에 찍힌 이름과 명단의 이름을 견준다. 통장에는 '10월회비김보기', '김보기(엄마)', '주식회사보기상' 처럼 덧붙거나 잘린 이름이 찍힌다
import { SURNAMES } from '../mask/words.js';
import { tidy } from '../ship/people.js';

export { tidy };

// ---- 견줄 때 쓰는 글자만 남긴다. 회사를 나타내는 말은 앞에도 뒤에도 붙고, 잘리기도 한다
const COMPANY = /(?:주식|유한|유한책임|합자|합명|농업)회사(?:법인)?|(?:사단|재단|의료|학교|종교|영농조합|영어조합|농업회사)법인|\((?:주|유|합|사|재|의|학|복|자)\)|(?:^|\s)[주유]\)/g;
const CUT = /(?:주식회?|유한회?)$/; // '보기상사주식회'
const lower = text => tidy(text).normalize('NFKC').toLowerCase();
const only = text => text.replace(/[^\p{L}\p{Nd}]/gu, '');
export function plain(text) {
  const all = lower(text);
  const rest = only(all.replace(COMPANY, ''));
  const cut = rest.replace(CUT, '');
  return (cut.length > 1 ? cut : rest) || only(all); // '김유한' 은 사람이다
}
const wordsOf = text => lower(text).replace(COMPANY, ' ').split(/[^\p{L}\p{Nd}]+/u).filter(Boolean);
export const isCompany = text => lower(text).search(COMPANY) >= 0 || (only(lower(text)).length > 3 && CUT.test(only(lower(text))));

export const isPerson = text => /^[가-힣]{2,4}$/.test(text);
export const isSurname = text => SURNAMES.includes(text[0]);
// '(주)' 를 적지 않아도 가게나 회사인 줄 알 수 있는 이름
export const isFirm = text => isCompany(text) || /.(?:상사|상회|식품|유통|산업|건설|전자|기업|물산|무역|마트|상점|학원|교실|카페|약국|의원|병원|식당|치킨|미용실|헤어|공방|인쇄|기획|디자인|테크|시스템|컴퍼니|스토어)$/.test(plain(text));

// ---- 이름에 덧붙여 적는 말. 이것만 남으면 그 사람이 틀림없다. 긴 말이 앞에 있어야 한다('부장' 이 '부' 보다 먼저다)
const MONEY = '십일조|(?:감사|주일|주정|건축|선교|구제|절기|추수감사|맥추감사|성탄|부활절|신년)헌금|(?:월|연|년|정기|정|가입|입|참가|특별|미납|밀린|추가|선납|1인|2인)?(?:회비|회차|수강료|원비|교육비|학원비|수업료|강습비|강의료|관비|레슨비|교습비|월세|임대료|관리비|임차료|참가비|교재비|재료비|특강비|차량비|급식비|도복비|심사비|승급비|물품대금?|물품대|대금|잔금|계약금|선금|중도금|보증금|찬조금?|후원금?|기부금?|성금|헌금|주문금?|주문|구매|공구|공동구매|택배비?|배송비|결제금액|금액)';
const DONE = '입금자명?|예금주|보낸분|보내는분|입금|송금|이체|납부|납입|결제|선납|완납|미납분?|정산|완료|보냄|보냅니다|드림|올림|입니다';
const KIN = '어머니|어머님|어머|아버지|아버님|엄마|아빠|모친|부친|할머니|할아버지|할머님|할아버님|보호자|학부모|부모님?|가족|언니|누나|오빠|동생|이모|고모|삼촌|배우자|남편|아내|자녀|본인|첫째|둘째|셋째|막내';
const TITLE = '신규|기존|재등록|신입생?|재원생|학생|어린이|원생|회원님?|고객님?|선생님?|대표이사|대표님?|사장님?|총무님?|회장님?|부장|과장|대리|팀장|이사|실장|원장님?|기사님?|단원|선수|담당';
const WHEN = '\\d{2,4}(?:년도?|학년도)|\\d{1,2}(?:월분|월달|월치|월|개월분?|개월치|일자?|주차|회차|회분|분기)|[1-4]분기|상반기|하반기|(?:한|두|세|석)달(?:치|분)?|이번달|다음달|지난달|당월|전월';
const WHERE = '\\d{1,4}(?:학년|학번|반|기수|기|차|동|층|호실|호|번|조|팀)|[초중고](?:등학교|등|학교)?\\d(?:학년)?|유치부|초등부|중등부|고등부|성인부|주니어|[a-z]반|[가-힣]반';
const BANK = '(?:국민|신한|우리|하나|농협|기업|산업|제일|씨티|한국씨티|부산|대구|광주|전북|경남|제주|케이|카카오|토스)(?:은행|뱅크)|농협|수협|신협|새마을금고|우체국|kb|nh|ibk|sc';
const WAY = '타행건별|타행|당행|타기관|전자금융|전자|스마트폰|스마트뱅킹|스마트|모바일뱅킹|모바일|인터넷뱅킹|인터넷|오픈뱅킹|오픈|폰뱅킹|텔레뱅킹|펌뱅킹|펌|공동망|간편|계좌|예약|즉시|일반|무통장|현금|창구|자동|대체|뱅킹|금융|이체|입금|송금|출금|건별|지로|atm기?|cd기?|cms|fbs?|ib|mb|sb|bz|pc|cc|f/b';
const PAY = '카카오페이|네이버페이|페이코|카카오|토스|toss';
const ONE = '외\\d{1,2}[명인분]?|부부|내외|모|부|형|맘|님|씨';
const NEAR = [WHEN, WHERE, MONEY, DONE, BANK, PAY, WAY, KIN, TITLE, ONE];
// 모임의 일이나 배우는 것. 두 글자 이름 옆에서는 가게 이름일 수 있어서('하늘피아노') 군말로 보지 않는다
const THINGS = '(?:송년|신년|총회|정모|모임|동창|동문|동호|산악|등산|여행|야유|소풍|체험|견학|캠프|행사|대회|공연|발표|연주|유니폼|단체복|운동복|도복|티셔츠|간식|도시락|회식|식사|급식|점심|저녁|교통|차량|셔틀|버스|숙박|입장|경조사|축의|조의|부의|장비|용품|코트|대관|구장|사물함|락커|라커|심사|승급|승단|검정|시험|접수|등록|이용|사용|시설|전기|수도|가스|난방|청소|공용|주차|적립|예치|수리|재료|교재|제작|인쇄|배달|운송|특강|방학|방과후|보충|종일|정규)(?:회비|비용|경비|비|료|금|값|회|때)?';
const LESSONS = '태권도|합기도|유도|검도|주짓수|복싱|수영|축구|농구|야구|배드민턴|테니스|탁구|볼링|골프|피아노|바이올린|첼로|플루트|기타|드럼|성악|보컬|음악|미술|발레|댄스|무용|요가|필라테스|헬스|줄넘기|체육|영어|수학|국어|한국어|과학|논술|한문|한자|중국어|일본어|코딩|바둑|체스|로봇|레고|서예|주산|암산|독서|속독|공부방|돌봄|학원|도장|교습소';
const any = list => new RegExp(`(?:${list.join('|')})`, 'g');
const [CHAFF, WIDE] = [any(NEAR), any([THINGS, MONEY, LESSONS, ...NEAR])];
// 직함과 직분. 이름 속에도 있는 글자들이라('고문정', '서기준') 남은 말이 이것뿐일 때만 군말로 본다
const RANK = /^(?:감사|고문|간사|재무|서기|위원장?|이사장|단장|반장|점장|소장|본부장|주임|차장|상무|전무|매니저|코치|감독|관장|사범|강사|교수|박사|목사|전도사|장로|권사|집사|성도|청년)님?$/;
const bare = (text, chaff) => text.replace(chaff, '').replace(/\d/g, '');
// 명단의 이름 앞에 적는 맡은 일이나 부르는 말. '총무 이하늘', '회원 정바다'
const ROLE = new RegExp(`^(?:${TITLE}|부회장|회계|정회원|준회원|조합원|동문|교인|수강생|직원|사원|고객|손님|거래처|매장)$`);
export const isRole = text => ROLE.test(text) || RANK.test(text);
const CITY = /^(?:국민|신한|우리|하나|기업|산업|제일|씨티|부산|대구|광주|전북|경남|제주)$/; // '은행' 을 떼고 적은 은행 이름
export const onlyChaff = text => bare(plain(text), WIDE) === ''; // '12월 회비' 처럼 이름이 없는 글
// 이름을 뺀 나머지에 모르는 말이 남는지. 숫자는 전화 끝자리나 날짜로 적은 것이라 모르는 말이 아니다. '보기클럽회비' 처럼 모임 이름이 붙기도 하지만 '박모름회비' 는 다른 분이다
const isClub = text => /^[가-힣]{2,6}(?:회비|경비|비용)$/.test(text) && !(isPerson(text.slice(0, -2)) && text.length === 5 && isSurname(text));
export const isChaff = (rest, wide = true) => rest.split('|').every(x => bare(x, wide ? WIDE : CHAFF) === '' || RANK.test(bare(x, CHAFF)) || CITY.test(bare(x, CHAFF)) || (wide && isClub(x)));

// 누구나 같은 이름으로 찍히는 것. 한 번 골랐다고 다음 것도 같은 사람은 아니다. '하나' 는 은행이지만 '하나산업' 은 회사다
export const isCommon = said => said.length < 2 || onlyChaff(said) || CITY.test(bare(said, WIDE));
// 보낸 분이 아니라 보낸 방법을 적은 글. '타행이체', '체크카드결제'
const WAYS = new RegExp(`^(?:${WAY}|체크카드|체크|카드|급여|이자|결제|자금|처리|환|뱅크|망)+$`);
export const isWay = text => WAYS.test(only(lower(text)));

// ---- 동과 호수. '101동 1203호', '101-1203', '302호', '304호월세', '가동 101호'. '2호점' 이나 '3호선' 은 아니다
const HO = '호실?(?!점|선(?!납|불|입)|차(?!임)|텔|프|기|봉|칭)'; // '302호선납' 은 302호다
export function unitOf(text) {
  const all = lower(text);
  const [, dong, ho] = all.match(/(?:^|\D)(\d{1,4})동(?:제)?\s*(\d{1,4})호?(?!\d|월|일|년)/) ?? all.match(/(?:^|\s)([1-9]\d{1,3})-(\d{3,4})(?![\d-])/) ?? [];
  if (ho) {
    return `${Number(dong)}-${Number(ho)}`;
  }
  const [, wing, door] = all.match(/(?:^|[^\p{L}\d])([a-z가나다라마바사아자차카타파하])(?:동\s*-?\s*|-)(\d{2,4})(?!\d|월|일|년)/u) ?? [];
  if (door) {
    return `${wing}-${Number(door)}`;
  }
  const [, down, room] = all.match(new RegExp(`(?:^|[^\\d-])(b|지하)?\\s*(\\d{1,4})${HO}`)) ?? [];
  return room ? `${down ? 'b' : ''}${Number(room)}` : '';
}

// ---- 명단의 이름 하나에서 견줄 것들: '김보기(초3)' → 김보기, '보기상사(대표 김보기)' → 보기상사 와 김보기
const UNIT = new RegExp(`(?:제?\\d{1,4}동\\s*)?(?:제|b|지하)?\\d{1,4}${HO}|(?:^|\\s)[1-9]\\d{1,3}-\\d{3,4}(?![\\d-])`, 'g');
export const noUnit = text => text.replace(UNIT, ' ');
const BRACKET = /[([{<]([^)\]}>]*)[)\]}>]?/g;
const LEAD = /^(?:제?\d{1,4}(?:학년|학번|호|기|반|회)|[초중고]\d|\d+)(?=[가-힣]{2})/; // '7기김보기', '초3김보기'
const TITLED = [
  /^([가-힣]{2,4})(?:(?:회원|고객|학생|원생|어린이|선생|대표|사장|총무|회장|원장|기사|어머|아버)님|회원|학생|원생|어린이|대표|사장|총무|회장|부장|과장|대리|팀장|실장|원장|어머니|아버지|엄마|아빠)$/,
  /^([가-힣]{3})(?:감사|고문|간사|재무|서기|위원장?|이사장|단장|반장|점장|소장|주임|차장|상무|전무|매니저|코치|감독|관장|사범|강사|교수|박사|목사|전도사|장로|권사|집사|성도|청년)님?$/,
  /^([가-힣]{3})(?:[초중고]\d|\d{1,4}(?:학년|학번|반|기|조|번))$/, // '김보기초3', '김보기7기'
  /^([가-힣]{3,4})[님씨맘]$/, // '김별님' 은 이름이 별님이다
  /^([가-힣]{2,4})(?:[a-z]|\d+)$/, // '김보기A', '김보기2', '김보기1234'
];
const untitled = word => TITLED.reduce((x, shape) => x.replace(shape, '$1'), word);
// '초3 김보기', '김보기 어머니' 처럼 군말을 빼면 이름 하나만 남는 것
function personIn(text) {
  const all = wordsOf(text);
  const words = all.filter(x => !isChaff(x, false) && !/^[a-z]$/.test(x));
  const word = words.length === 1 ? untitled(words[0].replace(LEAD, '')) : '';
  const shop = word.length === 2 && all.length > 1 && (!isSurname(word) || isCommon(word)) && !all.some(x => new RegExp(`^(?:${KIN}|${ONE})`).test(x)); // '학생 식당', '우리 이사' 는 가게 이름이다
  return isPerson(word) && !shop ? word : '';
}
// 괄호 안에 적은 다른 이름들. '(아빠 김형보)', '(부 문가람, 모 장다솔)', '(초3)' 은 이름이 아니다
function others(text) {
  const parts = wordsOf(text).filter(x => !isChaff(x)).map(x => x.replace(/^(?:엄마|아빠|어머니|아버지|보호자|대표이사|대표|모친|부친|모|부)(?=[가-힣]{3}$)/, '').replace(/^([가-힣]{3})(?:엄마|아빠|맘|어머니|아버지|모|부|대표|님)+$/, '$1'));
  return isPerson(parts.join('')) ? [parts.join('')] : parts; // '박 구름'
}
// '김보기/88/강남', '강남|김보기' 처럼 칸을 나누어 적은 것 가운데 이름
function pieceIn(text) {
  const parts = text.split(/[/|·]/).map(personIn);
  const men = parts.filter(x => x.length === 3 && isSurname(x));
  return parts.length > 1 && men.length === 1 ? men[0] : parts.length > 2 && men.includes(parts[0]) ? parts[0] : '';
}
// all: 적힌 그대로, main: 이름만, full: 이름에 붙여 적은 말까지('김보기초3', '하늘빌라1동'), more: 괄호 안에 적힌 다른 이름
export function keysOf(name) {
  const all = lower(name).replace(COMPANY, ' ').replace(/^\s*(?:\d{1,3}\s*[.)]|[\u119E\u110B\u1106])\s*/, '').replace(/\s*외\s*\d+\s*[명인]\s*$/, ''); // '1. 김보기' 의 차례 번호와 '김보기 외 1명' 의 뒷말
  const whole = all.replace(BRACKET, ' ');
  const full = plain(whole.replace(UNIT, ' ')) || plain(whole) || plain(name);
  const words = wordsOf(whole);
  const men = words.filter(x => x.length === 3 && isPerson(x) && isSurname(x) && !/[반팀]$/.test(x));
  const main = personIn(whole.replace(UNIT, ' ')) || pieceIn(whole.replace(UNIT, ' ')) || (men.length === 1 && !words.some(isFirm) ? men[0] : '') || full; // '새벽반 김보기' 에서 성이 있는 세 글자 이름은 하나뿐이다
  const both = words.length > 1 && (men.length === words.length || (words.length === 2 && men.length === 1 && isFirm(words.find(x => x !== men[0])))) ? words : []; // 한 칸에 적은 형제 '김보기, 김하늘' 과 '보기상사 김보기'
  const more = [...both, ...Array.from(all.matchAll(BRACKET)).flatMap(x => others(x[1]))].filter(x => (isPerson(x) || x.length > 3) && !/[반팀]$/.test(x) && x !== main && !isCommon(x));
  return { all: plain(all), main, full, more: Array.from(new Set(more)) };
}
// 입금자 이름에서 달과 돈 이름을 뺀 것. 지난달의 '정여름11월' 과 이번 달의 '정여름12월' 은 둘 다 '정여름' 이다
const DATED = any([WHEN, MONEY, DONE]);
export const coreOf = text => bare(plain(text), DATED);

// ---- 보낸 분이 스스로 적은 것. 이름을 찾은 다음에도 이 말들은 버리지 않는다
// 어느 달의 것인지. '11월회비' → 11, '10~12월' → 10, 11, 12, '10,11월' → 10, 11. 날짜('12월 3일')와 '12월세', '3월생' 은 달로 보지 않는다
const PAIR = /(?:^|\D)(\d{1,2})\s*월?\s*([~∼\-,.·/&])\s*(\d{1,2})\s*월(?![세생드급])/g;
const SOLE = /(?:^|\D)(\d{1,2})\s*월(?![세생드급])/g;
export function monthsIn(text) {
  const all = lower(text).replace(/\d{1,2}\s*월\s*\d{1,2}\s*일/g, ' ');
  const pairs = Array.from(all.matchAll(PAIR)).flatMap(([, a, mark, b]) => (/[~∼-]/.test(mark) && Number(a) < Number(b) && Number(b) < 13 ? Array.from({ length: b - a + 1 }, (_, i) => Number(a) + i) : [Number(a), Number(b)]));
  return Array.from(new Set([...pairs, ...Array.from(all.matchAll(SOLE), x => Number(x[1]))])).filter(n => n > 0 && n < 13);
}
// 회비가 아닌 다른 돈이라고 적었는지. title: 명단에서 받을 돈으로 읽은 칸의 제목. 거기에 같은 말이 있으면 그 돈이 맞다
const FEES = /회비|수강료|원비|교육비|학원비|수업료|강습비|관비|레슨비|교습비|월세|임대료|관리비/;
const OTHERS = ['찬조|후원|기부|성금', '보증|예치', '축의|조의|부의|경조', '가입|입회', '벌'];
const EXTRAS = ['유니폼|단체복|티셔츠|도복', '심사|승급|승단', '교재|재료', '특강|캠프|대회', '송년|신년|망년', '여행|야유회|회식']; // 다달이 내는 돈의 명단일 때만 다른 돈이다
export function otherIn(text, title = '') {
  const all = only(lower(text)).replace(/\d+/g, '|');
  const words = [...OTHERS, ...FEES.test(title) || /^(?:월|한\s?달|매달|매월)/.test(title) ? EXTRAS : []].filter(x => !new RegExp(x).test(title));
  const hit = words.map(x => new RegExp(`(?:${x})(?:회비|참가비|비용|[비금료회]|모임)?(?=$|[^가-힣])`).exec(all)).find(x => x && x[0] !== '가입' && x[0] !== '벌');
  return hit && !FEES.test(`${all.slice(0, hit.index)}|${all.slice(hit.index + hit[0].length)}`) ? hit[0] : '';
}
// 성을 빼고 적은 이름. '별이맘', '누리관비', '구슬이네', '하늘이엄마', 두 아이의 '보미잔디맘'. givens: 성을 뺀 두 글자 → 무엇이든(Map)
export function givenIn(text, givens) {
  const said = plain(text);
  const list = Array.from({ length: Math.max(0, said.length - 1) }, (_, at) => [said.slice(at, at + 2), said.slice(0, at), said.slice(at + 2)]);
  const one = list.filter(([key, before, after]) => givens.has(key) && isChaff(`${before}|${after.replace(/^이(?=네|엄마|아빠|맘|어머|아버|$)/, '').replace(/^네(?:집)?(?=\d|$)/, '')}`)).map(x => x[0]);
  if (one.length) {
    return one;
  }
  let [at, rest] = [0, ''];
  const all = [];
  while (at < said.length) {
    const key = said.slice(at, at + 2);
    const hit = givens.has(key);
    hit && all.push(key);
    rest += hit ? '|' : said[at];
    at += hit ? 2 : 1;
  }
  return all.length > 1 && isChaff(rest.replace(/\|이?(?:랑|하고|와|과)?(?=\|)/g, '|').replace(/\|이?(?:네(?:집)?)?(?=엄마|아빠|맘|어머|아버|\d|$)/g, '|')) ? Array.from(new Set(all)) : [];
}

// ---- 통장에 찍힌 글에서 이름을 찾는다. keys: 이름 → 무엇이든(Map)
// → { found: 찾은 이름들, clear: 이름을 뺀 나머지에 모르는 말이 없는지, alone: 이름이 띄어 쓴 낱말인지, maybe: 그 이름일 수도 있는 두 글자들 }
export function namesIn(text, keys, longest) {
  const [said, words] = [plain(text), wordsOf(text)];
  // '하다부12월' 이 하다의 아빠인지 하다부 님인지, '최나연학원비' 가 최나 님의 것인지 최나연 님의 것인지 모른다
  const kin = at => /^[형모부]/.test(said.slice(at)) || (/^[가-힣]/.test(said.slice(at)) && !/^[님씨맘]/.test(said.slice(at)) && said.length > at + 1 && isChaff(said.slice(at + 1), false));
  // 이름 하나를 빼면 군말만 남는 것. 띄어 쓴 낱말부터 본다('카카오페이 하늘봄' 은 이하늘 님이 아니다)
  const sole = words.length > 1 && words.find(x => x.length > 1 && keys.has(x) && words.every(y => y === x || isChaff(y, x.length > 2)));
  if (sole) {
    return { found: [sole], clear: true, alone: true, maybe: [] };
  }
  for (let size = Math.min(longest, said.length); size > 1; size--) {
    for (let at = 0; at + size <= said.length; at++) {
      const key = said.slice(at, at + size);
      if (keys.has(key) && (size > 2 || said.length === 2 || /^..[님씨맘]$/.test(said) || (said.length > 3 && !kin(at + 2))) && isChaff(`${said.slice(0, at)}|${said.slice(at + size)}`, size > 2)) {
        return { found: [key], clear: true, alone: words.includes(key), maybe: [] };
      }
    }
  }
  const found = [];
  // '카카오페이 하늘봄' 의 '이하늘' 처럼 두 낱말에 걸친 것은, 걸친 낱말에서 남는 것이 군말뿐일 때만 이름이다('김 보기님')
  const spots = words.map((x, i) => [words.slice(0, i).join('').length, words.slice(0, i + 1).join('').length]);
  const crosses = (at, size) => {
    const on = spots.filter(([from, to]) => from < at + size && at < to);
    return on.length > 1 && !isChaff(`${said.slice(on[0][0], at)}|${said.slice(at + size, on[on.length - 1][1])}`);
  };
  const free = (at, size) => !crosses(at, size) && !found.some(x => x.at < at + size && at < x.at + x.key.length);
  for (let size = Math.min(longest, said.length); size > 2; size--) {
    for (let at = 0; at + size <= said.length; at++) {
      const key = said.slice(at, at + size);
      keys.has(key) && free(at, size) && found.push({ key, at }); // 긴 이름 안에 든 짧은 이름은 세지 않는다
    }
  }
  // 두 글자 이름은 다른 이름의 토막일 때가 많다('김산' 은 '김산호' 에도 있다). 긴 이름과 덧붙인 말을 빼고 그것만 남을 때만 센다
  const maybe = [];
  for (let at = 0; at + 2 <= said.length; at++) {
    const key = said.slice(at, at + 2);
    if (keys.has(key) && free(at, 2)) {
      maybe.push(key);
      const before = Math.max(0, ...found.filter(x => x.at < at).map(x => x.at + x.key.length));
      const after = Math.min(said.length, ...found.filter(x => x.at > at).map(x => x.at));
      const piece = said.slice(before, after);
      const pair = piece.length === 4 && keys.has(piece.slice(0, 2)) && keys.has(piece.slice(2)) && at % 2 === before % 2; // '김산이솔'
      (piece === key || pair || words.includes(key) || (piece.length > 3 && !kin(at + 2) && isChaff(`${said.slice(before, at)}|${said.slice(at + 2, after)}`, false))) && found.push({ key, at });
    }
  }
  const rest = found.sort((a, b) => b.at - a.at).reduce((left, { key, at }) => `${left.slice(0, at)}|${left.slice(at + key.length)}`, said);
  const list = Array.from(new Set(found.reverse().map(x => x.key)));
  return { found: list, clear: found.length > 0 && isChaff(rest), alone: list.length > 0 && list.every(x => words.includes(x)), maybe };
}
// 통장에서 잘린 이름 같으면 앞에 붙은 군말을 떼고 준다. '보기유통센' → 모두, '물품대한솔유통' → '한솔유통', '12월회비김보' → '김보'. sure: 이만하면 다른 이름과 헷갈리지 않는지
const FRONT = new RegExp(`^(?:${NEAR.join('|')}|\\d)+`);
export function cutOf(text) {
  const said = plain(text);
  const rest = said.replace(FRONT, '');
  const name = rest.length > 1 && said.length - rest.length > 1 ? rest : said;
  const sure = name.length > 3 || (name.length > 1 && isCompany(text));
  return { name: sure || name !== said ? name : '', sure };
}

// 돌려받은 돈은 이름이 있어도 회비가 아닐 수 있다
export const isRefund = text => /환불|환급|반환|취소/.test(text);
// 한 글자만 다른 이름. 이름을 잘못 적은 것일 수 있다. 성이 다르면 다른 사람이다
export function isSlip(a, b) {
  const [x, y] = [Array.from(a), Array.from(b)];
  return x.length > 2 && x.length === y.length && x[0] === y[0] && x.filter((c, i) => c !== y[i]).length === 1;
}
// 전화 뒷자리로 적은 네 자리. 12월 3일을 1203 으로 적은 것이나 2026 은 아니다. 번호를 다 적었으면 그 끝 네 자리다
const WHOLE = /(?:^|\D)(?:82[\s.-]?)?0?1[016789][\s.-]?\d{3,4}[\s.-]?(\d{4})(?!\d)/;
export function tailsIn(text) {
  const all = lower(text);
  const whole = WHOLE.exec(all);
  return whole ? [whole[1]] : (all.match(/\d+/g) ?? []).filter(x => x.length === 4 && !/^(?:20[23]\d|0[1-9][0-3]\d|1[0-2][0-3]\d)$/.test(x));
}
// 사람이 보낸 돈이 아닌 것. '이자' 와 '국세' 는 이름 속에도 있다(이자연, 한국세라믹)
const MACHINE = [
  /(?:^|[^가-힣]|예금|적금|저축|결산|대출|세후|보통|통장|뱅크|은행|농협|신협|금고|박스|저금통|분기|매일|정기|만기|해지|우대|기본|지금|월|연)이자(?![가-힣])|이자(?:입금|지급|소득|수익|세|받기|결산|정산|원가)/,
  /캐시백|환급|환불|카드(?:대금|매출|정산|결제|가맹점)|가맹점|매출대금|정산금|(?:비씨|bc|신한|삼성|현대|롯데|국민|kb|하나|우리|농협|nh)카드|페이정산|수수료/,
  /장려금|세무서(?!비스)|(?:^|[^가-힣])국세(?![가-힣])|국세(?:청|환급)|건강보험|국민연금/,
];
export const isMachine = text => MACHINE.some(shape => shape.test(lower(text)));
