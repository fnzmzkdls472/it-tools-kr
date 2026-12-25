// 글로 적거나 붙여 넣은 명단을 표로 바꾼다. '1. 김보기 5만원', '이하늘 010-0000-0002 30,000', '박구름, 최나무, 정바다 각 5만원', '302호 45만'
import { read } from '../phone/core/money.js';
import { MYSELF, talkOf } from '../phone/parcel/talk.js';
import { takeCount } from './count.js';
import { labelOf } from './list.js';
import { isChaff, isCompany, isFirm, isPerson, isRole, isSurname, noUnit, onlyChaff, plain, tidy, unitOf } from './names.js';

const PHONE = /(?:^|[^\d,.-]|[가-힣a-z)][,.]+)((?:\+82[\s.-]?|0)\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4})(?!\d)/;
const DATE = /(?:^|[\s/|,(])(?:20)?\d\d[.\-/]\s?\d{1,2}[.\-/]\s?\d{1,2}\.?(?!\d)|(?:\d{1,2}월\s?)?\d{1,2}일|(?:^|\s)\d{1,2}[/.-]\d{1,2}(?![\d\-만천])|[/|,]\s*\d{1,2}[/.-]\d{1,2}$/g;
const NUMBER = '일이삼사오육칠팔구십백천';
const FULL = new RegExp(`(?:^|[\\s:：(=/])((?:\\d+\\s?억\\s?)?\\d[\\d,]*\\s?[천백십]?\\s?만(?:\\s?\\d+\\s?천|\\s?\\d{1,4}(?=\\s?원))?(?:\\s?원|(?=\\s|$|[),/+x×*]))|[${NUMBER}]*\\s?만\\s?(?:\\d+\\s?천|[${NUMBER}]*천)?\\s?원|만\\s?\\d+\\s?천|\\d+\\s?억\\s?원?)`, 'i'); // '만5천원', '오만5천원', '1백만원', '1억 500만원'
const WON = [ // 돈으로 보이는 것부터. 쉼표나 만, 천, 원이 있으면 틀림없이 돈이다
  /(?:^|[^\d,.]|[가-힣a-z)\s][,.]+)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s?만(?:\s?\d+\s?천|\s?\d{1,4}(?=\s?원))?|\d+\s?천|\d{3,}(?=\s?원))\s?원?(?![\d만천])/,
  new RegExp(`(?:^|\\s)([${NUMBER}]+\\s?만(?:\\s?[${NUMBER}]*천)?)\\s?원`), // '오만원'
];
const BARE = /(?:^|[^\d,.-]|[가-힣a-z)\s][,.]+)(\d{3,}00|\d{5}|\d{7})(?![\d\-.년월일호번기])/; // '50000', '12345'
const FOUR = /(?:^|[^\d,.-]|[가-힣a-z)\s][,.]+)([1-9]\d00)(?![\d\-.년월일호번기])/; // '5000'. 전화 뒷자리일 수도 있다
const TAIL = /(?:^|[^\d-])(\d{4})(?!\d|호|년|-)/;
const TALK = /안녕|감사(?!\s+[가-힣]{3}(?![가-힣]))|부탁|안내|계좌|예금주|기한|마감|까지|바랍니다|드립니다|드려요|합니다|입니다|주세요|세요|https?:|(?:은행|뱅크|농협|수협|신협|우체국)\s*[\d-]{8}/;
const MARK = '(?:입금|송금|이체|납부)\\s?(?:미확인|확인\\s?안\\s?됨|전|안\\s?함|안\\s?됨|예정|대기)|(?:입금|송금|이체|납부)?(?:완료|완납|확인|했음|함)|입금|송금|이체|납부|완|냄|냈음|미납|미입금|미납부|씩|원|[oxㅇ○◯×]';
const MARKS = new RegExp(`\\(\\s*(?:${MARK})?\\s*\\)|(?:^|\\s)(?:${MARK})(?=[\\s!.~]|$)`, 'gi'); // '(완납)', '입금완료', 'O'

