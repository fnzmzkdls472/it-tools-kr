// 받을 사람의 명단을 읽는다. 엑셀 표와, 달마다 칸이 있는 장부를 모두 읽는다. 글로 적은 명단은 lines.js 가 먼저 표로 바꾼다
import { read } from '../phone/core/money.js';
import { monthLabel } from '../phone/tuition/labels.js';
import { isMobileish, isPhone, phoneOf } from '../ship/people.js';
import { dayOf, wonOf } from './bank.js';
import { countOf } from './count.js';
import { isCommon, isCompany, isPerson, isSurname, keysOf, monthsIn, onlyChaff, plain, tidy, unitOf } from './names.js';

const LOOK = 20; // 제목 줄은 이 안에 있다
const SOME = 200;
export const MOST = 5000; // 명단은 이만큼까지
const sum = list => list.reduce((n, x) => n + x, 0);

export const flat = text => tidy(text).normalize('NFKC').toLowerCase().replace(/[\s*:;_\-./·ㆍ'"~]+/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, '');
// '50,000', '5만원', '3만 5천', '월 5만원', '50,000원(형제할인)', '일금 50,000원정', '15만+2만', '50.000원'
export function dueOf(x) {
  const text = tidy(x).replace(/^[₩￦\\]\s*/, '');
  if (typeof x === 'string' && /^\d{1,3}(?:\.\d{3})+\s*원?$/.test(text)) {
    return Number(text.replace(/\D/g, ''));
  }
  const won = wonOf(x) ?? (read(text) || 0);
  if (won || !/\d|만|천/.test(text)) {
    return won;
  }
  const parts = text.replace(/\([^)]*\)?/g, ' ').replace(/^\s*(?:매월|매달|월|일금|금|약|총|각)\s*/, '').replace(/\s*(?:정|\/\s*(?:월|달|\d?[인명])|\.-|씩)?\s*$/, '').split(/\s*\+\s*/).map(y => read(tidy(y)));
  return parts.every(y => y > 0) ? sum(parts) : 0;
}

// ---- 칸의 제목
const FEE = '(?:월회비|연회비|회비|수강료|원비|교육비|수업료|학원비|관비|레슨비|교습비|강습비|강의료|월세|임대료|임차료|차임|관리비|이용료|사용료|참가비|참가비용|후원금|기부금|찬조금?|약정금|약정)';
const HEADS = [
  // 돈을 보내는 사람의 이름. 명단의 이름과 다를 때 쓴다
  ['payer', /^(?:실제?)?(?:입금|송금|예금|납부|납입|보내는|보낸|보내실|보내신|보내시는|입금하는|입금한|입금하실|입금하신|(?:입금|송금)하시는|계좌)(?:자|인|주|분|사람)의?(?:명|이름|성명|성함)?(?:[이가]?(?:다를경우|다른경우|다르면)(?:적어.*)?)?$|^(?:입금|입금통장|통장)(?:명|이름)$|^(?:보호자|학부모|부모님?|어머니|아버지|어머님|아버님|엄마|아빠|모|부)(?:명|이름|성명|성함)?$|^(?:대표자?|대표자명|대표이사)(?:이름|성명)?$/],
  ['wing', /^(?:동|동명|동번호|건물|건물명)$/],
  ['unit', /^(?:동호수?|호수|호실|호|세대|세대호수|방|방번호|객실)$/],
  ['name', /^(?:(?:원생|원아|학생|수강생|관원|회원|아동|아이|유아|자녀|수련생|교육생|단원|선수|고객|손님|주문자|주문하신분|구매자|신청자|신청인|참가자|참석자|후원자|교인|성도|입주자|세대주|세입자|임차인|계약자|동문|직원|사원|주문인|참여자|기부자|입주민|조합원|졸업생|수강자|거래처|업체|회사|상호|매출처|가맹점|입주사|법인|고객사|매장|점포|업소|대리점|공급받는자(?:상호)?)(?:명|이름|성명|성함)?|이름|성명|성함|상호명?|참가팀명?|팀명)$/],
  ['nick', /^(?:닉네임|별명|별칭|아이디|대화명|활동명|id)$/], // 이름 칸이 따로 없을 때만 이름이다
  ['phone', /(?:전화|전화번호|연락처|휴대폰|휴대폰번호|핸드폰|핸드폰번호|휴대전화|휴대전화번호|비상연락망|hp)\d?$/],
  ['group', /^(?:반|반명|반이름|수강반|클래스|과정|학년|학년반|학번|기수|기|조|팀|부서|소속|구분|분류|직책)$/],
  ['total', /^(?:총|실)?(?:합계|합계액|합계금액|계|합|총계|총합계|총금액|총액)$/], // 받을 돈을 더한 것일 때도, 이미 낸 돈을 더한 것일 때도 있다
  ['pay', /^결제(?:금액|금|액)$/], // 주문 목록이면 받을 돈이고, 명단이면 이미 낸 돈이다
  ['left', /^(?:미수|미납|(?:외상|현|현재)?잔액|미수잔액|미납액|미납금|미납금액|미납회비|연체금|연체금액|남은금액|잔금|외상값)$/],
  ['mark', /^(?:입금|납부|납입|수납|결제|수금|지불|완납)(?:방법|수단|방식|구분|종류|유형|형태|상태|여부|확인|완료|유무|현황|(?:완료|확인)여부)?$|^영수청구(?:구분)?$|^(?:카드현금|현금카드)(?:구분|여부)?$|^확인$/], // '카드', '완납', 'O' 를 적는 칸
  ['got', /^(?:총|실)?(?:입금|납부|납입|수납|받은|낸)(?:액|금액|돈|금|완료|일|일자|날짜|여부|확인)?$|^결제(?:완료|일|일자|날짜|여부|확인)?$|^(?:전월|전기|이전|이월)(?:미수|미납|이월|잔액).*$|^(?:차액|남은돈|확인|보증금)$/],
  ['due', new RegExp(`^(?:월|한달|이번달|이달|당월|금월|연|년|기본|정기|총|최종|실)*(?:${FEE}|(?:주문|청구|결제|납부|판매)(?=.))(?:금액|액)?(?:합계|총액|총계|계)?$|^${FEE}(?:(?:[+&,]|및|와|과)${FEE})+$|^(?:이번달|이달|당월|금월|기본|최종|한달|매달|매월|월)?(?:금액|청구|청구금액|청구액|미수금|미수금액|미수액|상품(?:금액|가격|대금|값)|(?:받을|낼)(?:금액|돈|액)|(?:납부|납입|입금|결제|송금|수납)(?:할|하실)금액|월(?:납입|납부)(?:금|액|금액)|보증금월세|입금예정금?액|고지금?액|부과금?액|할인후금액|주문금액|주문총액|판매금액|판매가격?|공급대가|단가|가격|정가|정상가)$`)],
  ['day', /^(?:날짜|일자|(?:작성|발급|지출|사용|구입|집행)일자?|주문일시?|주문일자|결제일시?|거래일자?)$/],
  ['state', /^(?:상태|재원|재원여부|재적|재적상태|회원상태|등록상태|수강상태|주문상태|재원상태)$/],
  ['note', /^(?:비고|메모|특이사항|참고)$/],
  ['since', /^(?:최초|첫)?(?:입주|입실|입소|입관|입학|입원|입회|가입|등원|수강|개강|등록|계약|임대)(?:시작)?(?:일|일자|날짜)$/], // 다달이 내는 분이 언제부터 내는지
  ['count', /^(?:총|주문|신청|구매|구입|예약|참석|참가|동반)?(?:수량|개수|갯수|인원|인원수|명수|구좌|구좌수|박스수|참석자수)$/],
  ['none', /^(?:순번|번호|연번|no|공급가액|세액|부가세|승인번호|주민등록번호|생년월일|주소|이메일|품목|품목명|상품|상품명|옵션)$/],
];
const DUES = ['due', 'total', 'pay', 'left'];
const [PLAIN, TOTAL] = [new RegExp(`${FEE}|미수`), /합계|총|계$/];
// 더한 칸이 따로 없으면 더해서 받을 돈으로 보는 칸들. [바탕이 되는 돈, 함께 받는 돈]
const VAT = '부가세|부가가치세|세액|vat';
const ADDED = [
  [/^(?:월세|임대료|임차료|차임)$/, new RegExp(`^(?:(?:관리|수도|전기|가스|난방|주차|청소|인터넷|유선|케이블|tv|정화조)(?:비|세|료|요금|사용료)?|공과금|${VAT})$`)],
  [/^(?:월)?(?:수강료|원비|교육비|수업료|학원비|관비|레슨비|교습비|강습비|회비)$/, /^(?:(?:교재|재료|차량|차량운행|셔틀|급식|간식|특강|도복|방과후|교구|보충|악보|연습실|책)비?|책값|교재대|식비|식대|심사비|승급비|콩쿨비|대회비|추가|추가금|기타)$/],
  [/^공급가액$/, new RegExp(`^(?:${VAT})$`)],
  [/^(?:금액|주문금액|상품(?:금액|가격|대금|값))$/, /^(?:배송비|택배비|배송료|택배료)$/],
];
const PACKED = /^(?:(20\d\d)(0[1-9]|1[0-2])|(2\d)[.\-/](0[1-9]|1[0-2]))$/; // '202601', '26.01'
function monthOf(x) { // 달만 적은 제목
  const [, a, b, c, d] = PACKED.exec(tidy(x)) ?? [];
  return monthLabel(x) ?? (a || c ? { what: 'month', month: Number(b ?? d), year: Number(a ?? `20${c}`) } : undefined);
}
const whatOf = text => HEADS.find(([, shape]) => shape.test(text))?.[0] ?? '';
// '1. 성함', '입금자명을 적어 주세요' 같은 신청서의 물음은 물음을 뺀 말로 본다
const asked = x => tidy(x).replace(/^\d{1,2}\s*[.)]\s*(?=[가-힣])/, '').replace(/[을를]\s*(?:정확히|정확하게|꼭|모두|함께)?\s*(?:적어|입력|써|기재|작성|남겨|알려).*$/, '');
export function labelOf(x) {
  if (monthOf(x)) {
    return 'month';
  }
  const text = flat(asked(x));
  const rest = text.replace(/^(?:(?:20)?\d\d년도?)?(?:\d{1,2}월분?)?(?=.)/, '');
  const what = whatOf(rest);
  if (!text.slice(0, text.length - rest.length).includes('월') || ![...DUES, 'got', 'mark'].includes(what)) {
    return DUES.includes(what) ? what : whatOf(text);
  }
  // '12월 합계' 와 '12월 청구액' 은 받을 돈이고, '12월 월세' 와 '12월 입금액' 은 달마다 있는 칸이다
  return what === 'mark' ? what : what === 'got' ? (/[액금돈]$/.test(rest) ? 'month' : what) : /합계|총|계$|청구|금액|미[수납]/.test(rest) ? what : 'month';
}
const isTotal = x => /^(?:합계|총합계|총계|계|소계|누계|평균|인원|총원|총인원|합|total|sum)$/.test(flat(x));
const isGoods = title => /^(?:상품|품목|품명|수량|단가|배송비|주문)/.test(title);
// 이름 칸이 비어 있을 때 윗분의 줄인지 알려 주는 칸
const isItem = title => /^(?:상품|품목|품명|항목|내역|내용|구분|분류|옵션|메뉴|과목|수업|강좌|강의|비목)/.test(title);
const CLASS = /^.{0,6}(?:\d(?:학년|기|차|조)|[가-힣a-z\d](?:반|팀)|(?:유치|초등|중등|고등|성인|일반|학생)부)$/; // '햇살반' 이 든 칸은 이름 칸이 아니다
const hasMoney = cells => cells.some(x => Math.abs(wonOf(x) ?? 0) >= 1000 && !/^20\d\d(?:[.\-/]\d{1,2}|0[1-9]|1[0-2])?$/.test(tidy(x))); // 2026 은 해이고 2026.01 과 202601 은 달이다

