// 글로 적거나 붙여 넣은 명단을 표로 바꾼다. '1. 김보기 5만원', '이하늘 010-0000-0002 30,000', '박구름, 최나무, 정바다 각 5만원', '302호 45만'
import { read } from '../phone/core/money.js';
import { MYSELF, talkOf } from '../phone/parcel/talk.js';
import { takeCount } from './count.js';
import { labelOf } from './list.js';
import { isChaff, isCompany, isFirm, isPerson, isRole, isSurname, noUnit, onlyChaff, plain, tidy, unitOf } from './names.js';

const PHONE = /(?:^|[^\d,.-])((?:\+82[\s.-]?|0)\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4})(?!\d)/;
const DATE = /(?:^|[\s/|,(])(?:20)?\d\d[.\-/]\s?\d{1,2}[.\-/]\s?\d{1,2}\.?(?!\d)|(?:\d{1,2}월\s?)?\d{1,2}일|(?:^|\s)\d{1,2}[/.-]\d{1,2}(?![\d\-만천])|[/|,]\s*\d{1,2}[/.-]\d{1,2}$/g;
const NUMBER = '일이삼사오육칠팔구십백천';
const WON = [ // 돈으로 보이는 것부터. 쉼표나 만, 천, 원이 있으면 틀림없이 돈이다
  /(?:^|[^\d,.])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s?만(?:\s?\d+\s?천|\s?\d{1,4}(?=\s?원))?|\d+\s?천|\d{3,}(?=\s?원))\s?원?(?![\d만천])/,
  new RegExp(`(?:^|\\s)([${NUMBER}]+\\s?만(?:\\s?[${NUMBER}]*천)?)\\s?원`), // '오만원'
];
const BARE = /(?:^|[^\d,.-])(\d{3,}00|\d{5}|\d{7})(?![\d\-.년월일호번기])/; // '50000', '12345'
const FOUR = /(?:^|[^\d,.-])([1-9]\d00)(?![\d\-.년월일호번기])/; // '5000'. 전화 뒷자리일 수도 있다
const TAIL = /(?:^|[^\d-])(\d{4})(?!\d|호|년|-)/;
const TALK = /안녕|감사(?!\s+[가-힣]{3}(?![가-힣]))|부탁|안내|계좌|예금주|기한|마감|까지|바랍니다|드립니다|드려요|합니다|입니다|주세요|세요|https?:|(?:은행|뱅크|농협|수협|신협|우체국)\s*[\d-]{8}/;
const MARK = '(?:입금|송금|이체|납부)?(?:완료|완납|확인|했음|함)|입금|송금|이체|납부|완|냄|냈음|미납|미입금|미납부|씩|원|[oxㅇ○◯×]';
const MARKS = new RegExp(`\\(\\s*(?:${MARK})?\\s*\\)|(?:^|\\s)(?:${MARK})(?=[\\s!.~]|$)`, 'gi'); // '(완납)', '입금완료', 'O'

// 이름 옆에 적어 둔 표시. '✅ 김보기', '이하늘 O', '박구름(완납)' 은 이미 받은 분이고, '최나무 불참' 은 받을 돈이 없는 분이다
const TICK = /[\u2705\u2611\u2714\u2713\u2B55]/;
const PAID = /(?:^|[\s(])(?:완납|영수|(?:입금|송금|이체|납부)(?:\s?(?:완료|확인|했음|함|됨))?|완료?|냄|냈음|[oㅇ○◯])(?=[\s).!~]|$)(?!\s*(?:전|안|못|예정|대기))/i;
const LEFT = /(?:^|[\s(])(불참|취소|환불|휴원|휴회|퇴원|퇴회|탈퇴|탈회)(?:합니다|할게요|이?요|함)?(?=[\s).!~]|$)/;

const MANY = /^(?:\d+|한|두|세|네|반|다섯|여섯|일곱|여덟|아홉|열)(?:박스|상자|봉지?|세트|개|팩|망|병|묶음|통|판|포대?|단|줄|근|킬로|kg)씩?$/i; // '한박스', '두상자'. 성씨로 시작해도 이름이 아니다
const KIN = /(?:엄마|아빠|어머니|아버지|맘|모|부)$/;