// 이름 옆에 적어 둔 표시. '✅ 김보기', '이하늘 O', '박구름(완납)' 은 이미 받은 분이고, '최나무 불참' 은 받을 돈이 없는 분이다
const TICK = /[\u2705\u2611\u2714\u2713\u2B55]/;
const PAID = /(?:^|[\s(])(?:완납|영수|(?:입금|송금|이체|납부)(?:\s?(?:완료|확인|했음|함|됨))?|완료?|냄|냈음|[oㅇ○◯])(?=\s*(?:$|[).!~,/\d]|[oㅇ○◯\u2705](?![a-z가-힣])|(?:했|하셨|됐|되었|됨|함)|\(|합니다|입니다))/i;
const CASH = /[\s(]((?:현금|카드|현장|지역화폐|제로페이|상품권|바우처)(?:\s?(?:결제|납부|수납|완납|완료|받음|냄|(?:으)?로\s?(?:냄|냈음|결제|납부)))?|(?:완납|납부|결제)\s?\((?:현금|카드)\))\)?(?=[\s).!~,]|$)(?!\s*\(?(?:미납|미입금|안|못|예정|대기|x(?![a-z])))/i; // '현금', '카드결제', '완납(현금)'
const LEFT = /(?:^|[\s(])(불참|취소|환불|휴원|휴회|퇴원|퇴회|탈퇴|탈회)(?:합니다|합니당|할게요|할께요|할게여|하겠습니다|해요|해야\s?할\S*|해\s?주세요|해\s?주십시오|시켜\s?주세요|\s?부탁\S*|입니다|이?요|함|됨|요청\S*)?(?=[^가-힣]|$)/;
const DROP = /(?:^|\s)(?:저(?:는|희는?|도)?\s*)?(?:빼\s?(?:주세요|주십시오|주실\S*|줘요)|안\s?(?:할게요|할께요|하겠습니다|살게요|갈게요)|패스(?:요|이요|할게요|할께요|합니다)?(?=[^가-힣]|$)|빠질게요|빠질께요|빠지겠습니다)|못\s?(?:가요|갑니다|가겠\S*|갈\s?(?:것|거)\s?같\S*|갈듯\S*|가게\s?\S*|합니다|할\s?(?:것|거)\s?같\S*)|(?:참석|참가|가기)(?:은|는|이|가)?\s?(?:어려울|어렵|어려워|힘들)/; // 대화에서 빠진다는 말

const MANY = /^(?:\d+|한|두|세|네|반|다섯|여섯|일곱|여덟|아홉|열)(?:박스|상자|봉지?|세트|개|팩|망|병|묶음|통|판|포대?|단|줄|근|킬로|kg)씩?$/i; // '한박스', '두상자'. 성씨로 시작해도 이름이 아니다
const FOOD = /^(?:한라봉|고구마|고등어|오징어|옥수수|양배추|천혜향|황금향|마스크|주꾸미|유자청|도라지|황태포|신고배|성주참외)$/; // 성씨로 시작하는 물건
const KIN = /(?:엄마|아빠|어머니|아버지|맘|모|부)$/;

const first = text => text.split(/[\s:：,/]/)[0].replace(/님$/, '');
const isOne = x => /^[가-힣]{3}$/.test(x) && isSurname(x) && !onlyChaff(x) && !onlyChaff(x.replace(/[은는을를로도]$/, '')) && !MANY.test(x) && !FOOD.test(x) && !(read(x) > 0); // '송금은' 은 이름이 아니다
// 낱말과 겹치지만 이름일 수 있는 것. '신입생', '토요일', '조의금' 은 아니다
const WORD3 = /^(?:신년회|송년회|정기전|임시회|동창회|동문회|신입생|재학생|졸업생|이번달|지난달|선생님|회원님|고객님|어린이|한국어|영어과|강습비|교습비|구독료|이용료|사용료|수강료|신청금|주차비|전기료|수도료|차량비|우체국|전학생|신학생|유학생|주문자|신청자|참가자|구매자|이용자|비회원|정회원|준회원|신회원|구회원|전회원|신규자|선수금|이월금|장학금|기부금|조의금|성금함|도복비|이용권|정기권|이사비|유치부|[초중고]등부|[월화수목금토일]요일|구독료|전시비|공과금|공사비|기부금|전도금|지원금|현장비|유류비|노무비|인건비|안내문|진행비|편성표|구성원|신용카드|임시반|연습반|기초반|심화반|주말반|오전반|오후반|저녁반|종일반|방과후|신규반|성인반|주부반|이용일|신청일|이용반|[가-힣]회비|[가-힣]월세)$/;
const isSure = x => /^[가-힣]{3}$/.test(x) && isSurname(x) && !WORD3.test(x) && !MANY.test(x) && !(read(x) > 0);
const looksName = x => (isPerson(plain(x).replace(/[a-z\d]$/, '')) || isCompany(x)) && !onlyChaff(x);
const wonIn = (text, tails) => [FULL, ...WON, BARE, ...tails ? [] : [FOUR]].map(shape => text.match(shape)).find(Boolean);
const without = (text, found, said = found?.[1]) => (found ? `${text.slice(0, found.index + found[0].indexOf(said))} ${text.slice(found.index + found[0].length)}` : text);
const numberOf = found => (found ? read(found[1].replace(/\s/g, '')) : '');

const JOIN = /\s*(?:신청|주문|예약|구매|참석|참가)\s*(?:합니다|할게요|이?요)[\s.!~^ㅠㅜㅎ)]*$/;
const POLITE = /\s*(?:신청|주문|예약|구매|참석|참가)?\s*(?:부탁\S*(?:\s\S+)?|주세요|드립니다|합니다|할게요|입니다|이?요)[\s.!~^ㅠㅜㅎ)]*$/;
const NOTICE = /^(?:이상|이하|최소|최대|총|남은|마감|현재|한정|선착순|1?인당|각|모두|전부|나머지|저희|우리)(?![가-힣])|[가-힣]{2,}[은는](?:\s|$)|[에총당]$/;
// '별빛 2박스 부탁드려요', '2. 별빛 참석합니다' 에서 끝의 공손한 말을 뗀다. '3개 이상 주문 부탁드립니다' 와 '1박스에 24개입니다' 는 안내다
function politely(line, no) {
  const { count, rest } = takeCount(line);
  const shape = count === undefined ? JOIN : POLITE;
  const [cut, said] = [line, rest].map(x => tidy(x.replace(shape, '')));
  const fits = count === undefined ? no && said.split(' ').length < 3 : /(?:\d|한|두|세|네|섯|곱|덟|홉|열)\s?[가-힣]{1,3}\)?$/.test(cut);
  return fits && !wonIn(line, true) && !TALK.test(said) && !NOTICE.test(said) && (unitOf(said) || (/\p{L}{2}/u.test(said) && !onlyChaff(said))) ? cut : line;
}
// 이어서 적은 돈. '5만+3만', '3만원 x 2', '월세 45만 관리비 5만'
const PLUS = /^\s*\+\s*(\d[\d,]*(?:\.\d+)?\s?만?(?:\s?\d+\s?천)?)\s?원?(?![\d명인분])/;
const TIMES = /^\s*[x×*]\s*(\d{1,2})(?!\d)/i;
const WITH = /(?:관리비|교재비|재료비|차량비|식대|식비|특별회비)\s*[:：]?\s*(?=\d)/;
function sumOf(text, found) {
  if (!found) {
    return { won: '', left: text };
  }
  let [won, tail] = [numberOf(found), text.slice(found.index + found[0].length)];
  for (let next = tail.match(PLUS); next; next = tail.match(PLUS)) {
    won += read(next[1]) || 0;
    tail = tail.slice(next[0].length);
  }
  const times = tail.match(TIMES);
  won *= Number(times?.[1] ?? 1);
  tail = tail.slice(times?.[0].length ?? 0);
  const more = WITH.test(tail) ? wonIn(tail.slice(tail.search(WITH)), true) : undefined;
  return { won: won + (more ? numberOf(more) : 0), left: `${text.slice(0, found.index + found[0].indexOf(found[1]))} ${more ? tail.replace(more[0].trim(), ' ').replace(WITH, ' ').replace(/(?:관리비|교재비|재료비|차량비|식대|식비|특별회비)/, ' ') : tail}` };
}
// 줄 앞의 차례 번호와 그림글자를 뗀다. '1.', '①', '3)', '- ', '1김보기'
function clean(line) {
  return tidy(line.normalize('NFKC').replace(/[\uFE0F\u20E3\u200B]/g, '').replace(/[\p{Extended_Pictographic}₩\\=♡♥]/gu, ' '))
    .replace(/^(?:\(?\d{1,3}\s*[.)번]\s*(?!\d)|[-•*·▷◆■□●>]\s*|\d{1,2}\s+(?=[가-힣]))+/, '')
    .replace(/^\d{1,2}([가-힣]{3})(?![가-힣])/, (all, name) => (isOne(name) ? name : all));
}