const FREE = /^(?:0+원?|(?:회비|원비|전액)?면제(?:자|대상자?)?|무료|무상|제외|없음|해당없음|장학생?)$/;

// ---- 달마다 칸이 묶인 장부. 윗줄의 '11월', '12월' 아래에 '수강료, 교재비, 납부일' 이 되풀이되거나, 한 줄에 '11월 수강료, 11월 납부일, 12월 수강료 …' 처럼 적혀 있다
const OVER = /[([]?(?:(20\d\d|\d\d)\s*(?:년도?|[.\-/])\s*)?(1[0-2]|0?[1-9])\s*월(?![세생드급])(?:\s*분(?![가-힣]))?[)\]]?/;
const HOW = /^(?:카드|현금|이체|계좌이체|계좌|송금)$/; // 낸 방법마다 나눈 칸
// 제목에 적힌 달 하나와, 달을 뺀 나머지 말
function monthOn(title) {
  const text = asked(title);
  const [all, y = '', month] = monthsIn(text).length === 1 ? OVER.exec(text) ?? [] : [];
  const { month: m, year } = monthOf(title) ?? {}; // 엑셀 날짜로 적은 '2026-12-01' 도 달이다
  return all ? { year: y && Number(y.length === 2 ? `20${y}` : y), month: Number(month), rest: tidy(text.replace(all, ' ')) } : m ? { year: year ?? '', month: m, rest: '' } : undefined;
}
const isBack = list => list.slice(1).filter((m, i) => (list[i] - m + 12) % 12 === 1).length * 2 > list.length - 1; // 12월이 왼쪽이고 오른쪽으로 갈수록 앞의 달인지
// up: 윗줄(없으면 한 줄로 된 제목), down: 아랫줄, body: 사람의 줄들. 달마다 되풀이되는 돈 칸이 없으면 undefined
function bookOf(first, second, body) {
  const [up, down] = [first, second].map(list => list?.map((x, i) => (/^20\d\d\.1$/.test(tidy(x)) && /\.0?9$/.test(tidy(list.slice(0, i).filter(y => tidy(y)).pop())) ? `${tidy(x)}0` : x))); // 엑셀이 숫자로 바꾼 2026.10 은 2026.1 로 온다
  const columns = Array.from({ length: Math.max(up?.length ?? 0, down.length) }, (_, i) => i);
  let over;
  let kind = ''; // 윗줄의 '청구액 | 입금액' 아래에 같은 달들이 두 번 넘게 있을 때, 그 달 칸이 무엇인지
  const lows = down.map(x => monthOn(x)?.month).filter(Boolean);
  const isKinds = up && new Set(lows).size > 1 && lows.length >= new Set(lows).size * 2;
  let year = ''; // 윗줄에 '2025년 | 2026년' 이 있고 아래에 '1월 회비, 1월 납부일, 2월 회비 …' 가 있는 것
  const when = columns.map((i) => {
    if (tidy(up?.[i])) { // 합친 칸은 첫 칸에만 적혀 있다
      over = monthOn(up[i]);
      year = Number(/^(20\d\d)년?도?$/.exec(flat(up[i]))?.[1] ?? 0) || '';
      kind = isKinds && !over && !year ? tidy(up[i]) : '';
    }
    const low = over ? undefined : monthOn(down[i]);
    return over ? { ...over, rest: tidy(down[i]) || over.rest } : low && { ...low, year: low.year || year, rest: low.rest || kind };
  });
  let [turn, had, before] = [0, new Set(), 0]; // '1월 … 12월 | 1월' 의 뒤에 있는 1월은 새해의 것이다
  when.filter(Boolean).forEach((x) => {
    const say = `${x.year}-${x.month}-${flat(x.rest)}`;
    before && before !== x.month && had.has(say) && ([turn, had] = [turn + 1, new Set()]);
    had.add(say);
    before = x.month;
    x.turn = turn;
  });
  const key = i => `${when[i].turn}-${when[i].year}-${when[i].month}`;
  up || columns.forEach(i => !when[i] && when[i - 1] && !when[i - 1].low && !when[i - 1].rest && tidy(down[i]) && !body.some(x => hasMoney([x[i]])) && columns.filter(j => j && flat(down[j]) === flat(down[i]) && monthOn(down[j - 1])).length > 1 && (when[i] = { ...when[i - 1], rest: tidy(down[i]), low: true })); // '1월 | 납부일 | 2월 | 납부일'
  up && columns.forEach(i => when[i] && ['name', 'unit', 'wing', 'nick', 'phone', 'group', 'since', 'none'].includes(labelOf(down[i])) && (when[i] = undefined)); // 왼쪽 위의 '12월 현재' 아래에 있는 이름과 연락처
  const isAgain = list => i => list.some(j => when[j] && key(j) !== key(i) && flat(when[j].rest) === flat(when[i].rest));
  const what = columns.map(i => (when[i] ? labelOf(when[i].rest) : ''));
  const isPaid = x => hasMoney([x]) || (/만|천|원|^\d{1,3}(?:\.\d{3})+$/.test(tidy(x)) && dueOf(x) >= 1000); // '10만원', '100.000'
  const isWon = i => body.some(x => isPaid(x[i]));
  const owed = columns.filter(i => when[i] && (['due', 'total', 'pay'].includes(what[i]) || (!what[i] && !HOW.test(flat(when[i].rest)) && isWon(i))));
  const paid = columns.filter(i => what[i] === 'got' && /[액금돈]$/.test(flat(when[i].rest)));
  const lefts = columns.filter(i => when[i] && what[i] === 'left' && isWon(i)); // '11월 미수 | 12월 미수'
  const [won] = [owed, paid, lefts].filter(list => list.some(isAgain(list)));
  if (!won) {
    return undefined;
  }
  const isRare = (i) => { // 합계인데 달마다 있지 않은 것
    const monthsOf = list => new Set(list.map(key)).size;
    return TOTAL.test(flat(when[i].rest)) && monthsOf(columns.filter(j => when[j] && flat(when[j].rest) === flat(when[i].rest))) * 2 <= monthsOf(columns.filter(j => when[j]));
  };
  up && columns.forEach(i => when[i] && !tidy(up[i]) && isRare(i) && (when[i] = undefined));
  up && columns.forEach(i => when[i] && !tidy(up[i]) && (columns.some(j => j < i && when[j] && key(j) === key(i) && flat(when[i].rest) && flat(when[j].rest) === flat(when[i].rest)) || ((what[i] ? what[i] !== 'due' : !won.includes(i)) && !isAgain(columns)(i))) && (when[i] = undefined)); // 마지막 달의 오른쪽에 이어진 '비고' 나 '합계' 는 그 달의 것이 아니다
  const isNoted = (i) => { // 제목으로는 모르지만 달마다 날짜나 'O' 를 적은 칸
    const list = won.includes(i) || what[i] === 'due' ? [] : columns.filter(j => when[j] && flat(when[j].rest) === flat(when[i].rest)).flatMap(j => body.map(x => x[j])).filter(x => tidy(x));
    return list.length > body.length / 2 && list.filter(x => dayOf(x, 2000) || toldIn(x)).length > list.length / 2;
  };
  const groups = Array.from(new Set(won.filter(i => when[i]).map(key)), (k) => {
    const cols = columns.filter(i => when[i] && key(i) === k);
    const mine = cols.filter(i => won.includes(i));
    const some = body.filter(x => mine.some(i => isPaid(x[i])));
    const notes = cols.filter(i => ['got', 'mark'].includes(what[i]) || isNoted(i));
    return { ...when[mine[0]], name: `${when[mine[0]].year ? `${when[mine[0]].year}년 ` : ''}${when[mine[0]].month}월`, cols, notes, won: mine, n: some.length, open: notes.length ? some.filter(x => notes.every(i => !tidy(x[i]))).length : 0 };
  });
  if (!groups.length) {
    return undefined;
  }
  const back = groups.length > 1 && isBack(groups.map(x => x.month));
  back && groups.reverse();
  // 청구액과 입금액이 나란하거나, 수강료와 교재비처럼 받을 돈이 여럿이면 그 달의 칸에 적힌 것이 받을 돈이다
  // 다달이 금액이 저마다 다르면(거래처 매출, 관리비) 회비처럼 어림할 수 없다. 적힌 것이 그 달에 받을 돈이다
  const steps = body.map(x => groups.map(g => sum(g.won.map(i => dueOf(x[i])))).filter(Boolean).slice(-2)).filter(x => x.length > 1).map(([a, b]) => b - a);
  const varies = steps.length > 1 && steps.filter(Boolean).length > steps.length * 0.7 && new Set(steps).size > steps.length * 0.7;
  const exact = won === lefts || (won === owed && (varies || groups.some(x => x.won.length > 1 || x.cols.some(i => paid.includes(i)) || /청구|받을|낼|매출|외상|미수|잔액|납품|판매|거래|대금|공급/.test(flat(when[x.won[0]].rest)))));
  return { when, what, won, groups, exact, back, owed: won !== paid, size: body.length, names: columns.map(i => ((up || when[i]?.low) && when[i] ? tidy(`${when[i].year ? `${when[i].year}년 ` : ''}${when[i].month}월 ${when[i].rest}`) : tidy(down[i]) || tidy(up?.[i]))) };
}
// 볼 달(view: [달, 그 달이 이번 달에서 몇 달 앞인지])의 칸만 남긴다. 그 달이 아직 비었으면 앞에서 채워진 마지막 달, 지난해 장부이거나 그 달이 없으면 채워진 마지막 달의 금액이다
function atMonth(got, view) {
  if (!got.book) {
    return got;
  }
  const { when, what, won, groups, exact: always, owed, size, names } = got.book;
  const isFull = x => x.n * 2 > size;
  const last = groups.filter(isFull).pop() ?? groups[0];
  const [year, month] = view ? view[0].split('-').map(Number) : [];
  const at = groups.reduce((last, x, i) => (x.month === month && (!x.year || x.year === year) ? i : last), -1); // 같은 달이 둘이면 뒤의 것이 새해의 것이다
  // 볼 달보다 한참 뒤의 달까지 낸 돈이 적혀 있으면 지난해 장부다. 낸 날이 모두 비어 있으면 받을 돈을 미리 적어 둔 것이다
  const isOld = at >= 0 && !groups[at].year && groups.slice(at + 1).some(x => (x.month - month + 12) % 12 > view[1] + 5 && x.n * 2 > groups[at].n && x.open < x.n);
  const own = isOld ? undefined : groups[at];
  const now = !own ? last : isFull(own) ? own : groups.slice(0, at).filter(isFull).pop() ?? (own.n ? own : last);
  // 금액은 적혔는데 낸 날이 빈 줄이 여럿이면 낸 돈이 아니라 받을 돈을 적은 칸이다. 그렇지 않으면 이제까지 낸 돈을 보고 정한다(feesOf)
  const exact = always || (owed && (now === own || !view) && now.open > now.n * 0.2);
  const isMine = i => now.won.includes(i) || (own?.cols.includes(i) && !own.won.includes(i));
  const had = groups.slice(0, own ? at + 1 : groups.length).flatMap(x => x.won);
  const isPlus = (i, j) => ADDED.some(([shape, more]) => shape.test(flat(names[i])) && more.test(flat(when[j].rest)));
  const bases = names.flatMap((_, i) => (exact && !when[i] && got.marks[i] === 'due' && now.won.some(j => DUES.includes(what[j]) && !isPlus(i, j)) ? [i] : []));
  const mark = i => (!when[i] ? (exact && (['total', 'left'].includes(got.marks[i]) || TOTAL.test(flat(names[i])) || bases.includes(i)) ? '' : got.marks[i]) : exact ? (isMine(i) ? what[i] || (now.won.length === 1 && now.won[0] === i ? 'due' : '') : '') : had.includes(i) ? 'month' : !won.includes(i) && isMine(i) ? what[i] : '');
  return { ...got, back: got.book.back, marks: names.map((_, i) => mark(i) ?? ''), titles: names.map((x, i) => (!exact || !when[i] ? x : isMine(i) ? when[i].rest : '')), names, won, bases, early: exact && own && own !== now ? now.won.map(i => [i, own.won.find(j => flat(when[j].rest) === flat(when[i].rest))]).filter(x => x[1] !== undefined) : [], turns: groups.length, basis: exact ? now.name : '', fresh: !exact && owed && own?.notes.length ? own : undefined };
}