const first = text => text.split(/[\s:：,/]/)[0].replace(/님$/, '');
const isOne = x => /^[가-힣]{3}$/.test(x) && isSurname(x) && !onlyChaff(x) && !onlyChaff(x.replace(/[은는을를로도]$/, '')) && !MANY.test(x) && !(read(x) > 0); // '송금은' 은 이름이 아니다
const looksName = x => (isPerson(plain(x).replace(/[a-z\d]$/, '')) || isCompany(x)) && !onlyChaff(x);
const wonIn = (text, tails) => [...WON, BARE, ...tails ? [] : [FOUR]].map(shape => text.match(shape)).find(Boolean);
const without = (text, found, said = found?.[1]) => (found ? `${text.slice(0, found.index + found[0].indexOf(said))} ${text.slice(found.index + found[0].length)}` : text);
const numberOf = found => (found ? read(found[1].replace(/\s/g, '')) : '');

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
  const whole = line.replace(/\s*\(?(?:총|이상|등)?\s*\d{1,3}\s*[명인]\)?$/, '');
  const each = whole.match(/[\s,]*(?:각각?|1?인당|한\s?[분명]당)\s*(\S+(?:\s원)?)$/) ?? (whole.endsWith('씩') ? whole.match(/[\s,]+(\S+?)씩$/) : null);
  const said = each ? whole.slice(0, each.index) : whole;
  const bare = x => tidy(without(without(x, x.match(PHONE)), wonIn(x, true)).replace(MARKS, ' ').replace(/[()]/g, ' '));
  for (const text of [said, said.replace(/^[^:：]{1,14}[:：]\s*/, '')]) {
    const parts = text.split(/\s*[/·、&|]\s*|,\s*(?!\d{3}(?!\d))/).map(tidy).filter(Boolean);
    if (parts.length > 1 && parts.every(x => looksName(bare(x)))) {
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
function isTalk(line) {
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
const LOOSE = /^(.*[가-힣])\s*(?:[-–:：x×*(]\s*|\s)([1-9]\d?)\s*\)?$/i;
const isLoose = x => LOOSE.test(x) && !/(?:^|\s)(?:초|중|고|초등|중등|고등|반|조|팀|부|기|학년)$/.test(x.match(LOOSE)[1]);
// 하나에 얼마인 물건값이 적힌 줄. '3개월 30만원' 은 아니다
const GOODS = /공구|공동\s?구매|단가|판매가|(?:개|팩|봉지?|통|병|망|판|박스|상자|세트|킬로|kg)\s?당|\d\s?(?:박스|상자|봉지?|세트|개(?!월|년|인)|팩|망|병(?!원)|통(?!장)|판|포대?|킬로|kg)/i;
function markOf(text) {
  const [, left] = text.match(LEFT) ?? [];
  return left && (text.match(/\d+/g) ?? []).length < 2 ? left : PAID.test(text) ? '완납' : ''; // '3개에서 1개 취소' 는 아직 살 분이다
}
function one(whole, tails, loose) {
  if (isTalk(whole)) {
    return undefined;
  }
  const mark = markOf(without(whole, whole.match(PHONE)));
  const few = loose && isLoose(whole) && whole.match(LOOSE);
  const { count, rest: said } = few ? { count: Number(few[2]), rest: few[1] } : takeCount(whole);
  const line = said.replace(/\([^()]*\s\)/g, ' '); // '(형제 2명)' 에서 수를 뺀 나머지
  const phone = line.match(PHONE);
  const place = unitOf(line);
  const rest = noUnit(without(line, phone).replace(DATE, ' '));
  const money = wonIn(rest, tails);
  const left = without(rest, money);
  const tail = phone ? undefined : left.match(TAIL);
  const name = nameIn(without(left, tail));
  const unit = place && tidy(line.match(/(?:제?\d{1,4}동\s*)?(?:[a-z가-하]동\s*)?(?:제|b|지하\s?)?\d{1,4}호|[1-9]\d{1,3}-\d{3,4}/i)?.[0] ?? '');
  return /\p{L}/u.test(name) && !onlyChaff(name) ? { name, won: numberOf(money), phone: phone?.[1] ?? tail?.[1] ?? '', unit, count, mark } : unit ? { name: unit, won: numberOf(money), phone: phone?.[1] ?? '', unit, count, mark } : undefined;
}
// 카톡 방에서 골라 복사한 말. 말한 분마다 한 줄이고, 수량은 그분이 마지막에 적은 것이다. 계좌를 알리기만 한 분은 뺀다
const TELLS = /계좌|예금주|공지|안내|마감|보내\s?주세요|보내\s?주시|입금해\s?주|(?:은행|뱅크|농협|우체국)\s*[\d-]{8}/;
const isOffer = text => GOODS.test(text) && Boolean(wonIn(text, true)); // '귤 1박스 12,000원'
function speakers(messages) {
  const all = new Map();
  messages.filter(x => x.who && x.who !== MYSELF).forEach(({ who, text }) => all.set(who, [...all.get(who) ?? [], text]));
  const hosts = new Set(messages.filter(x => isOffer(x.text)).map(x => x.who)); // 한 분만 값을 적었으면 그분은 파는 분이다. 저도 산다고 따로 적었을 때만 받을 분이다
  return Array.from(all, ([name, list]) => {
    const texts = hosts.size === 1 && hosts.has(name) && all.size > 2 ? list.map(x => (isOffer(x) ? '안내' : x)) : list;
    const said = texts.map(x => ({ n: takeCount(x).count, more: /추가|더\s/.test(x) })).filter(x => x.n !== undefined);
    const count = said.reduce((n, x) => (x.more ? (n ?? 0) + x.n : x.n), undefined);
    const last = texts.filter(x => takeCount(x).count !== undefined || LEFT.test(x)).pop() ?? '';
    return { name, won: '', phone: '', unit: '', count, mark: markOf(last), tells: count === undefined && texts.every(x => TELLS.test(x)) };
  }).filter(x => !x.tells);
}
// 한 번만 적은 낼 돈. '회비: 50,000원', '1인당 3만원'. 값이 둘이면('성인 5만, 학생 3만') 누구의 것인지 몰라 쓰지 않는다
const NO = /^\s*(?:\(?(\d{1,3})(?:\s*[.)번]|[\uFE0F\u20E3]+|\s+(?=[가-힣]))\s*(?!\d))/m; // 줄 앞의 차례 번호
const EACH = /회비|참가비|비용|금액|가격|단가|판매가|공구|관비|수강료|원비|교육비|월세|[인개팩봉통병상박스트]당|1인|한\s?[분명개]|각자|씩/;
const NOTFEE = /합계|총|잔액|이월|예산|지출|벌금|벌칙|과태료|연체|미납|지난|찬조|후원|할인|배송비|택배비/;
function feeOf(lines) {
  const found = lines.filter(x => !NOTFEE.test(x)).flatMap(x => x.split(/\s*[/,]\s*(?!\d{3}(?!\d))/)).map(x => numberOf(wonIn(without(x, x.match(PHONE)), true))).filter(n => n >= 1000);
  return new Set(found).size === 1 ? found[0] : 0;
}

function tableOf(list) {
  const [units, counts, marks] = [list.some(x => x.unit), list.some(x => x.count !== undefined), list.some(x => x.mark)];
  return list.length ? [['이름', '받을 금액', '전화', ...units ? ['동호수'] : [], ...counts ? ['수량'] : [], ...marks ? ['비고'] : []], ...list.map(x => [x.name, x.won, x.phone, ...units ? [x.unit] : [], ...counts ? [x.count ?? ''] : [], ...marks ? [x.mark] : []])] : [];
}
// → { rows: 표, fee: 모두가 낼 돈으로 한 번만 적힌 금액(없거나 저마다 금액이 있으면 0) }
export function readLines(text) {
  const { messages, framed } = talkOf(text);
  if (framed) {
    // 총무가 말 하나에 적어 준 명단이 말한 분들보다 짧지 않으면 그것이 받을 명단이다. 차례 번호 없이 수량만 적은 몇 줄은 한 분이 여러 가지를 시킨 것일 수 있다
    const lists = messages.map(x => ({ ...readLines(x.text), no: NO.test(x.text) })).filter(({ rows: [head = [], ...rows], no }) => rows.length > 2 && rows.filter(x => isOne(first(x[0]))).length * 2 > rows.length && (no || rows.length > 4 || rows.some(x => !x[head.indexOf('수량')])));
    const most = lists.reduce((a, b) => (b.rows.length >= (a?.rows.length ?? 0) ? b : a), undefined);
    if (most && most.rows.length > new Set(messages.map(x => x.who)).size) {
      return { rows: most.rows, fee: most.fee || (most.rows.slice(1).some(x => x[1] !== '') ? 0 : feeOf(messages.flatMap(x => x.text.split('\n')).filter(x => EACH.test(x)))) };
    }
    return { rows: tableOf(speakers(messages)), fee: feeOf(messages.flatMap(x => x.text.split('\n')).filter(x => EACH.test(x) || (isOffer(x) && takeCount(x).count === 1))) };
  }
  const marked = text.split(/\r?\n/).map(x => ({ line: clean(x), tick: TICK.test(x), no: Number(x.normalize('NFKC').match(NO)?.[1] ?? 0) })).filter(x => x.line);
  const lines = marked.map(x => x.line);
  // 4567 처럼 끝이 00 이 아닌 네 자리를 적은 줄이 있으면, 네 자리는 모두 전화 뒷자리다
  const tails = lines.some((x) => {
    const [, n] = without(noUnit(x), x.match(PHONE)).match(TAIL) ?? [];
    return n && Number(n) % 100 > 0 && !/^20[23]\d$/.test(n);
  });
  // 물건값이 적혀 있으면 이름 뒤에 단위 없이 적은 작은 수도 수량이다. 같은 이름에 1, 2 를 붙인 것은 이름이 같은 다른 분이다
  const few = lines.filter(isLoose);
  const loose = lines.some(x => GOODS.test(x) && wonIn(x, true)) && new Set(few.map(x => plain(x.match(LOOSE)[1]))).size === few.length;
  const found = marked.map(({ line, tick, no }) => ({ line, tick, no, who: (isTalk(line) && !/[:：,]/.test(line) ? [] : several(line, lines.length === 1)).map(x => one(x, tails, loose)).filter(Boolean) }));
  const some = found.filter(x => x.who.length);
  const ticked = some.some(x => !x.tick); // 모든 줄에 붙은 '✅' 는 꾸밈이다
  const all = some.flatMap(({ tick, who }) => who.map(x => ({ ...x, mark: x.mark || (tick && ticked ? '완납' : '') })));
  // 첫 줄에 적은 모임 이름이나 물건의 이름. 다른 줄에는 모두 금액이 있거나, 첫 줄에만 금액이 있다
  const [top, ...rest] = all;
  const isTitle = rest.length > 1 && !isOne(first(top.name)) && !isCompany(top.name) && !isFirm(first(top.name));
  const isHead = some.length > 2 && some[0].who.length === 1 && !some[0].no && some.slice(1).every((x, i) => x.no === i + 1) && !isOne(first(top.name)); // 1번부터 번호를 매긴 명단의 첫 줄에만 번호가 없다
  const isFee = x => /\d\s*월\s*(?:분\s*)?(?:회비|관비|원비|수강료|참가비|월세|비용)$/.test(x.name); // '보기배드민턴클럽 12월 회비'. '별빛 회비' 는 사람일 수 있다
  const people = isHead || (isTitle && (rest.every(x => (x.won === '') !== (top.won === '')) || (isFee(top) && !rest.some(isFee)))) ? rest : all;
  const heads = found.filter(x => (x.who.length ? people === rest && x === some[0] : EACH.test(x.line))).map(x => x.line);
  const fee = people.some(x => x.won !== '') ? 0 : feeOf(heads);
  return { rows: tableOf(people), fee };
}
export const linesOf = text => readLines(text).rows;
