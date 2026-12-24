// 칸 이름을 보고 무엇이 든 칸인지 안다. 같은 것을 쇼핑몰은 '수취인명', '받는분', '수령인'으로, 택배사는 '수하인명', '받는분성명'으로 부른다

const flat = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[\s*:;_\-./·ㆍ'"`~!?※☆★#▶▼+=,|]+/g, '');
const BRACKET = /[([<{【]([^)\]>}】]*)[)\]>}】]/g;

const SIDES = [
  ['from', /^(?:보내|송하|송화|발송[인자]|발신|보낸|의뢰[인자]|화주|출고지|공급자|본인)/],
  ['to', /^(?:받[는으은]|수하|수화|수취|수령|인수|수신|도착|배송지|배송받|recipient|receiver|recv)/],
  ['buyer', /^(?:구매|주문[자인고]|주문하|결제[자인]|구입|입금|orderer|buyer)/],
];
const WHO = '(?:분|사람|이|인|자|처|고객)?(?:성명|이름|명|성함|님|상호명?|업체명)?';
const NAMES = [
  ['from', new RegExp(`^(?:보내(?:는|시는|실|신)|보낸|송하|송화|발송|발신|의뢰|화주|본인)${WHO}$`)],
  ['to', new RegExp(`^(?:받(?:는|으시는|으실|은)|수취|수령|수하|수화|인수|수신|도착|배송받(?:는|으실))${WHO}$`)],
  ['buyer', /^(?:구매|주문|주문하신|결제|구입|입금)(?:분|사람|이|인|자|고객)(?:성명|이름|명|성함|님)?$/],
  ['', /^(?:고객|고객님|회원|성명|이름|성함|이름성명|성명이름|name|상호성명)(?:명|이름|성명|성함)?$/],
];
// 위에서부터 맞는 것을 고른다. 뒤의 것일수록 넓게 잡는다
const WHATS = [
  ['none', /배송지명$|이메일|메일주소|email|^ip|계정|비밀번호|생년|통관|판매자명|판매자id|판매아이디/],
  ['claim', /클레임여부$/],
  ['line', /^(?:상품주문번호|(?:상품|품목)별주문번호|주문(?:상품|상세|품목|아이템)번호|주문순번)$/],
  ['order', /^(?:고객|거래처|마켓|쇼핑몰|자사몰?|몰|외부|원)?(?:주문|오더)(?:번호|아이디|id|no|코드|서번호)$|^order(?:id|no|number)$/],
  ['track', /(?:운송장|송장|등기|우편물)(?:번호|no)?$|^(?:tracking|invoice)(?:no|number)?$/],
  ['courier', /^(?:택배|배송|운송)(?:사|회사|업체)(?:명|코드|이름)?$/],
  ['way', /^배송방법$|^배송수단$/],
  ['zip', /우편번호|우편코드|^우편$|^(?:to)?zip|postal|postcode/],
  ['status', /^(?:주문|처리|진행|배송|클레임|발송|취소|반품|교환)*(?:세부)?상태$/],
  ['pay', /^(?:배송비|배송료|운임|택배비)(?:결제|지불|부담)?(?:방식|방법|구분|형태|조건|유형|타입|type)$|^지불조건$|^선착불(?:구분)?$/],
  ['boxes', /^(?:출고)?(?:박스|택배|box|상자|포장|운송장)(?:수량|수|갯수|개수|매수)$/],
  ['note', /메시지|메세지|배송메모|주문메모|^메모\d?$|요청(?:사항|내용|메모)?$|요구사항|남기는글|남기실|전달사항|특기사항|특이사항|유의사항|참고사항|주의사항|^비고$|전언|부탁/],
  ['qty', /(?:수량|갯수|개수|qty|quantity)(?:합계)?$|^수$|^(?:구매|주문)수$|^ea$|^(?:몇)?(?:박스|상자|box)$/],
  ['money', /가격|금액|단가|할인|수수료|결제액|배송비|배송료|운임|합계|적립|포인트|정산|매출/],
  ['when', /(?:일|일자|일시|날짜|기한|시간|시각|기간|date|time)$/],
  ['code', /^(?:판매자|업체|자체|공급처|공급사|자사|관리)*(?:상품|옵션|품목|물품|sku|내부|관리)+코드\d?$|^sku(?:no|id)?$|^바코드$|^옵션관리코드$|^판매자(?:상세)?관리코드$|^관리코드$/],
  ['none', /(?:코드|번호|id|아이디|여부|유형|방식|종류|유무|url|링크|수수료)\d?$/],
  ['option', /^(?:선택|상품|등록|주문)*옵션(?:정보|명|내용|사항|값|선택|상세)?\d?$|^최초등록옵션명$|^선택사항$|^단품명$|^규격$|^사이즈$|^색상$/],
  ['extra', /^(?:추가구성|추가상품|추가구매|사은품|덤|증정품)(?:명|정보|상품)?$/],
  ['item', /(?:상품|품목|제품|물품|내품|내용품|주문품|sku)(?:명|이름|목록|정보|옵션명)$|^(?:주문)?(?:상품|품목|제품|물품)$|^(?:품명|내품|내용물|내용품|메뉴|item|product(?:name)?)$/],
];
const PHONE = /전화|연락처|휴대|핸드폰|핸폰|폰번호|^폰$|(?:^|분|인|자)hp\d?$|이동통신|mobile|^tel|phone|^cell/;
const ADDRESS = /주소|배송지$|^배송처$|동호수|address|^addr/;