// 이름만 남긴다. '김보기 사과 2박스' 는 김보기, '박구름 중1' 과 '하늘식품 이하늘' 은 그대로
function nameIn(text) {
  const parts = text.split(/\s*[/|,]\s*/).map(tidy).filter(Boolean);
  const all = tidy((parts.length > 1 ? parts.find(x => isOne(first(x))) ?? (looksName(parts[0]) ? parts[0] : parts.join(' ')) : text).replace(MARKS, ' ')).replace(/^[\s:：\-–~,.)\]]+|[\s:：\-–~,.(/![^]+$/g, '');
  const [name, ...rest] = all.split(' ');
  const goods = isOne(name) && rest.some(x => !isChaff(plain(x))) && !rest.some(x => isOne(x) || isOne(x.replace(KIN, '')) || isFirm(x)) && !all.includes('(');
  return goods ? name : all;
}
// 한 줄에 적은 여러 분. '참석자: 김보기, 이하늘 (2명)', '김보기 5만 이하늘 3만', '김보기, 이하늘, 박구름 각 5만원'
function several(line, only) {
  const plainEnd = line.replace(/\s*(?:참석|참가|신청)(?:합니다|입니다|이?요)?[\s.!~]*$/, '');
  const whole = /외\s*\d+\s*[명인]\)?$/.test(plainEnd) ? plainEnd : plainEnd.replace(/\s*\(?(?:총|이상|등)?\s*\d{1,3}\s*[명인]\)?$/, '');
  const each = whole.match(/[\s,]*(?:각각?|1?인당|한\s?[분명]당)\s*(\S+(?:\s원)?)$/) ?? (whole.endsWith('씩') ? whole.match(/[\s,]+(\S+?)씩$/) : null);
  const said = each ? whole.slice(0, each.index) : whole;
  const bare = x => tidy(without(without(x, x.match(PHONE)), wonIn(x, true)).replace(MARKS, ' ').replace(/[()]/g, ' '));
  const many = x => takeCount(x).count !== undefined && !/[명인]|부부|내외|커플/.test(x); // '김보기, 한라봉 2박스' 는 한 분이다
  for (const text of [said, said.replace(/^[^:：]{1,14}[:：]\s*/, ''), said.replace(/^[<[(]?\s*(?:참석|참가|신청|주문)(?:자|하실\s?분)?\s*[>\])]?\s*(?:\(?\d{1,3}\s*명\)?)?\s*[:：-]?\s*(?=[가-힣])/, '')]) {
    const byNo = text.split(/\s+\d{1,3}\s*[.)]\s*(?=[가-힣]{3}(?![가-힣]))/); // '1.김보기 2.이하늘 3.박구름'
    if (byNo.length > 2 && byNo.every(x => isOne(first(x)))) {
      return byNo;
    }
    const parts = text.split(/\s*[/·、&|]\s*|,\s*(?!\d{3}(?!\d))/).map(tidy).filter(Boolean);
    const sure = parts.filter(x => isOne(first(bare(x))) && !/(?:엄마|아빠|어머니|아버지|맘)$/.test(bare(x)) && (!many(x) || many(parts[0]))); // 직함이나 수량이 붙은 이름
    if (parts.length > 1 && ((parts.some(x => looksName(bare(x))) && parts.every(x => looksName(bare(x)) || isSure(bare(x)))) || (sure[0] === parts[0] && sure.length * 2 > parts.length && (sure.length === parts.length || sure.length > 2) && parts.every(bare)))) {
      const priced = parts.filter(x => wonIn(x, true));
      if (!each && parts.length === 2 && priced.length === 1 && priced[0] === parts[1]) {
        return [text]; // '김보기, 이하늘 10만원' 은 두 분의 돈을 한 번에 적은 것일 수 있다
      }
      const last = each?.[1] ?? (priced.length === 1 && priced[0] === parts[parts.length - 1] ? wonIn(priced[0], true)[1] : '');
      return parts.map(x => (last && !wonIn(x, true) ? `${x} ${last}` : x));
    }
    const pairs = Array.from(text.matchAll(/([^\d,]+?)\s*(\d[\d,.]*\s?(?:만|천)?(?:\s?\d+천)?\s?원?)(?=\s|$)/g));
    if (pairs.length > 1 && pairs.map(x => x[0]).join('').length > text.length - pairs.length - 1 && pairs.every(x => looksName(x[1]) && wonIn(x[2], true))) {
      return pairs.map(x => `${x[1]} ${x[2]}`);
    }
    const words = text.split(' ');
    if ((words.length > 3 || (words.length === 3 && (only || each || text !== line))) && words.every(isOne)) { // '김보기 박어른' 은 아이와 부모일 수 있다
      return words.map(x => (each ? `${x} ${each[1]}` : x));
    }
  }
  return [line];
}
// 사람의 줄이 아닌 것. 인사말, 계좌 안내, 합계, '12월 회비 명단', '초등부'
// '서울시 강서구', '전주시 완산구 효자로' 는 이름 둘이 아니라 주소다
const PLACE = /^(?:(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충[남북]|충청[남북]|전[남북]|전라[남북]|경[남북]|경상[남북]|제주)(?:특별자치|특별|광역)?(?:시|도)?\s+\S+(?:구|군|시)|\S+(?:시|도)\s+\S+(?:구|군|시)\s+\S+(?:동|로|길|읍|면|가|리))(?:\s|$|\d)/;
// 모임을 알리는 말만 있는 줄. '12월 정모 참석', '송년회 참석하실 분', '토요일 저녁 7시'. '별빛 참석' 과 '산행대장 별빛' 은 사람이다
const CALL = /(?:참석|참가|신청|모집|납부)(?:자|하실|하시는|하는|할)?\s?(?:분들?|인원|명단)?|[월화수목금토일]요일|\([월화수목금토일]\)|\d{1,2}[시일]|오전|오후|저녁|정기전?|월례회?|번개|산행|라운딩|의\s밤/g;
const NEWS = /^(?:모임\s?)?(?:일\s?시|날\s?짜|시\s?간|장\s?소|메뉴|준비물|복장|코스|집결지?|집합|출발|도착|문의|기간|차량|수령\s?(?:일|지|장소|시간|방법)?|픽업|배송|배달|입금\s?(?:기한|마감|계좌|처)|(?:신청|접수)\s?(?:기한|마감|방법|기간)|주최|주관|참고|비고|공지|내용|주차|교통편?|원산지|품종|구성)(?:\s*[:：]|(?=\s+(?:약\s?)?\d)|(?:은|는)\s|\s(?=\S+(?:식당|역|점|공원|회관|센터|카페)))|^(?:정원|현재|선착순|모집\s?인원|참석|불참|인원)\s*[:：]?\s*(?:약\s?)?\d+\s?[명분]|^(?:회비|참가비|비용)(?:은|는)\s/;
const ALL = /^(?:1\s?인당?|인당|한\s?[분명]당|각자|모두)\s*[\d,.]+\s*[만천]*\s*원?(?:씩)?(?:\s*(?:입니다|이에요|예요|입금|납부|회비))?[\s.!~]*$/; // '1인당 3만원'
const BYE = /뵙겠|만나요|봬요|뵈어요|화이팅|파이팅|수고하|고생하|연락\s?(?:주|바)|^[\u1100-\u11FF\s.!~]+$/; // '그날 뵙겠습니다', 'ㅎㅎㅎ'
function isTalk(line) {
  if (NEWS.test(line) || ALL.test(line) || (BYE.test(line) && !isOne(first(line)))) {
    return true;
  }
  const word = first(line);
  if (isOne(word) && !PLACE.test(line) && !onlyChaff(line.replace(CALL, ' '))) { // '라운딩 참석' 과 '송년의 밤 참석' 은 사람이 아니다
    return false;
  }
  // '감사 박구름', '회원 정바다 5만' 은 맡은 일과 이름이다. '총무 김보기에게 입금 부탁드립니다' 는 말이다
  if (isRole(word) && isOne(first(line.slice(word.length).trim())) && !TALK.test(line.slice(word.length))) {
    return false;
  }
  return TALK.test(line) || PLACE.test(line) || /(?:^|\s)\S+(?:시|도)\s+\S+(?:구|군|시)(?:\s|$)/.test(line) || /^(?:합계|총합계|총계|소계|누계|계|총|총액|총원|총인원|인원|평균)$/.test(word) || /^총\s?\d|^이상(?:\s*\d+\s*명)?$/.test(line) || /명단|목록|현황/.test(line) || /^[<[(]?\s*(?:미납|완납|납부|입금|참석|참가|불참)(?:자|하신\s?분)?\s*[>\])]?$/.test(line)
    || (onlyChaff(without(line, wonIn(line, true)).replace(CALL, ' ')) && !unitOf(line)) || /^[가-힣a-z\d]+(?:반|팀|조)$/i.test(line) || ['name', 'due', 'phone'].includes(labelOf(word));
}
// 단위 없이 적은 수량. '김보기 2', '이하늘 - 1', '박구름(3)', '최나무 x2'. '박구름 초 3' 은 학년이다
const LOOSE = /^(.*(?:[가-힣a-z)\]]|\d(?=\s)))\s*(?:[-–:：x×*(/→]\s*|\s)([1-9]\d?)\s*\)?$/i;
const isLoose = x => LOOSE.test(x) && !/(?:^|[\s(])(?:초|중|고|초등|중등|고등|반|조|팀|부|기|학년)$/.test(x.match(LOOSE)[1]);
// 하나에 얼마인 물건값이 적힌 줄. '3개월 30만원' 은 아니다
const GOODS = /공구|공동\s?구매|단가|판매가|(?:개|팩|봉지?|통|병|망|판|박스|상자|세트|킬로|kg)\s?당|(?:^|\s)한\s?(?:박스|상자|봉지?|세트|개|팩|망|병|통|판|포대?)(?:에|당)?(?=\s*\(?\d)|\d\s?(?:박스|상자|봉지?|세트|개(?!월|년|인)|팩|망|병(?!원)|통(?!장)|판|포대?|킬로|kg|송이|다발|벌|근|줄(?!넘)|톳|접|마리|켤레|컵|잔|족|box|ea|set)/i;
function markOf(text) {
  const [, left] = text.match(LEFT) ?? [];
  return left && (text.match(/\d+/g) ?? []).length < 2 ? left : text.match(CASH)?.[1].replace(/\s*(?:받음|냄|(?:으)?로\s?(?:냄|냈음|결제|납부))$|[()\s]/g, '').replace(/^(?:완납|납부|결제)(?=현금|카드)/, '') ?? (PAID.test(text.replace(/(?:신청|주문|예약|접수|참석|등록)\s?(?:완료|확인)/g, ' ')) ? '완납' : ''); // '3개에서 1개 취소' 는 아직 살 분이다
}
function one(whole, tails, loose, sure) {
  if (!sure && isTalk(whole)) {
    return undefined;
  }
  const mark = markOf(without(whole, whole.match(PHONE)));
  const few = loose && isLoose(whole) && whole.match(LOOSE);
  const { count, rest: said } = few ? { count: Number(few[2]), rest: few[1] } : takeCount(whole);
  const line = (mark && CASH.test(said) ? said.replace(CASH, ' ') : said).replace(/\([^()]*\s\)/g, ' '); // '(형제 2명)' 에서 수를 뺀 나머지
  const phone = line.match(PHONE);
  const place = unitOf(line);
  const rest = noUnit(without(line, phone).replace(DATE, ' ')).replace(/보증금\s*[:：]?\s*\d[\d,.]*\s?[억만천]*\s?원?/g, ' ');
  const { won, left } = sumOf(rest, wonIn(rest, tails));
  const tail = phone ? undefined : left.match(TAIL);
  const name = nameIn(without(left, tail));
  const unit = place && tidy(line.match(/(?:제?\d{1,4}동\s*)?(?:[a-z가-하]동\s*)?(?:제|b|지하\s?)?\d{1,4}호|[1-9]\d{1,3}-\d{3,4}/i)?.[0] ?? '');
  return /\p{L}/u.test(name) && (sure || !onlyChaff(name)) ? { name, won, phone: phone?.[1] ?? tail?.[1] ?? '', unit, count, mark } : unit ? { name: unit, won, phone: phone?.[1] ?? '', unit, count, mark } : undefined;
}
// 카톡 방에서 골라 복사한 말. 말한 분마다 한 줄이고, 수량은 그분이 마지막에 적은 것이다. 계좌를 알리기만 한 분은 뺀다
const TELLS = /계좌|예금주|공지|안내|마감|보내\s?주세요|보내\s?주시|입금해\s?주|(?:은행|뱅크|농협|우체국)\s*[\d-]{8}/;
const isOffer = text => GOODS.test(text) && Boolean(wonIn(text, true)) && !/(?:입금|송금|이체)\s?(?:했|완료(?!\s?(?:순|후|하|된|되|시))|함(?!께)|합니다|할게요|하겠|드렸|드립니다)|보냈|맞죠|맞나요/.test(text); // '귤 1박스 12,000원'. '2박스 24,000원 입금했습니다' 는 산 분의 말이다
const EXTRA = /추가(?!\s?(?:해서|하여))|더(?=\s|요|이요|$|[.!~])|(?:^|\s)(?!저도|나도|우리도|저희도|이것도)[가-힣]{1,5}도\s*(?=(?:\d|한|두|세|네)\s?[가-힣])/; // '1박스 더요', '사과도 1박스요'
const INTO = /로\s?(?:줄|늘|바꾸|바꿀|바꿔|바꿉|변경|수정)/; // '1박스로 줄여 주세요' 는 한 박스다
const isLess = x => /취소|빼\s?(?:주|고)|줄여/.test(x) && !INTO.test(x);
const FROM = /(\d{1,3})\s?[가-힣]{1,3}에서\s*(\d{1,3})\s?[가-힣]{1,3}\s*(?:만\s?)?(?:취소|빼)/; // '3박스에서 1박스 취소'
const IDLE = /^(?!.*(?:신청|주문|예약|구매|입금|송금|이체|보냈)).*(?:[았었했왔됐갔샀렀](?:어요|네요|습니다|는데)|얼마|몇\s|이상)/; // '한 박스 다 먹었어요'
const MINE = /(?:^|\s)(?:저도|저두|저는|저희|제\s?(?:것|거|꺼)|우리|나도)(?=[\s\d]|$)/; // 파는 분이 저도 산다고 따로 적은 말
const WANTS = /저도|저두|저요|신청|주문|예약|구매|살게|할게|할께|할래|참석|참가|주세요|부탁|입금|송금|이체|보냈/;
const SMALL = /^[ㅋㅎㅠㅜㅇ^.!~\s]+$|^(?:사진(?:\s?\d+장)?|동영상|이모티콘|삭제된 메시지입니다\.?)$|감사|고맙|수고|맛있|맛나|좋네|좋아\s?보|[?？]\s*$|[았었했왔됐샀]는데/;
const ASKS = x => SMALL.test(x) && !/주문|신청|예약|구매|가능|될까|되나|돼|주세요|할게|부탁/.test(x); // '10박스 이상이면 더 싸요?'
function speakers(messages) {
  const all = new Map();
  messages.filter(x => x.who && x.who !== MYSELF).forEach(({ who, text }) => all.set(who, [...all.get(who) ?? [], text]));
  const hosts = new Set(messages.filter(x => isOffer(x.text)).map(x => x.who)); // 한 분만 값을 적었으면 그분은 파는 분이다. 저도 산다고 따로 적었을 때만 받을 분이다
  return Array.from(all, ([name, list]) => {
    const texts = hosts.size === 1 && hosts.has(name) && all.size > 2 ? list.map(x => (isOffer(x) || !(MINE.test(x) && takeCount(x).count !== undefined) ? '안내' : x)) : hosts.size ? list.map(x => (ASKS(x) && !WANTS.test(x) ? '' : x)) : list;
    let [count, mark] = [undefined, ''];
    texts.forEach((x) => {
      const n = takeCount(x).count;
      const [, from, off] = x.match(FROM) ?? [];
      if (from || (isLess(x) && n < count)) { // 몇 개만 취소한 것
        count = from ? Number(from) - Number(off) : count - n;
        mark = '';
      }
      else if ((n !== undefined && !(count !== undefined && IDLE.test(x))) || LEFT.test(x) || DROP.test(x)) {
        count = n === undefined || (isLess(x) && count !== undefined) ? count : EXTRA.test(x) ? (count ?? 0) + n : n;
        mark = markOf(x) || (n === undefined && DROP.test(x) ? '취소' : '');
      }
    });
    return { name, won: '', phone: '', unit: '', count, mark: mark || (hosts.size && texts.every(x => x === '') ? '취소' : ''), tells: count === undefined && texts.every(x => TELLS.test(x)) };
  }).filter(x => !x.tells);
}
// 한 번만 적은 낼 돈. '회비: 50,000원', '1인당 3만원'. 값이 둘이면('성인 5만, 학생 3만') 누구의 것인지 몰라 쓰지 않는다
const NO = /^\s*(?:\(?(\d{1,3})(?:\s*[.)번]|[\uFE0F\u20E3]+|\s+(?=[가-힣]))\s*(?!\d))/m; // 줄 앞의 차례 번호
const EACH = /회비|참가비|비용|금액|가격|단가|판매가|공구|관비|수강료|원비|교육비|월세|[인개팩봉통병상박스트]당|1인|한\s?[분명개]|각자|씩/;
const EACHONE = /회비|참가비|수강료|원비|관비|교육비|월세|관리비|비용/; // 한 사람에 얼마인 돈. 그 아래의 '박구름 2' 는 이름일 수 있다
const NOTFEE = /합계|총|잔액|이월|예산|지출|벌금|벌칙|과태료|연체|미납|지난|찬조|후원|할인|배송비|택배비/;
const wonsIn = (x, got = wonIn(x, true)) => (got ? [numberOf(got), ...wonsIn(without(x, got))] : []);
const KIND = /^(?:회원|비회원|정회원|준회원|신규|기존|성인|어른|대인|학생|청소년|아이|어린이|소인|남자|여자|남성|여성|남|여)\s*(?:[:：-]\s*)?(?=\d)/; // '비회원 3만원'
function feeOf(lines) {
  const found = lines.filter(x => !NOTFEE.test(x)).flatMap(x => wonsIn(without(x, x.match(PHONE)).replace(/\([^()]*포함[^()]*\)/g, ' '))).filter(n => n >= 1000 && n < 1e7);
  return new Set(found).size === 1 ? found[0] : 0;
}

function tableOf(list) {
  const [units, counts, marks] = [list.some(x => x.unit), list.some(x => x.count !== undefined), list.some(x => x.mark)];
  return list.length ? [['이름', '받을 금액', '전화', ...units ? ['동호수'] : [], ...counts ? ['수량'] : [], ...marks ? ['비고'] : []], ...list.map(x => [x.name, x.won, x.phone, ...units ? [x.unit] : [], ...counts ? [x.count ?? ''] : [], ...marks ? [x.mark] : []])] : [];
}
const NOISE = /^\s*(?:답글\s?쓰기|답글\s?달기|답글|좋아요|공감|댓글|수정|삭제|신고|작성자)\s*\d*\s*$/;
const ASK = /^(?:저도|저는|저)(?=\s|$)|(?:신청|주문)?\s*(?:부탁\S*|주세요|드립니다|합니다|할게요|입니다|이요|요)?[\s.!~]*$/g;
// '김보기 / 2박스', '이하늘 / 010-0000-0002 / 1박스' 처럼 여러 줄에 나누어 적은 것
function joined(text) {
  const lines = text.split(/\r?\n/).filter(x => tidy(x) && !NOISE.test(x));
  const open = x => takeCount(x).count === undefined && !wonIn(x, true) && isOne(first(clean(x))) && clean(x).split(' ').length < 4; // 이름뿐인 줄
  const alone = (x, { count, rest } = takeCount(x)) => (count !== undefined || PHONE.test(x) || wonIn(x, true)) && !tidy(without(without(rest, rest.match(PHONE)), wonIn(rest, true)).replace(ASK, '')); // 이름이 없는 줄
  const rows = [];
  lines.forEach(x => (rows.length && open(rows[rows.length - 1]) && alone(x) ? (rows[rows.length - 1] += ` ${tidy(x)}`) : rows.push(x)));
  const names = lines.filter(open).length;
  return lines.length - rows.length > 1 && (lines.length - rows.length) * 2 > names ? rows : lines; // 맨 끝에 '3명' 이라고만 적은 것은 모두의 수다
}
const COMES = /저도|저두|저요|(?:참석|참가|신청)(?:할|합|이?요)|추가|갈게요|갑니다/;
const STAYS = /못|어렵|어려|다음에|패스|불참|취소|안\s|빠질|[?？]/;
// 명단을 올린 뒤에 한 말
function later({ rows: [head, ...rows], at }, lists, messages) {
  const key = x => plain(first(x));
  const put = (row, title, value) => {
    head.includes(title) || head.push(title);
    row[head.indexOf(title)] = value;
  };
  const next = lists.filter(x => x.at > at && x.no).pop();
  const less = next ? rows.filter(x => !next.rows.some(y => key(y[0]) === key(x[0]))) : [];
  less.length * 4 <= Math.max(4, rows.length) && less.length + next?.rows.length - 1 === rows.length && less.forEach(x => put(x, '비고', '취소')); // '입금하신 분' 만 다시 적은 것은 아니다
  const after = messages.slice(at + 1).filter(x => x.who && x.who !== MYSELF && !lists.some(y => messages[y.at] === x));
  speakers(after).forEach(({ name, count, mark }) => {
    const said = after.filter(x => x.who === name).map(x => x.text);
    const row = rows.find(x => key(x[0]) === key(name));
    if (row && mark && mark !== '완납') {
      put(row, '비고', mark);
    }
    else if (!row && !mark && said.some(x => (COMES.test(x) || takeCount(x).count !== undefined) && !STAYS.test(x) && !isOffer(x))) {
      rows.push(head.map(x => (x === '이름' ? name : x === '수량' ? count ?? '' : '')));
    }
  });
  return [head, ...rows];
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const half = x => (/^a/i.test(x) ? '오전' : '오후');
function korean(text) {
  return text.replace(/^(\[[^\]\n]{1,40}\]) \[(\d{1,2}:\d\d)\s?([AP]M)\]/gim, (_, who, time, x) => `${who} [${half(x)} ${time}]`)
    .replace(/^(\[[^\]\n]{1,40}\]) \[(\d\d):(\d\d)\]/gm, (_, who, h, m) => `${who} [${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}]`)
    .replace(/^([A-Z][a-z]{2})[a-z]* (\d{1,2}), (\d{4})(?: at|,)? (\d{1,2}:\d\d)\s?([AP]M), /gm, (all, month, day, year, time, x) => (MONTHS.includes(month) ? `${year}년 ${MONTHS.indexOf(month) + 1}월 ${day}일 ${half(x)} ${time}, ` : all));
}
const FORM = /^\s*(?:\d{1,2}\s*[.)]\s*)?[[(■▶*•·-]?\s*((?:이름|성함|성명|주문자|신청자|구매자)(?:\s?(?:성함|명|이름))?|연락처|전화(?:\s?번호)?|휴대폰(?:\s?번호)?|핸드폰|(?:주문\s?|신청\s?|구매\s?)?(?:수량|개수|갯수|인원)|신청|주문|입금자(?:명)?|(?:입금\s?)?금액|입금액|주소|배송지|메모|요청\s?사항|비고)\s*[\])]?\s*[:：]\s*(.*)$/;
// 되풀이되는 주문서 → 표. 아니면 undefined
function formsOf(text) {
  const lines = text.replace(/\s*[/|,]\s*(?=(?:전화(?:번호)?|연락처|휴대폰|핸드폰|수량|개수|갯수|인원|주소|금액|입금액|입금자명?|주문|신청|메모|비고)\s*[:：])/g, '\n').split(/\r?\n/).map(x => x.normalize('NFKC').match(FORM)); // 한 줄에 '/' 로 이어 적은 것도
  const isName = x => /^(?:이름|성함|성명|주문자|신청자|구매자)/.test(x[1]);
  if (lines.filter(x => x && isName(x) && tidy(x[2])).length < 2 || lines.some(x => x && isName(x) && /[/|,]/.test(x[2]))) {
    return undefined;
  }
  const list = [];
  lines.filter(Boolean).forEach((x) => {
    const [what, said] = [x[1].replace(/\s/g, ''), tidy(x[2])];
    const at = list[list.length - 1];
    if (isName(x)) {
      list.push({ name: said, won: '', phone: '', count: undefined, mark: '', payer: '' });
    }
    else if (at && /^(?:연락처|전화|휴대폰|핸드폰)/.test(what)) {
      at.phone = said.match(PHONE)?.[1] ?? '';
    }
    else if (at && /수량|개수|갯수|인원|신청|주문/.test(what)) {
      at.count = takeCount(said).count ?? (/^\d{1,3}$/.test(said) ? Number(said) : at.count);
      at.mark = at.mark || markOf(said);
    }
    else if (at && what.startsWith('입금자')) {
      at.payer = said;
    }
    else if (at && /금액|입금액/.test(what)) {
      at.won = numberOf(wonIn(said, true));
    }
  });
  const rows = tableOf(list.map(x => ({ ...x, unit: '' })));
  return list.some(x => x.payer) ? rows.map((x, i) => [...x, i ? list[i - 1].payer : '입금자명']) : rows;
}
// 명단을 나누는 줄. '불참 (2명)', '[대기]', '■ 참석 3명', '불참: 최나무, 정바다'
const PART = /^([<[(【]?)\s*(?:(미참석|불참|대기|미정|보류|취소|못\s?오시는|못\s?가시는)|참석|참가|확정|신청|참여)(?:자|인원|명단|하실|하시는|하신)?\s?(?:분들?)?\s*[>\])】]?\s*(?:([:：])?\s*\(?\s*(?:총\s?)?(\d{1,3})\s?[명분인]\s*\)?)?\s*[>\])】]?\s*(?:([:：])\s*(.*))?$/;
// 줄마다 { …, out: 불참이나 대기로 나누어 적은 분인지 }. 나누는 줄은 빠진다
function partsOf(marked) {
  let part = { list: [] };
  const all = [part];
  marked.forEach((x) => {
    const [, open, out, , n, colon, rest] = (x.no ? undefined : x.line.match(PART)) ?? [];
    const isPart = x.line.match(PART) && !x.no && (!/^(?:미정|보류|취소)$/.test(out ?? '') || open || n || colon || all.some(y => y.named)); // '미정' 만 적은 줄은 사람일 수 있다
    if (isPart) {
      part = { named: !out, out: Boolean(out), n: Number(n ?? 0), list: tidy(rest) ? [{ ...x, line: tidy(rest) }] : [], inline: Boolean(tidy(rest)) };
      all.push(part);
    }
    else {
      part = part.inline && part.out ? { list: [] } : part; // '불참: 최나무' 는 그 줄까지다
      all.includes(part) || all.push(part);
      part.list.push(x);
    }
  });
  const folks = x => x.list.filter(y => y.no || isOne(first(y.line)) || !isTalk(y.line)).length;
  const some = all.some(x => !x.out && folks(x)); // 모두 '불참' 아래에 있으면 나눈 것이 아니다
  return all.flatMap(x => x.list.map(y => ({ ...y, out: Boolean(x.out && some && (!x.n || x.inline || folks(x) === x.n)) }))); // '참석 3명, 불참 2명' 을 적고 그 아래에 온 분들만 적기도 한다
}
// 읽은 이름이 하나도 들지 않은 줄. 빠뜨린 분이 있는지 화면에 보인다
function restOf(text, people) {
  const packed = x => x.normalize('NFKC').replace(/[^\p{L}\d]/gu, '');
  const names = people.map(x => packed(first(x.name).length > 1 ? first(x.name) : x.name));
  return joined(text).filter(x => /[\p{L}\d]/u.test(x) && !names.some(y => packed(x).includes(y))).map(tidy);
}
// → { rows: 표, fee: 모두가 낼 돈으로 한 번만 적힌 금액(없거나 저마다 금액이 있으면 0), rest: 이름으로 읽지 않은 줄(대화와 주문서에는 없음) }
const PER = /(?:^|[^\d.])1\s?(kg|킬로|단|부|모|되|말|대|타)\s*(?:에|당|[:=-])?\s*\(?\d[\d,.]*\s?(?:만|천)?\s?원/i; // '감자 1kg 5,000원', '시금치 1단 3,000원'
export function readLines(given) {
  const [, unit] = given.match(PER) ?? [];
  const text = unit ? given.replace(new RegExp(`(\\d)\\s?${/kg|킬로/i.test(unit) ? '(?:kg|킬로)' : unit}(?=$|[^가-힣a-z]|이?요|입니다|씩|주세요|부탁|신청|주문|추가|더)`, 'gi'), '$1개') : given;
  const { messages, framed } = talkOf(korean(text));
  if (framed) {
    // 총무가 말 하나에 적어 준 명단이 말한 분들보다 짧지 않으면 그것이 받을 명단이다. 차례 번호 없이 수량만 적은 몇 줄은 한 분이 여러 가지를 시킨 것일 수 있다
    const lists = messages.map((x, at) => ({ at, ...readLines(x.text), no: NO.test(x.text) })).filter(({ rows: [head = [], ...rows], no }) => rows.length > 2 && rows.filter(x => isOne(first(x[0]))).length * 2 > rows.length && (no || rows.length > 4 || rows.some(x => !x[head.indexOf('수량')])));
    const most = lists.reduce((a, b) => (b.rows.length >= (a?.rows.length ?? 0) ? b : a), undefined);
    if (most && (most.no || most.rows.length > new Set(messages.map(x => x.who)).size)) {
      return { rows: later(most, lists, messages), fee: most.fee || (most.rows.slice(1).some(x => x[1] !== '') ? 0 : feeOf(messages.flatMap(x => x.text.split('\n')).filter(x => EACH.test(x)))) };
    }
    return { rows: tableOf(speakers(messages)), fee: feeOf(messages.flatMap(({ text: said }) => said.split('\n').filter(x => EACH.test(x) || (isOffer(said) && wonIn(x, true) && (takeCount(x).count ?? 1) === 1)))) };
  }
  const forms = formsOf(text);
  if (forms) {
    return { rows: forms, fee: forms.slice(1).some(x => x[1] !== '') ? 0 : feeOf(text.split(/\r?\n/).filter(x => !FORM.test(x) && (EACH.test(x) || isOffer(x)))) };
  }
  const marked = partsOf(joined(text).map(x => ({ line: politely(clean(x), NO.test(x.normalize('NFKC'))), tick: TICK.test(x), no: Number(x.normalize('NFKC').match(NO)?.[1] ?? 0) })).filter(x => x.line));
  const lines = marked.map(x => x.line);
  // 4567 처럼 끝이 00 이 아닌 네 자리를 적은 줄이 있으면, 네 자리는 모두 전화 뒷자리다
  const tails = lines.some((x) => {
    const [, n] = without(noUnit(x), x.match(PHONE)).match(TAIL) ?? [];
    return n && Number(n) % 100 > 0 && !/^20[23]\d$/.test(n);
  });
  // 물건값이 적혀 있으면 이름 뒤에 단위 없이 적은 작은 수도 수량이다. 같은 이름에 1, 2 를 붙인 것은 이름이 같은 다른 분이다
  const few = lines.filter(isLoose);
  const priced = lines.some(x => GOODS.test(x) && wonIn(x, true)) || lines.some(x => /(?:수량|개수|갯수|인원)$/.test(x) && !/\d/.test(x))
    || (few.length > 1 && few.length * 2 >= lines.length && lines.some(x => !few.includes(x) && wonIn(x, true) && !EACHONE.test(x))); // '딸기 12,000원' 아래에 저마다 수를 적은 것
  const loose = priced && new Set(few.map(x => plain(x.match(LOOSE)[1]))).size === few.length;
  const near = marked.map(x => isOne(first(x.line)));
  const found = marked.map(({ line, tick, no, out }, i) => {
    const alone = tidy(without(line, wonIn(line, true)).replace(/\(.*$/, '')).replace(/님$/, ''); // 이름만 적은 줄. '정기형', '정기형 3만'
    const sure = isTalk(line) && !TALK.test(line) && isSure(first(line).replace(/\(.*$/, '')) && (no > 0 || (isSure(alone) && near[i - 1] && (near[i + 1] ?? true)));
    const parts = isTalk(line) && !sure && !/[:：,]/.test(line) ? [] : several(line, lines.length === 1);
    return { line, tick, no, out, who: parts.map(x => one(x, tails, loose, sure || (parts.length > 1 && isTalk(x) && isSure(first(x))))).filter(Boolean) };
  });
  // 명단 위에 적은 물건의 값. 1번부터 번호를 매긴 명단이면 그 위의 것이고, 번호가 없으면 맨 위에 이어 적은 것이다
  const start = found.findIndex(x => x.no === 1 && x.who.length);
  const top0 = found.slice(1).every(x => isOffer(x.line) || !wonIn(x.line, true)) && found.some(x => isOne(first(x.line))) ? found.findIndex(x => x.who.length && !(isOffer(x.line) && takeCount(x.line).count === 1 && !isOne(first(x.line)))) : 0; // 이름은 '김보기' 처럼 적고 값은 그 위에만 적은 것
  found.slice(0, start < 0 ? Math.max(0, top0) : start).filter(x => !x.no && isOffer(x.line)).forEach((x, _, all) => (start > 0 || all.length > 1) && Object.assign(x, { who: [], offer: true }));
  const some = found.filter(x => x.who.length);
  const ticked = some.some(x => !x.tick); // 모든 줄에 붙은 '✅' 는 꾸밈이다
  const all = some.flatMap(({ tick, who, out }) => who.map(x => ({ ...x, mark: out ? '취소' : x.mark || (tick && ticked ? '완납' : '') })));
  // 첫 줄에 적은 모임 이름이나 물건의 이름. 다른 줄에는 모두 금액이 있거나, 첫 줄에만 금액이 있다
  const [top, ...rest] = all;
  const isTitle = rest.length > 1 && !(some[0].no && some[1]?.no) && !isOne(first(top.name)) && !isCompany(top.name) && !isFirm(first(top.name));
  const isHead = some.length > 2 && some[0].who.length === 1 && !some[0].no && some.slice(1).every((x, i) => x.no === i + 1) && !isOne(first(top.name)); // 1번부터 번호를 매긴 명단의 첫 줄에만 번호가 없다
  const isFee = x => /\d\s*월\s*(?:분\s*)?(?:회비|관비|원비|수강료|참가비|월세|비용)$/.test(x.name); // '보기배드민턴클럽 12월 회비'. '별빛 회비' 는 사람일 수 있다
  const people = isHead || (isTitle && (rest.every(x => (x.won === '') !== (top.won === '')) || (isFee(top) && !rest.some(isFee)))) ? rest : all;
  const heads = found.filter(x => (x.who.length ? people === rest && x === some[0] : EACH.test(x.line) || KIND.test(x.line) || x.offer)).map(x => x.line);
  const fee = people.some(x => x.won !== '') ? 0 : feeOf(heads);
  return { rows: tableOf(people), fee, rest: restOf(text, people) };
}
export const linesOf = text => readLines(text).rows;