// 제목에도 쓰지만 칸에 적는 말이기도 한 것. 이름 칸(at)에 모르는 말이 적혀 있고 아는 말이 이것뿐인 줄('이하늘 | 회원 | 미납')은 사람의 줄이다
const SAID = /^(?:[가-힣]{0,2}회원|학생|원생|원아|수강생|직원|사원|고객|손님|미납|미수|완납|입금|납부|납입|수납|결제|확인)$/;
const isRow = (cells, at) => Boolean(tidy(cells[at])) && !labelOf(cells[at]) && cells.every(x => !labelOf(x) || SAID.test(flat(x)));
const nameAt = marks => ['name', 'unit', 'nick', 'payer'].map(x => marks.indexOf(x)).find(i => i >= 0) ?? -1; // 보호자 칸이 앞에 있어도 이름 칸을 본다

// ---- 제목 줄. 이름이나 호수가 있고, 뜻을 아는 칸이 가장 많은 줄이다
function headOf(rows) {
  let best;
  rows.slice(0, LOOK).forEach((cells, r) => {
    const marks = cells.map(labelOf);
    const has = (...list) => list.some(x => marks.includes(x));
    const score = has('name', 'unit', 'nick') || (has('payer') && has(...DUES)) ? (has('name') ? 4 : 2) + (has(...DUES) ? 3 : 0) + (has('payer') ? 1 : 0) + (has('month') ? 1 : 0) + new Set(marks.filter(Boolean)).size : 0;
    !hasMoney(cells) && !(best?.marks.filter(Boolean).length > 1 && isRow(cells, nameAt(best.marks))) && score > (best?.score ?? 0) && (best = { score, marks, head: r }); // 돈이 든 줄은 제목 줄이 아니다
  });
  if (!best) {
    return undefined;
  }
  // 두 줄로 된 제목. 이름 칸은 세로로 합쳐서 아랫줄이 비어 있고, 위에는 '12월', 아래에는 '수강료 교재비 할인 합계' 가 있다
  const [above, top, low] = [-1, 0, 1].map(n => rows[best.head + n] ?? []);
  const at = nameAt(best.marks);
  const people = head => rows.slice(head + 1, head + 1 + SOME).filter(x => tidy(x[at]) && !x.some(isTotal));
  const deep = rows[best.head + 2] ?? [];
  const isMonths = new Set(low.map(x => monthOn(x)?.month).filter(Boolean)).size > 1;
  if (isMonths && !tidy(low[at]) && !tidy(deep[at]) && deep.some(x => ['due', 'total', 'pay', 'got'].includes(labelOf(x))) && !hasMoney(low) && !hasMoney(deep)) { // 이름은 맨 윗줄에, 달은 가운데에, '수강료 교재비' 는 셋째 줄에 있다
    const over = Array.from({ length: Math.max(top.length, low.length, deep.length) }, (_, i) => tidy(low[i]) || tidy(top[i]));
    const title = i => tidy(deep[i]) || over[i];
    return { head: best.head + 2, titles: over.map((_, i) => title(i)), marks: over.map((x, i) => (tidy(deep[i]) || !monthOn(x) ? labelOf(title(i)) : '')), book: bookOf(over, deep, people(best.head + 2)) };
  }
  if (!tidy(low[at]) && low.some(x => labelOf(x)) && !hasMoney(low)) {
    const size = Math.max(top.length, low.length);
    const title = i => tidy(low[i]) || tidy(top[i]);
    return { head: best.head + 1, titles: Array.from({ length: size }, (_, i) => title(i)), marks: Array.from({ length: size }, (_, i) => (tidy(low[i]) || best.marks[i] !== 'month' ? labelOf(title(i)) : '')), book: bookOf(top, low, people(best.head + 1)) };
  }
  const lows = top.map(x => monthOn(x)?.month).filter(Boolean);
  const isKinds = above.filter(x => labelOf(x)).length > 1 && new Set(lows).size > 1 && lows.length >= new Set(lows).size * 2; // '청구액 | 입금액' 아래에 1월 ~ 12월이 두 번
  const over = isKinds || new Set(above.map(x => monthOn(x)?.month).filter(Boolean)).size > 1; // 이름은 아랫줄에 있고 윗줄에는 달만 적힌 것
  return { head: best.head, titles: top.map(tidy), marks: best.marks, book: bookOf(over ? above : undefined, top, people(best.head)) };
}
// 얼마나 이름 같은지. '김보기' 는 1, '서울' 이나 '하늘이네' 는 그보다 조금 덜하고 '초등부' 는 이름이 아니다
function likeName(x) {
  const word = plain(x).replace(/[a-z\d]$/, '');
  return /(?:주식회사|\(주\)|㈜)/.test(tidy(x)) || (word.length === 3 && isPerson(word) && isSurname(word)) ? 1 : isPerson(word) ? 0.7 : 0;
}
// 이름 칸의 제목을 모르거나 제목이 아예 없는 명단. 이름이 가장 많이 든 칸과, 그 뒤에서 돈이 가장 많이 든 칸
function guess(rows) {
  const some = rows.filter(cells => cells.some(x => tidy(x))).slice(0, SOME);
  const size = Math.max(0, ...some.map(x => x.length));
  const share = (c, test) => some.filter(x => test(x[c])).length / Math.max(1, some.length);
  const columns = Array.from({ length: size }, (_, c) => c);
  const named = (c) => {
    const list = some.map(x => tidy(x[c])).filter(x => likeName(x) && !onlyChaff(x) && !CLASS.test(flat(x)));
    return list.length > some.length / 2 ? sum(list.map(likeName)) / some.length : 0;
  };
  const [name] = columns.map(c => [named(c), c]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  if (!name) {
    return undefined;
  }
  const isWon = x => dueOf(x) >= 1000 && !isPhone(phoneOf(x)) && !dayOf(x) && (dueOf(x) % (dueOf(x) > 9999 ? 10 : 100) === 0 || /[,만천원]/.test(tidy(x))); // 4567 은 전화 뒷자리다
  const [money] = columns.filter(c => c !== name[1]).map(c => [share(c, isWon), c]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const phone = columns.find(c => share(c, x => isPhone(phoneOf(x))) > 0.5);
  const many = columns.find(c => c > name[1] && c !== phone && share(c, x => countOf(x) !== undefined && !/^\d+$/.test(tidy(x))) > 0.5); // 이름 뒤의 '2박스', '3명'. 숫자만 있으면 학년이나 나이일 수 있다
  const top = rows.findIndex(cells => cells.some(x => tidy(x)));
  const strange = money?.[0] > 0.5 && tidy(rows[top][money[1]]) && !dueOf(rows[top][money[1]]) && !FREE.test(flat(rows[top][money[1]])) && !hasMoney(rows[top]); // 첫 줄의 돈 칸에 '돈' 이라고 적었다
  const told = rows.slice(0, LOOK).findIndex(cells => cells.map(labelOf).filter(Boolean).length > 1 && !hasMoney(cells)); // '받으실 분' 처럼 이름 칸의 제목만 모르는 것
  const head = told < 0 && strange ? top : told;
  const known = head < 0 ? [] : rows[head].map(labelOf);
  const free = (what, c, i) => c === i && !known.includes(what);
  return { head, guessed: true, titles: head < 0 ? [] : rows[head].map(tidy), marks: columns.map(c => (c === name[1] ? 'name' : known[c] || (money?.[0] > 0.5 && free('due', c, money[1]) ? 'due' : free('phone', c, phone) ? 'phone' : free('count', c, many) ? 'count' : ''))) };
}

// 아래에 이어진 지출 내역 같은 다른 표의 제목 줄인지. isSaid: 그 칸의 말이 제목이 아니라 위의 분들에게도 적힌 말인지
function isNext(rows, r, marks, at, isSaid = () => false) {
  const [cells, under = []] = [rows[r], rows[r + 1]];
  const known = cells.flatMap((x, i) => (i !== at && labelOf(x) ? [i] : []));
  const isTally = known.length > 1 && known.every(i => wonOf(under[i]) !== undefined); // '월 | 완납 | 미납' 아래에 수가 적힌 모음 표
  const labels = cells.some(x => /\d/.test(tidy(x))) || (isRow(cells, at) && !isTally) ? [] : cells.map(labelOf);
  return labels.filter(Boolean).length > 1 && labels.some((x, i) => x && x !== marks[i]) && !['name', 'unit'].includes(labels[at]) && labels.some((x, i) => (x === 'day' || DUES.includes(x)) && !isSaid(i));
}
// 종이 한 장에 맞추려고 같은 표를 옆으로 나란히 놓은 것(번호 이름 회비 | 번호 이름 회비)은 아래로 이어 붙인다
function stack(rows) {
  const { head, titles = [], marks = [] } = headOf(rows) ?? {};
  const same = marks.flatMap((x, i) => (x === 'name' && titles[i] === titles[marks.indexOf('name')] ? [i] : []));
  const step = same[1] - same[0];
  const twin = i => titles[i] && titles[i] === titles[i + step];
  const both = marks.some((x, i) => DUES.includes(x) && i < same[0] + step && twin(i)) || (!marks.some(x => DUES.includes(x)) && titles.every((x, i) => !x || twin(i) || x === titles[i - step])); // 돈 칸이 되풀이되거나, 이름만 적은 표의 모든 제목이 되풀이된다
  if (same.length < 2 || same.some((x, i) => x !== same[0] + step * i) || !both) {
    return rows;
  }
  const from = titles.findIndex((_, i) => i <= same[0] && twin(i));
  const next = rows.findIndex((_, r) => r > head + 1 && isNext(rows, r, marks, same[0]));
  const under = rows.slice(head + 1, next < 0 ? undefined : next);
  return [...rows.slice(0, head + 1).map(x => x.slice(0, from + step)), ...same.flatMap((_, n) => under.map(x => [...rows[head].slice(0, from).fill(''), ...x.slice(from + step * n, from + step * (n + 1))]))];
}

// 나머지 칸이 비었으면 제목이나 안내다: '12월 명단', '작성자: 김보기', '초등부 계', '저녁 7시', '이하 여백'. '회장: 김보기' 는 사람이다
const NOTES = /명단$|^(?:작성|담당|기준|문의|인원|기간|일자|날짜|계좌)[^:：]{0,3}[:：]|\S{2,}\s+계$|^[^\p{L}]*(?:이하\s*여백|끝)[^\p{L}]*$|\d{1,2}시(?:\s*\d{1,2}분|\s*반)?$|^(?:휴원|휴회|퇴원|퇴회)(?:생|자|회원)?$/u;
// 나머지 칸이 비었으면 반이나 시간의 이름이다
const CLASSES = /^(?:[월화수목금토일]{2,7}|[월화수목금토일]요일|오전|오후|저녁|야간|새벽|주말|평일|초급|중급|고급|입문|기초|심화|취미|입시|새싹|남자|여자|남성|여성|[정준]회원|(?:유치|유아|초등|중등|고등|성인|일반|선수|주부)(?:부|단)?|(?:개인|그룹|단체)(?:레슨|지도|수업|강습)?|\d+(?:시|교시|구역|타임|호차|부|층|동|학년)|[가나다라마바사아자차카타파하a-z]동)(?:부|반|타임)?$/;
// 표 아래에 적는 셈의 말. 다른 칸이 차 있어도 사람이 아니다
const SUMS = /^(?:총|순|월|월별|전월|당월|금월|이번달|지난달|현재|통장)*(?:(?:회비|수강료|원비|기타)?(?:수입|지출)(?:내역|현황)?|잔액|잔고|이월금?|월계|누적|예산|매출액?|(?:입금|납부|미납|수납)(?:액|율|률|자|자수|인원|인원수)|미수금|미수액|차액|순이익|순수익|남은돈|남은금액|현금|카드|계좌이체|회비|수강료|원비|(?:재원|등록|수강)(?:인원|생수|원수))(?:합계|계)?$|^(?:비고|계좌|계좌번호|입금계좌|예금주|담당자?|작성일|작성자)$|^(?:유치|초등|중등|고등|성인|일반|학생)부계$/;
const LATIN = /^[A-Z][A-Za-z.'-]*(?:\s[A-Z][A-Za-z.'-]*)*$/; // 'Nguyen Van An' 처럼 긴 이름
// ---- 사람의 줄인지. '2명', '12월 합계', '공실', '-' 와, 나머지 칸이 빈 '초등부', '※ 입금계좌 …' 는 사람이 아니다
// place: 팀이나 거래처의 명단인지. starred: 나머지 칸이 찬 줄의 이름 앞에도 별표를 적는 명단인지
function isNote(cells, at, single, { place, starred } = {}) {
  const [text, said] = [tidy(cells[at]), flat(cells[at])];
  const isSum = (SUMS.test(said) || /(?:부|반|팀|조|동|층|학년)\s+계$/.test(text)) && !(said === '이월' && cells.some(x => isPhone(phoneOf(x))));
  if (!/[\p{L}\d]/u.test(said) || /(?:합계|총계|소계|누계|총액)$|^(?:총|계|합계|총원|인원|총인원|이상)?\d+명$|^(?:공실|빈방|빈집|미임대|미입주|공가(?=$|\d|중|상태|수리|예정|입주))/.test(said) || cells.slice(0, at + 1).some(isTotal) || isSum) {
    return true;
  }
  const title = said.replace(/[<>【】〔〕《》]/g, '').replace(/\d+명$/, ''); // '<새벽반>', '초등부 2명'
  const alone = !single && cells.every((x, i) => i === at || !tidy(x));
  const isLong = said.length > 12 && !place && !isCompany(text) && !LATIN.test(text);
  return alone && (NOTES.test(text) || CLASSES.test(title) || (starred && /^[*★]/.test(text) ? !isPerson(plain(said)) || !isSurname(plain(said)) : /^[※*★▶]/.test(text)) || (!place && /(?:반|팀)$|^[a-z\d]+조$/.test(title)) || onlyChaff(title) || isLong);
}
// 쉬거나 그만둔 분, 취소한 주문. 받을 돈이 없다. '퇴원 예정' 은 아직 다니는 분이다
const AWAY = /^(?:휴원|휴회|휴학|휴관|퇴원|퇴회|탈퇴|탈회|퇴소|퇴실|중단|정지|해지|취소|환불|반품|주문취소|취소완료|결제취소|환불완료|수강취소)(?!예정|신청)/;
const SPARED = /^(?:전액)?면제|^무료|^무상|^장학/; // 달 칸에 적은 것. 0 은 받지 못했다는 말일 수도 있다
const YET = /미[납수]|예정|약속|까지|독촉|문자|연락|안내|낸다|준다|일부|부분|[xX×?]$/; // 날짜와 함께 적혔어도 아직 받지 않은 것
const NOTED = /^(?:휴원|휴회|휴학|휴관|퇴원|퇴회|탈퇴|탈회|퇴소|퇴실|불참|취소|환불)(?:중|함|처리)?$/; // 비고에 이 말만 적은 분
const COMING = /^(?!.*(?:뒤풀이|뒷풀이|2차|식사|점심|저녁|버스|차량|숙박)).*(?:참석|참가|참여|신청)(?:여부|유무|확인|의사|.*\?)?$/; // '참석여부', '송년회에 참석하시나요?'. 뒤풀이에만 안 가는 분은 아니다
const NAY = /^(?:[x×✕✖❌n]|no|아니오|아니요|(?:미|불)(?:참석?|참가|신청))(?:함|예정|합니다|입니다|할게요|이요)?$/;
const AYE = /^(?:참석|참가|참여|신청|[oㅇ○◯y]|네|예|yes)(?:함|예정|합니다)?$/;
// 통장에 이름이 없어도 되는 분. 카드나 현금으로 내거나, 이미 받았다고 적어 둔 분이다. '미납', '입금대기', 'X' 는 아니다
const ELSE = /^(?:(?:신용|체크|삼성|현대|국민|신한|롯데|비씨|bc|하나|우리|농협)?카드|현금|현장|방문|지역화폐|제로페이|바우처|상품권|포인트|(?:네이버|카카오|삼성|애플|토스|쿠팡|스마일)페이|네이버페이포인트|간편결제|휴대폰결제|핸드폰결제|페이코|cms)(?:결제|납부|수납|완납|완료|단말기|자동결제|정기결제)*$/;
const DONE = /^(?:[o\u110B○◯●◎〇◉\u2B55v✓✔☑√\u2705y]|\u110B[\u110B\u110F]|납|yes|ok|완|완납|완료|납부|납입|입금|수납|영수|결제완료|입금완료|납부완료|납입완료|수납완료|입금확인|입금됨|납부함|냄|냈음|받음|받았음|발주확인|(?:상품|배송)준비중?|배송중|배송완료|발송완료|구매확정)$/;
// way: 내는 방법을 적는 칸이라 '입금' 은 통장으로 낸다는 말이다. note: 비고라서 'O' 만으로는 무슨 뜻인지 모른다
function toldIn(x, { way = false, note = false } = {}) {
  const text = flat(x).replace(/\uFE0F/g, '');
  return ELSE.test(text) || (DONE.test(text) && !(way && /^(?:입금|납부|납입|수납)$/.test(text)) && !(note && !/^(?:완납|영수|.{2}(?:완료|확인|됨|함))$/.test(text))) ? tidy(x) : '';
}
// 다음 달에도 그대로인 말. '카드' 는 그대로이고, '완납' 과 '현금 완납' 은 이번 달의 것이다
export const lasts = text => ELSE.test(flat(text)) && !/(?:완납|완료|수납)$/.test(flat(text));
export const keeps = text => !toldIn(text, { note: true }) || lasts(text); // 다음 달 명단에도 옮겨 적을 말
// 여러 전화 가운데 돈 이야기를 할 분의 것부터. 부모, 그냥 전화, 아이, 받는 분, 집이나 회사의 차례다
const PHONES = [[/학부모|보호자|부모|어머|아버|엄마|아빠|(?:^|[(\s])[모부](?:$|[)\s]|(?=전화|연락|휴대|핸드|hp))|주문자|구매자|입금자/i, 0], [/받는|받으|수취|수령|배송|비상/, 3], [/집|자택|회사|사무|직장/, 4], [/학생|원생|원아|자녀|아동|아이|본인|관원|수련생/, 2]];
const phoneRank = title => PHONES.find(([shape]) => shape.test(title))?.[1] ?? 1;
// '12월', '26년 12월분', '12월 회비 납부 여부' 처럼 그 달 돈을 받았는지 적는 칸의 제목. '12월 심사' 나 '12월 송년회' 는 아니다
const TICK = /월(?:분|달|치|월?회비|수강료|원비|교육비|수업료|학원비|관비|레슨비|교습비|강습비|월세|임대료|임차료|관리비|이용료|사용료|납부|납입|수납|입금|결제|완납|영수|수금|지불|여부|확인|완료|상태|현황|유무|날짜|일자?|금액|액|금|카드|현금|이체|출금|체크|납|[ox])*$/;
// 여기서 받은 파일의 제목 줄. 시트 이름을 바꾸거나 CSV 로 저장해도 제목은 그대로다
const STAMP = /^확인\((\d{1,2})월 \d{1,2}일까지\)$/;
export const OURS = /(?:^|\|)확인\(\d{1,2}월 \d{1,2}일까지\)\|(?:.*\|)?입금자 이름(?:\(|\||$)/;
const SELF = /^(?:본인|본인명의|동일|상동|위와같음|같음|없음|해당없음)$/;

// 가장 여러 번 적힌 금액
function usual(list) {
  const counts = new Map();
  list.forEach(n => counts.set(n, (counts.get(n) ?? 0) + 1));
  return Array.from(counts).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
}
// 달마다 낸 돈을 적은 장부에서 한 달에 내는 돈. 두 달 치나 한 해 치를 한꺼번에 내는 분도, 올해 회비가 오른 모임도 있다
function feesOf(body, months, wonAt) {
  const paidAt = (cells, i) => (wonAt(cells, i) >= 1000 ? wonAt(cells, i) : 0);
  const filled = months.filter(i => body.some(x => paidAt(x.cells, i)));
  // 모두의 회비가 오른 달. 두 달을 잇달아 낸 분들 가운데 절반 넘게가 같은 만큼 더 냈다
  const steps = filled.map((i, n) => {
    const list = n ? body.map(x => [filled[n - 1], i].map(c => paidAt(x.cells, c))).filter(x => x.every(Boolean)).map(([a, b]) => b - a) : [];
    const most = usual(list);
    return list.length > 2 && list.filter(x => x === most).length > list.length / 2 ? Math.max(0, most) : 0; // 모두 줄어든 것은 덜 낸 것일 수 있다
  });
  const from = Math.max(0, ...steps.map((x, n) => (x ? n : 0))); // 마지막으로 오른 달부터가 지금의 회비다
  const paid = i => body.map(x => paidAt(x.cells, i)).filter(Boolean);
  const common = usual(filled.slice(from).slice(-3).flatMap(paid));
  return (cells) => {
    const all = filled.map(i => paidAt(cells, i));
    const [before, since] = [all.slice(0, from), all.slice(from)].map(x => x.filter(Boolean));
    const hope = before.length ? usual(before.slice(-3)) + steps[from] : 0; // 오르기 전에 내던 돈에 오른 만큼
    if (hope > 0 && since.every(n => n % hope === 0)) {
      return hope;
    }
    if (!since.length) {
      return common;
    }
    const mine = before.length ? all.slice(from) : all.slice(all.findIndex(Boolean));
    const lump = common > 0 && mine.every(n => n % common === 0) && sum(mine) / mine.length <= common * 1.2;
    return lump ? common : usual(since.slice(-3));
  };
}

// ---- 받을 돈의 칸. '공급가액, 세액, 합계금액' 처럼 돈이 여럿이면 합계나 청구한 돈을 쓴다
const PRICE = /^(?:단가|가격|정가|정상가|판매가격?|상품가격)$/;
const PART = /^(?:카드|현금|이체|계좌이체|계좌|송금)$|^\d{1,2}(?:월|분기|회차?|차|주차?)|^[상하]반기/; // 이제까지 낸 돈을 나누어 적는 칸
const LONE = /^$|(?:비|비용|료|금|액|금액|대금|가격|값|돈)$/; // 돈의 이름으로 끝나는 제목
const NOT = /^(?:입금|들어온|납부|납입|수납|결제|받은|낸|할인|환불|환급|보증|적립|예치|공급|배송|택배|지급|수금|출금|선납|전월|지난달)/;
// '월세(만원)' 칸의 50 은 50만 원이다
const unitsOf = title => (/[([]\s*(?:단위\s*[:：]?\s*)?만\s*원?\s*[)\]]/.test(tidy(title)) ? 10000 : /[([]\s*(?:단위\s*[:：]?\s*)?천\s*원?\s*[)\]]/.test(tidy(title)) ? 1000 : 1);
const weigh = (text, owed) => (PRICE.test(text) ? -1 : text.startsWith('상품') ? -0.5 : 0) + (TOTAL.test(text) ? (owed ? 9 : 2) : PLAIN.test(text) ? 1 : 0) + (/결제|받을|청구|낼|할금액|최종/.test(text) ? 3 : 0); // 밀린 돈의 칸(owed)이 따로 있으면 그것까지 더한 합계가 받을 돈이다
// 받을 돈에서 뺄 할인. 뺀 다음의 금액이 이미 적힌 칸(정가 - 할인 = 수강료)이면 다시 빼지 않는다
const LESS = /^(?:형제|가족|추천|재등록|장기|기타)?(?:할인|감면)(?:액|금|금액|률|율)?$/;
function lessOf(titles, dues, body, wonAt) {
  const at = titles.findIndex(x => LESS.test(x));
  const [due] = dues;
  if (at < 0 || dues.length !== 1 || !(PLAIN.test(titles[due]) || /^정상?가$/.test(titles[due])) || /후|실|최종|납부할|청구/.test(titles[due])) {
    return undefined;
  }
  const lessIn = (cells) => { // 15000, -15000, '10%', 0.1
    const [said, n] = [tidy(cells[at]), wonAt(cells, at)];
    const [, share] = said.match(/^-?\s*(\d{1,2}(?:\.\d+)?)\s*%$/) ?? [];
    const rate = share ? Number(share) / 100 : typeof cells[at] === 'number' && Math.abs(cells[at]) < 1 ? Math.abs(cells[at]) : 0;
    return rate ? Math.round(wonAt(cells, due) * rate) : Math.abs(n);
  };
  const some = body.slice(0, SOME).map(x => x.cells).filter(cells => lessIn(cells) > 0);
  const net = titles.some((_, i) => i !== due && i !== at && some.every(cells => wonAt(cells, i) - lessIn(cells) === wonAt(cells, due)));
  return some.length && !net && some.every(cells => lessIn(cells) <= wonAt(cells, due)) ? lessIn : undefined;
}
function dueColumns(titles, marks, body, wonAt) {
  const some = body.slice(0, SOME).map(x => x.cells);
  const filled = (i, least = 1) => some.filter(cells => wonAt(cells, i) >= least).length;
  const all = what => marks.flatMap((x, i) => (x === what ? [i] : []));
  const owed = titles.some(x => /^(?:전월|전기|이전|지난달)(?:미수|미납|이월)/.test(x));
  const best = list => list.map(i => [i, filled(i), weigh(titles[i], owed) + (TOTAL.test(titles[i]) ? i / 1000 : 0)]).filter(x => x[1]).sort((a, b) => b[2] - a[2] || b[1] - a[1] || a[0] - b[0])[0]?.[0];
  // 달이나 회차, 카드와 현금마다 칸이 있거나 회비보다 작은 분이 더 많으면 합계는 이미 낸 돈을 더한 것이다. 사람이나 물건의 수를 더한 것이기도 하다
  const turns = Math.max(all('month').length, titles.filter(x => PART.test(x)).length);
  const fees = all('due').filter(i => !TOTAL.test(titles[i]) && !PRICE.test(titles[i]));
  const most = Math.max(...[...all('due'), ...all('total'), ...all('pay')].map(i => filled(i, 1000)));
  const works = (i) => {
    const gaps = some.map(cells => wonAt(cells, i) - Math.max(0, ...fees.map(j => wonAt(cells, j))));
    return filled(i, 1000) * 2 >= most && turns < 2 && (!fees.length || titles.some(x => /할인|감면|쿠폰|포인트|적립금|차감/.test(x)) || gaps.filter(x => x > 0).length >= gaps.filter(x => x < 0).length);
  };
  const due = best([...all('due'), ...all('total'), ...titles.some(isGoods) ? all('pay') : []].filter(i => !TOTAL.test(titles[i]) || works(i)));
  const base = ADDED.map(([shape, more]) => [due !== undefined && shape.test(titles[due]) ? due : titles.findIndex(x => shape.test(x)), more]).filter(([i]) => i >= 0 && filled(i));
  const [first, more] = base.find(([i]) => i === due) ?? (due === undefined ? base.find(([i]) => titles[i] === '공급가액') : undefined) ?? [];
  if (first !== undefined) {
    const isMoney = (i) => { // '차량' 칸의 1, 2 는 호차이고 1234 는 차 번호다
      const list = some.map(cells => wonAt(cells, i)).filter(Boolean);
      return list.length > 0 && (!filled(first, 1000) || list.filter(n => Math.abs(n) >= 1000 && n % 10 === 0).length > list.length * 0.8);
    };
    return [first, ...titles.flatMap((x, i) => (more.test(x) && isMoney(i) ? [i] : []))];
  }
  if (due !== undefined) {
    return [due];
  }
  if (all('month').length) {
    return [];
  }
  // 제목을 모르는 칸 가운데 돈이 든 것이 하나뿐이면 그것이다. '기부금', '찬조'
  const isWon = (i) => {
    const list = some.map(cells => wonAt(cells, i)).filter(Boolean);
    return LONE.test(titles[i]) && !NOT.test(titles[i]) && list.length > some.length / 2 && list.filter(n => n >= 1000 && n % 100 === 0).length > list.length * 0.8;
  };
  const lone = marks.flatMap((x, i) => (x === '' && isWon(i) ? [i] : []));
  const left = best(all('left')); // 거래처 원장의 잔액
  // 주문 목록에 모두 적힌 '입금액' 은 보낼 돈이고, 돈 칸이 '납입금' 이나 '결제금액' 하나뿐인 명단에서는 그것이 낼 돈이다. 결제한 날까지 적혔으면 이미 낸 돈이다
  const isPaid = titles.some((x, i) => /^결제(?:완료)?(?:일|일자|날짜|일시)$/.test(x) && some.filter(cells => tidy(cells[i])).length > some.length / 2);
  const only = isPaid ? /^(?:납부|납입)금액?$/ : /^(?:(?:납부|납입)금액?|결제(?:금액?|액))$/;
  const told = titles.findIndex((x, i) => (all('total').length || titles.some(isGoods) ? /^(?:입금|납부|납입)(?:금|액|금액)$/ : only).test(x) && filled(i, 1000) > some.length * 0.9);
  return left !== undefined ? [left] : lone.length === 1 ? lone : told < 0 ? [] : [told];
}
// 다달이 내는 돈으로 보이는지. 두 달을 볼 때 받을 돈이 두 배가 된다
const REGULAR = /월세|수강|원비|회비|관비|교육비|수업료|학원비|레슨|강습|교습|임대|임차|차임|관리비/;
const ONCE = /^(?:연(?:회비|간|납)|년|(?:20)?\d\d년|\d{1,2}월)|참가비|후원금|기부금|찬조|약정|입회비|가입비|송년|신년|특별|특강|행사|여행|대회|캠프|체험|미수|미납|밀린|연체|체납|잔액|외상/; // '연회비', '2026년 회비', '12월 청구액'
// 다달이 내는 돈이면 true, 한 번 내는 돈이면 false. '금액' 이나 '받을 금액' 은 어느 쪽인지 적히지 않아 undefined 다
function isMonthly(title, { titles, months, unit, dated }) {
  if (months === 1 && !titles.some(isGoods)) {
    return undefined; // '12월 회비' 칸 하나는 어느 달 것인지 적은 것이다. 다달이 내는지는 들어온 돈을 보고 안다
  }
  if (months || titles.some(isGoods) || (ONCE.test(title) && !title.startsWith('월'))) {
    return months > 1;
  }
  return unit || /^(?:월|한달|매달|매월)/.test(title) || (TOTAL.test(title) ? titles : [title]).some(x => REGULAR.test(x) && !ONCE.test(x)) || (dated ? false : undefined);
}

// ---- 한 곳이 여러 줄로 적힌 것. 전화나 호수가 다르면 다른 분이다
function join(people, { firm, dated, sorts, counted, sum: how }) {
  const names = new Map();
  people.forEach(x => names.set(plain(x.name), [...names.get(plain(x.name)) ?? [], x]));
  const mark = x => x.phone || x.unit || (sorts || firm ? '' : x.group); // 과세와 면세, 상품의 갈래로 사람을 가르지는 않는다
  const parts = Array.from(names.values()).flatMap(list => how !== true && list.every(mark) ? Array.from(new Set(list.map(mark)), key => list.filter(x => mark(x) === key)) : [list]);
  const adds = how ?? (firm || dated || counted || Array.from(names.values()).some(list => list.length > 1 && !isPerson(plain(list[0].name))));
  const all = (list, key) => Array.from(new Set(list.flatMap(x => x[key])));
  return parts.flatMap((list) => {
    if (list.length < 2 || !(adds || (how === undefined && list.every(x => x.phone)))) {
      return list;
    }
    const open = list.some(x => !x.told) ? list.filter(x => !x.told) : list; // 수학은 카드로, 영어는 통장으로 내는 분은 통장으로 올 것만 더한다
    return [{ ...list[0], due: sum(open.map(x => x.due)), count: open.some(x => x.count !== undefined) ? sum(open.map(x => x.count ?? 1)) : undefined, free: open.every(x => x.free), told: open[0].told, names: all(list, 'names'), phones: all(list, 'phones'), lines: list.length }];
  }).sort((a, b) => a.at - b.at);
}

// 달이 줄로 내려가는 장부에서 볼 달의 줄만 남긴다. 줄 번호가 그대로이도록 다른 달의 줄은 비운다. 한 분이 한 번씩만 나오면('등록월') 손대지 않는다
function onlyMonth(rows, { head, marks, titles }, view) {
  const at = marks.findIndex(x => ['name', 'unit', 'nick'].includes(x));
  if (head < 0 || at < 0) {
    return rows;
  }
  const isHead = cells => flat(cells[at]) === flat(rows[head][at]);
  const monthIn = x => monthLabel(x) ?? (/^(?:1[0-2]|0?[1-9])$/.test(tidy(x)) ? { month: Number(x) } : undefined);
  const spot = titles.findIndex((x, i) => i !== at && /^(?:해당|납부|납입|청구|수강|교습|회비|귀속|이용)?(?:월|년월|연월|월분)$/.test(flat(x)) && rows.slice(head + 1).every(cells => !tidy(cells[i]) || monthIn(cells[i]) || isHead(cells) || cells.some(isTotal)));
  let [when, own] = [undefined, []];
  const list = rows.map((cells, r) => { // [그 줄의 달, 합친 칸을 채운 줄]
    const said = cells.filter(x => tidy(x));
    if (spot < 0 && said.length === 1 && monthOn(said[0]) && rows.slice(r + 1).find(x => x.some(y => tidy(y)))?.some(x => labelOf(x) === marks[at])) {
      when = monthOn(said[0]);
    }
    if (spot < 0 || r <= head || !said.length) {
      return [when, cells];
    }
    when = monthIn(cells[spot]) ?? when;
    own = tidy(cells[at]) ? cells : own;
    return [when, tidy(cells[at]) || !tidy(cells[spot]) ? cells : cells.map((x, i) => (tidy(x) || !['name', 'unit', 'wing', 'nick', 'phone', 'group', 'payer'].includes(marks[i]) ? x : own[i] ?? x))];
  });
  const names = list.slice(head + 1).map(x => plain(x[1][at])).filter(Boolean);
  const keys = Array.from(new Set(list.map(x => x[0]).filter(Boolean).map(x => `${x.year || ''}-${x.month}`)));
  if (keys.length < 2 || names.length < new Set(names).size * 1.5) {
    return rows;
  }
  const [year, month] = view ? view[0].split('-').map(Number) : [];
  const key = keys.filter(x => [`${year}-${month}`, `-${month}`].includes(x)).pop() ?? keys[keys.length - 1]; // 그 달이 아직 없으면 마지막 달
  return list.map(([x, cells], r) => ((spot >= 0 && r <= head) || !x || `${x.year || ''}-${x.month}` === key ? cells : []));
}

// 표 위에 '(단위: 천원)' 이라고 적혀 있으면 돈 칸의 수에 미리 곱해 둔다. 그렇게 적고도 모두 120,000 처럼 원으로 쓴 표는 그대로 둔다
const scaleOf = x => (/단위\s*[:：]?\s*만\s*원?|^[([]\s*만\s*원\s*[)\]]$/.test(tidy(x)) ? 10000 : /단위\s*[:：]?\s*천\s*원?|^[([]\s*천\s*원\s*[)\]]$/.test(tidy(x)) ? 1000 : 1);
function scaled(rows, picked) {
  const { head = -1, titles = [], marks = [] } = headOf(rows) ?? {};
  const unit = head > 0 ? Math.max(...rows.slice(0, head).flat().map(scaleOf), 1) : 1;
  const cols = titles.flatMap((x, i) => (unitsOf(x) === 1 && (i === picked || [...DUES, 'got', 'month'].includes(marks[i]) || monthOn(x) || (!marks[i] && /(?:비|료|금|액|세|돈)$/.test(flat(x)))) ? [i] : []));
  const list = unit > 1 ? rows.slice(head + 1).flatMap(cells => cols.map(i => wonOf(cells[i]))).filter(Boolean) : [];
  if (!list.length || list.every(n => Math.abs(n) >= 10000 && n % 1000 === 0)) {
    return rows;
  }
  return rows.map((cells, r) => (r <= head ? cells : cells.map((x, i) => (cols.includes(i) && wonOf(x) !== undefined ? wonOf(x) * unit : x))));
}

export const PICK = { name: '이름', due: '받을 금액', payer: '입금자 이름' };

// 명단이면 { head, columns: [{ i, name, what }], sure: 제목으로 알았는지, title: 받을 돈으로 읽은 칸의 제목(달은 뺌), basis: 달마다 묶인 칸에서 어느 달의 금액을 읽었는지, fee: 달마다 낸 돈을 보고 정했는지, each: 다달이 내는 돈인지(모르면 undefined), dated: 줄마다 날짜가 있는지, plus: 더해서 받을 돈으로 본 칸들의 제목, less: 받을 돈에서 뺀 칸의 제목, tens: 만 원 단위로 보았는지,
//   people: [{ at, name, due, count: 수량이나 인원, names, unit, phone, phones, group, day, since: 언제부터 내는지, note, free, told: 카드나 완납이라고 적힌 말, ticks: 달 → 그 달의 칸에 적힌 'O', lines: 몇 줄을 더했는지 }], away: 쉬거나 그만둔 분들, cut: 너무 길어서 읽지 않은 줄 } 아니면 undefined
// picks: { 뜻: 칸 번호 }. sum: 같은 이름을 한 곳으로 더할지(정하지 않으면 회사이거나 날짜가 적힌 목록일 때만)
// view: [볼 달, 그 달이 이번 달에서 몇 달 앞인지]. 달마다 칸이 있는 장부에서 어느 달의 칸을 읽을지
export function listOf({ rows: raw }, { picks = {}, sum: how, view } = {}) {
  const given = scaled(raw, picks.due);
  const whole = Object.keys(picks).length ? given : stack(given);
  const first = headOf(whole);
  const rows = first ? onlyMonth(whole, first, view) : whole;
  const found = (rows === whole ? first : headOf(rows)) ?? guess(rows) ?? (picks.name >= 0 ? { head: -1, marks: [], titles: [] } : undefined);
  if (!found) {
    return undefined;
  }
  const got = atMonth(found, view);
  const nameOf = i => tidy((got.names ?? got.titles)[i]);
  const { head } = got;
  const chosen = Object.values(picks);
  const size = Math.max(got.marks.length, ...rows.slice(0, SOME).map(x => x.length));
  const marks = Array.from({ length: size }, (_, i) => (chosen.includes(i) || got.marks[i] in picks ? '' : got.marks[i] ?? '')); // 사람이 고른 칸이 있으면 저절로 알아본 칸은 쓰지 않는다
  Object.entries(picks).forEach(([what, i]) => i >= 0 && i < size && (marks[i] = what)); // 다른 달의 시트에는 그 칸이 없을 수도 있다
  const titles = Array.from({ length: size }, (_, i) => flat(asked(got.titles[i])));
  const all = what => marks.flatMap((x, i) => (x === what ? [i] : []));
  // '1분기 | 2분기' 처럼 달이 아닌 말 아래에 '회비 | 납부일' 이 되풀이되면 금액이 채워진 마지막 묶음만 본다
  const twins = titles.map((x, i) => titles.flatMap((y, j) => (x && y === x && marks[j] === marks[i] ? [j] : [])));
  const again = 'due' in picks ? [] : twins[titles.findIndex((_, i) => DUES.includes(marks[i]) && twins[i].length > 1)] ?? [];
  const counts = again.map(i => rows.slice(head + 1, head + 1 + SOME).filter(x => dueOf(x[i]) > 0).length);
  const turn = counts.map(n => n * 2 > Math.max(...counts)).lastIndexOf(true);
  turn >= 0 && twins.forEach((list, i) => {
    if (list.length === again.length && list.indexOf(i) !== turn && !['name', 'nick', 'unit', 'payer', 'phone', 'group'].includes(marks[i])) {
      [marks[i], titles[i]] = ['', ''];
    }
  });
  // 해마다 칸이 있는 장부('2024년, 2025년, 2026년')도 달마다 있는 것처럼 읽는다
  const years = titles.flatMap((x, i) => (/^20\d\d년?도?(?:회비|연회비|분)?$/.test(x) ? [i] : []));
  const yearly = years.length > 1 && !marks.some(x => x === 'month' || DUES.includes(x));
  yearly && years.forEach(i => (marks[i] = 'month'));
  // 빈 칸을 하나 두고 옆에 적은 지출이나 셈('날짜, 내역, 금액')은 이 명단의 것이 아니다
  const gaps = marks.flatMap((_, i) => (head >= 0 && !titles[i] && rows.slice(head + 1, head + 1 + SOME).every(x => !tidy(x[i])) ? [i] : []));
  const block = i => gaps.filter(x => x < i).length;
  const here = block(marks.findIndex(x => ['name', 'nick', 'unit'].includes(x)));
  const aside = i => block(i) !== here && !chosen.includes(i) && titles.some((x, j) => block(j) === block(i) && (got.marks[j] === 'day' || /내역|내용|항목|구분|적요|지출|사용처|과목/.test(x)));
  const strays = marks.some((x, i) => [...DUES, 'month'].includes(x) && block(i) === here) ? marks.flatMap((x, i) => ([...DUES, 'month', 'day', 'got', 'mark'].includes(x) && aside(i) ? [i] : [])) : [];
  strays.forEach(i => (marks[i] = 'none'));
  // 홈택스의 세금계산서 목록에는 상호가 둘이다. '공급받는자' 의 오른쪽에 있는 것이 돈을 낼 곳이다
  const buyer = 'name' in picks ? -1 : titles.findIndex(x => x.startsWith('공급받는자'));
  const named = all('name').filter(i => i >= buyer);
  const spots = [[...named, ...named.length ? all('nick') : []], all('name'), all('nick'), all('unit'), all('payer')].find(x => x.length) ?? [];
  if (!spots.length) {
    return undefined;
  }
  // 회사 이름이 되풀이되고 그 옆의 이름은 저마다 다르면 옆의 이름이 돈을 낼 분이다
  const kinds = i => new Set(rows.slice(head + 1, head + 1 + SOME).map(x => plain(x[i])).filter(Boolean)).size;
  const at = spots.find((i, n) => n && /성명|이름|성함/.test(titles[i]) && kinds(i) > kinds(spots[0]) * 1.2) ?? spots[0];
  const [wing, unit, group, day, state, note, since, count] = ['wing', 'unit', 'group', 'day', 'state', 'note', 'since', 'count'].map(what => all(what)[0]);
  const text = (cells, i) => (i === undefined ? '' : tidy(cells[i]));

  const firm = /거래처|업체|회사|상호|매출처|가맹점|공급받는자/.test(titles[at]);
  // ---- 사람의 줄들. 이름 칸을 세로로 합쳐 두면 아래 줄의 이름은 비어 있다. 그 줄은 윗분의 것이다
  const body = [];
  const item = titles.findIndex(isItem);
  const others = [...all('unit'), ...all('phone'), ...all('payer'), ...titles.flatMap((x, i) => (/^(?:순번|번호|연번|no)$/.test(x) ? [i] : []))].filter(i => i !== at);
  const isHis = (cells, top) => {
    const said = tidy(cells[item]);
    const dated = day !== undefined && tidy(cells[day]) && (/^(?:내역|내용|항목|구분)$/.test(titles[item]) || tidy(cells[day]) !== tidy(top[day])); // '날짜, 이름, 내역, 금액' 장부에서 이름이 빈 줄은 지출이다
    return item >= 0 && !dated && /\p{L}/u.test(said) && !monthLabel(said) && !/^\d+\s*[건개명종]$/.test(said) && !/(?:합계|총계|소계|누계|총액|요약|\s계)$/.test(said) && others.every(i => !tidy(cells[i]) || tidy(cells[i]) === tidy(top[i]));
  };
  const single = rows.slice(head + 1, head + 1 + SOME).filter(x => tidy(x[at])).every(x => x.every((y, i) => i === at || !tidy(y))); // 이름만 적은 명단
  const manner = { place: /팀|거래처|업체|단체|회사|상호|매장|점포|업소|대리점|가맹점/.test(titles[at]), starred: rows.slice(head + 1).some(x => /^[*★]/.test(tidy(x[at])) && x.some((y, i) => i !== at && tidy(y))) };
  const serial = titles.findIndex(x => /^(?:순번|번호|연번|no)$/.test(x));
  const listed = rows.slice(head + 1, head + 1 + SOME).filter(x => tidy(x[at]));
  const isListed = serial >= 0 && listed.filter(x => tidy(x[serial])).length > listed.length * 0.6; // 분마다 번호가 붙은 표
  let above;
  for (let r = head + 1; r < rows.length; r++) {
    const cells = rows[r];
    const isSaid = i => !labelOf(cells[at]) && (((above || likeName(cells[at]) === 1) && /^미[납수]$/.test(flat(cells[i]))) || rows.slice(head + 1, r).some(x => tidy(x[i]) === tidy(cells[i]) && tidy(x[at]) && !labelOf(x[at]))); // '이하늘, 완납, 미납' 이나 '이하늘, 회비, 입금' 은 사람의 줄이다
    const isLow = !tidy(cells[at]) && r > head + 1 && ['name', 'unit', 'nick'].includes(labelOf(rows[r - 1][at])); // 반마다 되풀이한 두 줄 제목의 아랫줄
    if (head >= 0 && r > head + 1 && !isLow && isNext(rows, r, marks, at, isSaid)) {
      break;
    }
    if (head >= 0 && r > head + 1 && /^(?:내용|내역|항목|적요|사용처|비목|강사|강사명)$/.test(flat(cells[at])) && !hasMoney(cells) && cells.some((x, i) => i !== at && (DUES.includes(labelOf(x)) || flat(x) === '강사료'))) {
      break; // '항목 | 금액', '강사 | 강사료'
    }
    const lone = !tidy(cells[at]) && firm && !single && hasMoney(cells) ? tidy(cells[all('payer').filter(i => i >= buyer && i !== at)[0]]) : ''; // 개인에게 끊은 계산서에는 상호가 비어 있다
    if (isPerson(plain(lone))) {
      above = undefined;
      body.push({ at: r, cells: cells.map((x, i) => (i === at ? lone : x)), more: [] });
    }
    else if (tidy(cells[at])) {
      const skip = isNote(cells, at, single, manner) || (labelOf(cells[at]) && cells.every((x, i) => !tidy(x) || labelOf(x) || tidy(x) === got.titles[i])); // 반마다 되풀이한 제목
      const isTitle = isListed && likeName(cells[at]) < 1 && cells.every((x, i) => i === at || !tidy(x)); // 번호도 금액도 없는 '꿈나무' 는 반의 이름이다
      above = skip || isTitle ? undefined : { at: r, cells, more: [] };
      above && body.push(above);
    }
    else if (cells.some(isTotal) || !cells.some(x => tidy(x))) {
      above = undefined;
    }
    else if (above && isHis(cells, above.cells)) {
      above.more.push(cells);
    }
    else if (hasMoney(cells) || others.some(i => tidy(cells[i]))) {
      above = undefined; // 이름을 빠뜨린 다른 분이나 지출의 줄
    }
  }
  got.early?.length && body.forEach((x) => { // 앞 달을 보더라도 이번 달 칸에 적힌 분은 그것이 받을 돈이다
    got.early.some(([, j]) => tidy(x.cells[j])) && (x.cells = x.cells.map((y, i) => x.cells[got.early.find(([k]) => k === i)?.[1] ?? i]));
  });
  // 반이나 동을 세로로 합쳐 두면 첫 줄에만 적혀 있다
  const spread = (i) => {
    const list = body.map(x => text(x.cells, i));
    const some = list.filter(Boolean);
    let last = '';
    const own = titles[i] === '직책' || (/^(?:구분|분류)$/.test(titles[i]) && some.length < 2) || OURS.test(got.titles.map(tidy).join('|')); // '총무' 나 한 분에게만 적은 '신규' 는 그분의 것이고, 여기서 받은 파일은 줄마다 적혀 있다
    return !list[0] || own || new Set(some).size < some.length || some.length > list.length * 0.7 ? list : list.map(x => (last = x || last));
  };
  const [wings, groups] = [wing, group].map(spread);
  let units = got.titles.map(unitsOf);
  const wonAt = (cells, i) => {
    if (titles[i] === '보증금월세') { // '1000/50'
      const rent = dueOf(tidy(cells[i]).split('/')[1]);
      return rent < 10000 ? rent * 10000 : rent;
    }
    return dueOf(cells[i]) * (wonOf(cells[i]) === undefined ? 1 : units[i] ?? 1);
  };
  const dues = 'due' in picks ? (picks.due >= 0 ? [picks.due] : []) : dueColumns(titles, marks, body, wonAt);
  // 제목에 적지 않고 45, 50 처럼 만 원 단위로 적은 것. 천 원이 안 되는 돈을 받는 곳은 없다
  const smalls = body.slice(0, SOME).flatMap(x => dues.map(i => wonAt(x.cells, i))).filter(Boolean);
  const tens = smalls.length > 1 && smalls.every(n => n > 0 && n < 1000) && dues.every(i => (units[i] ?? 1) === 1);
  units = tens ? units.map((x, i) => (dues.includes(i) ? 10000 : x)) : units;
  const many = dues.length === 1 && PRICE.test(titles[dues[0]]) ? count ?? -1 : -1; // 단가와 수량만 있으면 곱한다
  const months = got.back ? all('month').reverse() : all('month');
  const fee = dues.length || !months.length ? undefined : feesOf(body, months, wonAt);
  const less = 'due' in picks ? undefined : lessOf(titles, dues, body, wonAt);
  const wonIn = cells => (sum(dues.map(i => wonAt(cells, i))) - (less?.(cells) ?? 0)) * (many < 0 ? 1 : countOf(cells[many], true) ?? 1);
  const ahead = cells => (got.fresh?.notes.every(i => !tidy(cells[i])) ? sum(got.fresh.won.map(i => wonAt(cells, i))) : 0); // 낸 날이 빈 이번 달 금액
  // 전화가 여러 칸이면 줄마다 돈 이야기를 할 분의 휴대폰부터
  const calls = all('phone').map(i => ({ i, rank: phoneRank(tidy(got.titles[i])) })).sort((a, b) => a.rank - b.rank || a.i - b.i);
  const phonesIn = cells => Array.from(new Set(calls.map(({ i, rank }) => ({ one: phoneOf(cells[i]), rank })).filter(x => x.one).sort((a, b) => a.rank - b.rank || Number(isMobileish(b.one)) - Number(isMobileish(a.one))).map(x => x.one)));
  // 여기서 받은 파일의 '확인(11월 5일까지)' 에 손으로 적은 것은 그달의 것이다. 해는 '들어온 날' 에서 안다
  const last = OURS.test(got.titles.map(tidy).join('|')) ? body.flatMap(x => tidy(x.cells[got.titles.findIndex(y => tidy(y) === '들어온 날')]).match(/20\d\d-\d\d/g) ?? []).sort().pop() : undefined;
  const stamp = (i) => {
    const month = Number(STAMP.exec(tidy(got.titles[i]))?.[1] ?? 0);
    return month && last ? `${Number(last.slice(0, 4)) + (month < Number(last.slice(5)) ? 1 : 0)}-${String(month).padStart(2, '0')}` : month;
  };
  const dates = titles.map((_, i) => /^(20\d\d)[.\-/](1[0-2]|0?[1-9])(?:[.\-/](\d{1,2})?)?\.?$/.exec(tidy(nameOf(i)).replace(/\s/g, ''))); // '2026-12', 엑셀 날짜 2026-12-01
  const days = dates.filter(x => x?.[3]);
  const dated = days.every(x => Number(x[3]) === 1) && days.length !== 1 ? dates.flatMap((x, i) => (x ? [i] : [])) : []; // 수업한 날마다 칸이 있는 출석부는 달마다 있는 것이 아니다
  // '12월' 칸에 적은 'O' 나 '완납'
  const every = titles.flatMap((_, i) => {
    if (stamp(i)) {
      return [[stamp(i), i]];
    }
    if (dated.includes(i) && i !== at && ['month', 'mark', 'got', ''].includes(marks[i])) {
      return [[`${dates[i][1]}-${dates[i][2].padStart(2, '0')}`, i]];
    }
    const x = flat(asked(nameOf(i)));
    const months = i !== at && /^\d/.test(x) && TICK.test(x) ? monthsIn(nameOf(i)) : []; // '1~2월' 은 두 달이다
    const year = months.length === 1 && /^(?:20)?([23]\d)년?(?=\d{1,2}월)/.exec(x)?.[1]; // 해가 적혀 있으면 '2026-12' 로 둔다
    return ['month', 'mark', 'got', 'day', ''].includes(marks[i]) ? months.map(month => [year ? `20${year}-${String(month).padStart(2, '0')}` : month, i]) : [];
  });
  const ticks = every.filter(([month, i], n) => !every.slice(n + 1).some(([m, j]) => m === month && flat(nameOf(j)) === flat(nameOf(i)))); // '1월 … 12월 | 1월' 이면 뒤의 1월만 본다
  isBack(ticks.map(([key]) => Number(String(key).slice(-2)))) && ticks.length > 1 && ticks.reverse();
  const ours = titles.findIndex((_, i) => stamp(i)); // 여기서 받은 파일이면 비고의 '완납' 도 그달의 것이다
  const marked = [...all('mark'), ...state === undefined ? [] : [state]].filter(i => !ticks.some(x => x[1] === i));
  const told = cells => marked.map(i => toldIn(cells[i], { way: /방법|수단|방식|구분|종류|유형|형태/.test(titles[i]) && !titles[i].startsWith('영수') })).find(Boolean) ?? (ours < 0 || lasts(text(cells, note)) ? toldIn(text(cells, note), { note: true }) : '');
  const unitIn = (cells, n) => {
    const [a, b] = [wings[n].replace(/동$/, ''), text(cells, unit)];
    const [, down, room] = b.match(/^(b|지하)?\s*0*(\d{1,4})$/i) ?? []; // '00000' 서식의 1101 은 01101 로 온다
    const [, x, y] = b.match(/^([a-z\d]{1,4})\s*-\s*(\d{1,4})$/i) ?? [];
    return a && b ? unitOf(`${a}동 ${b.replace(/호$/, '')}호`) : x ? `${/^\d+$/.test(x) ? Number(x) : x.toLowerCase()}-${Number(y)}` : room ? unitOf(`${down ? '지하 ' : ''}${room}호`) : unitOf(b);
  };
  // 줄마다 똑같은 이름은 통장 주인이나 파는 쪽의 것이다
  const payers = [...all('payer').filter(i => i >= buyer), ...spots.filter(i => i !== at && i !== unit && !titles[i].startsWith('직원'))].filter(i => i !== at && !(body.length > 2 && new Set(body.map(x => plain(x.cells[i]))).size === 1));
  const people = body.slice(0, MOST).map(({ at: r, cells, more }, n) => ({
    at: r,
    name: at === unit && wings[n] ? `${wings[n].replace(/동$/, '')}동 ${text(cells, unit).replace(/호$/, '')}호` : tidy(cells[at]),
    due: fee ? Math.max(fee(cells), ahead(cells)) : (wonIn(cells) || (got.bases?.length && dues.every(i => !tidy(cells[i])) ? Math.max(...got.bases.map(i => wonAt(cells, i))) : 0)) + sum(more.map(wonIn)),
    names: payers.flatMap(i => String(cells[i] ?? '').split(/[\r\n]+/)).flatMap(x => tidy(x).replace(/\s*외\s*\d+\s*[명인]$/, '').split(/\s*[,/;]\s*/)).flatMap(x => (list => (list.every(y => isPerson(keysOf(y).main) && isSurname(keysOf(y).main)) ? list : [x]))(x.split(/\s*[·+]\s*|\s+또는\s+/))).filter(x => plain(x).length > 1 && !isCommon(plain(x)) && !SELF.test(flat(x))),
    unit: unitIn(cells, n),
    phone: phonesIn(cells)[0] ?? '',
    phones: phonesIn(cells),
    count: dues.some(i => tidy(cells[i])) || fee || count === undefined ? undefined : countOf(cells[count], true) === undefined ? undefined : countOf(cells[count], true) + (titles[count]?.startsWith('동반') ? 1 : 0), // 금액이 없는 신청 명단의 수량
    group: groups[n],
    day: day === undefined ? '' : dayOf(cells[day]),
    since: since === undefined ? '' : dayOf(cells[since]),
    note: text(cells, note),
    told: told(cells),
    ticks: new Map([...ours < 0 ? [] : [[stamp(ours), toldIn(text(cells, note), { note: true })]], ...ticks.map(([month, i]) => [month, toldIn(cells[i]) || (typeof cells[i] === 'string' && ((dayOf(cells[i], 2000) && !YET.test(tidy(cells[i]))) || AWAY.test(flat(cells[i])) || SPARED.test(flat(cells[i]))) ? tidy(cells[i]) : '')])].filter(x => x[1])), // 낸 날이나 '휴원' 을 적어 두기도 한다
    free: dues.length > 0 && !more.length && (FREE.test(flat(cells[dues[0]])) || /^[-–—]+$/.test(tidy(cells[dues[0]]))) && !wonIn(cells), // 0원이나 면제라고 적은 분
    away: [...marked, ...dues, ...ticks.map(x => x[1]).filter(stamp)].some(i => AWAY.test(flat(cells[i]))) || (note !== undefined && NOTED.test(flat(cells[note])))
      || (titles.some((x, i) => i !== at && (NOTED.test(flat(cells[i])) || (COMING.test(flat(x)) && NAY.test(flat(cells[i]))))) && !cells.some((x, i) => i !== at && !marked.includes(i) && AYE.test(flat(x)))),
  }));
  const joined = join(people.filter(x => !x.away), { firm, dated: day !== undefined, sorts: /^(?:구분|분류)$/.test(titles[group]), counted: people.some(x => x.count !== undefined), sum: how });
  joined.forEach((x) => { // 반품이 더 많거나 수량이 0 이면 받을 돈이 없다
    x.free = x.free || x.due < 0 || x.count === 0;
    x.due = Math.max(0, x.due);
  });
  return {
    head,
    columns: marks.map((what, i) => ({ i, name: nameOf(i), what: i === at ? 'name' : dues.includes(i) ? 'due' : got.won?.includes(i) ? 'month' : ['name', ...DUES].includes(what) ? '' : what })),
    sure: head >= 0 && !got.guessed && ['name', 'nick', 'unit'].some(x => marks.includes(x)), // '날짜, 입금자명, 금액' 은 입금 내역일 수 있다
    title: dues.map(i => tidy(got.titles[i])).join(' '),
    basis: 'due' in picks ? '' : got.basis ?? '',
    fee: Boolean(fee),
    each: isMonthly(titles[dues[0]] ?? '', { titles, months: yearly ? 0 : Math.max(months.length, got.turns ?? 0), unit: unit !== undefined, dated: day !== undefined || firm }),
    dated: day !== undefined && dues.length > 0,
    plus: dues.length > 1 ? dues.map(nameOf) : [],
    tens,
    less: less ? tidy(got.titles[titles.findIndex(x => LESS.test(x))]) : '',
    people: joined,
    away: people.filter(x => x.away),
    cut: Math.max(0, body.length - MOST),
  };
}