// '받는분주소(전체, 분할)' → { what: 'addr', who: 'to', part: 'full', rank }. 모르는 칸이면 what 이 빈 글이다
// rank: 같은 것을 가리키는 칸이 여럿일 때 먼저 쓸 것. 클수록 먼저다
export function label(text) {
  const all = flat(text);
  const hint = Array.from(all.matchAll(BRACKET), x => x[1]).join(' ');
  const name = all.replace(BRACKET, '').replace(/[()[\]]/g, '').replace(/^하이픈포함/, '') || hint;
  const none = { what: '', who: '', part: '', rank: 0 };
  if (!name || name.length > 24) {
    return none;
  }
  const side = /^\((?:송|발)[하화송신]?인?\)/.test(all) ? 'from' : /^\((?:수|받)[하화취령는]?[인분]?\)/.test(all) ? 'to' : SIDES.find(([, test]) => test.test(name))?.[0] ?? '';
  const [who, person] = NAMES.find(([, test]) => test.test(name)) ?? [];
  if (person) {
    const real = side || who;
    return { what: 'name', who: real, part: '', rank: real === 'to' ? 90 : real === '' ? 50 : 10 };
  }
  if (/^\((?:송|수)/.test(all) && /^(?:이름|성명|명|인)?$/.test(name)) {
    return { what: 'name', who: side, part: '', rank: 90 };
  }
  const near = side === 'to' ? 90 : side === '' ? 50 : 10;
  if (PHONE.test(name) && !/여부|통신사|인증|시간/.test(name)) {
    const part = /휴대|핸드|핸폰|이동|hp|mobile|cell/.test(name) ? 'mobile' : /기타|추가|보조|비상|2$/.test(name) ? 'other' : /일반|유선|집|자택|전화/.test(name) ? 'tel' : '';
    return { what: 'phone', who: side, part, rank: near + ({ mobile: 4, tel: 1, other: 0 }[part] ?? 3) };
  }
  if (WHATS[0][1].test(name)) {
    return none;
  }
  if (/우편번호|우편$|^zip/.test(name) || (hint === '우편번호' && name.length < 5)) {
    return { what: 'zip', who: side, part: '', rank: near };
  }
  if (ADDRESS.test(name) && !/ip|url|홈페이지|웹/.test(name)) {
    const part = /상세|나머지|세부|동호|2$|이하/.test(name) ? 'detail' : /통합|전체|full|총/.test(`${name}${hint}`) ? 'full' : /기본|1$/.test(name) || /시도|도로명|건물번호|시군구/.test(hint) ? 'base' : /지번|구주소/.test(name) ? 'old' : '';
    return { what: 'addr', who: side, part, rank: near + ({ full: 4, base: 0, detail: 0, old: -5 }[part] ?? 2) };
  }
  const [what] = WHATS.slice(1).find(([, test]) => test.test(name)) ?? ['none'];
  if (what === 'none' || what === 'money') {
    return { ...none, what: what === 'money' ? 'money' : '' };
  }
  const more = {
    // 스마트스토어는 상품명, 쿠팡은 등록상품명을 먼저 쓴다
    item: () => /^(?:상품|품목|제품|품|상품이름)명?$/.test(name) ? 9 : name.startsWith('등록') ? 8 : name.startsWith('노출') ? 7 : /^(?:최초|원)/.test(name) ? 1 : 5,
    option: () => /^옵션(?:정보|명)?$/.test(name) ? 9 : name.startsWith('등록') ? 8 : name.startsWith('최초') ? 1 : 5,
    note: () => /배송|배달/.test(name) ? 9 : /메시지|메세지|요청|요구/.test(name) ? 6 : /비고|특이|특기|참고/.test(name) ? 2 : 4,
    qty: () => /^(?:수량|구매수|주문수량|구매수량)$/.test(name) ? 9 : /내품/.test(name) ? 8 : 5,
    order: () => /^(?:주문번호|주문아이디)$/.test(name) ? 9 : 6,
    status: () => /^주문상태$/.test(name) ? 9 : /세부|클레임/.test(name) ? 7 : 5,
    courier: () => hint ? 3 : 9,
    track: () => /^(?:운송장|송장)번호$/.test(name) ? 9 : /반품|회수|교환/.test(name) ? 1 : 5,
    way: () => hint ? 3 : 9,
    code: () => /^(?:판매자상품|업체상품|자체상품)코드$/.test(name) ? 9 : 4,
    when: () => /주문|결제/.test(name) ? 9 : /발송|출고|배송|집하|접수/.test(name) ? 5 : 2,
  }[what]?.() ?? 5;
  const part = what === 'note' ? name.endsWith('2') ? 'other' : '' : what === 'qty' && /내품/.test(name) ? 'inner' : '';
  return { what, who: what === 'note' ? side : '', part, rank: more };
}
