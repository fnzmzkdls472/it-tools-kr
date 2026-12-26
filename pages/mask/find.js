// 이름과 번호가 어디에 있는지 찾는다. 머리글이나 이름표("성명", "연락처")를 먼저 보고, 없으면 적힌 모양을 본다.
// 바꾸지는 않는다. 무엇을 바꿀지는 사람이 정한다
import { NUMBER, TEXT } from '../check/book.js';
import { letters } from '../check/formula.js';
import { MADE, isMade, madeName } from './made.js';
import { AFTER, BEFORE, PLAIN, RESIDENT, SUFFIX, SURNAMES, TITLE, givenLike, lettersOf, narrow, personLike } from './words.js';

// ---- 이름표
const WHO = '고객|회원|손님|학생|원생|수강생|수강자|교육생|아동|어린이|자녀|보호자|학부모|부모|담당자?|담임|강사|교사|선생|대표자?|대표이사|사장|직원|사원|근무자|근로자|작업자|기사|운전자?|작성자?|신청[인자]|예약[인자]|주문[인자]|구매자|받[는을](?:분|사람|이)|받으[시실]는?분|수령[인자]|수취[인자]|인수[인자]|인계[인자]|보내(?:는|신|실|시는)(?:분|사람|이)|발송[인자]|발신[인자]|송하인|수하인|수신[인자]|입금[인자]|예금주|계좌주|환자|견주|세대주|입주자?|임차인|임대인|세입자|계약[인자]|피보험자|가입자|참석자|참가자|참여자|추천인|소개[인자]|검수자|확인자|결재자|승인자|매수인|매도인|시공자|의뢰[인자]|상담[원자]|문의자|이용자|사용자|소유[자주]|차주|대상자|투숙객|방문[객자]|후원자|기부자|납입자|납부자|채무자|채권자|보증인|연대보증인|접수자|처리자|책임자|등록자|본인|배우자|미용사|디자이너|선수|팀원|멤버';
const FORE = '(?:현장|영업|배송|납품|상담|긴급|비상|신규|기존|주|부|담당|주문|예약|구매|거래처|업체|매장|시공|정산|회계|구매처|납품처|업무)*';
const THING = /(?:제품|상품|품목|품|물건|자재|재료|원료|메뉴|파일|은행|시트|과목|강좌|수업|반|프로그램|계정|항목|코스|동물|반려견|강아지|아이템|브랜드|모델|부서|팀|공사|건물|장비|차량|약|서비스|행사|문서|계좌|통장|카드|보험|상품권|이용권|시술|작업|공정|규격|색상|옵션)(?:이름|명)$/;
const LABELS = [
  ['rrn', /주민(?:등록)?(?:번호|no)|주민등록|외국인(?:등록)?번호|거소(?:신고)?번호|^rrn$/],
  ['bizno', /사업자(?:등록)?(?:번호|no)|^등록번호$/],
  ['card', /카드번호/],
  ['mail', /메일|^e-?mail|^(?:아이디|id|닉네임|별명|대화명|nickname)$|^(?:인스타(?:그램)?|카톡|카카오톡|네이버)(?:id|아이디)$/],
  ['address', /^(?!.*(?:홈페이지|웹|사이트|url|ip|mac|링크|계정)).*(?:주소|소재지|배송지|거주지|도로명|지번|동호수|동\/호|^addr)/],
  ['phone', /^(?!.*(?:여부|시간|일자|날짜|횟수|내용|결과|요금|통신사|기종|모델)).*(?:전화|휴대폰|핸드폰|연락처|핸폰|모바일|전번|폰번호|연락망|^h\.?p$|^tel|phone|mobile|^cell|팩스|^fax)/],
  ['birth', /생년월일|생일|출생|^생년|birth|^dob$/],
  ['account', /계좌(?:번호)?$|통장번호|^account(?:no|number)?$/],
  ['car', /차량번호|차번호|자동차번호|차량no/],
  ['memo', /^(?:공동|현관|공동현관|출입문?|도어락|계정|로그인|문)*(?:비밀번호|비번|패스워드|password|pw|출입번호|출입방법)$|^공동현관$/],
  ['firm', /^(?:매입|매출|납품|거래|주요|공급|판매|발주|수주|주|구매|기존|신규)*(?:거래처|업체|회사|상호|업소|가맹점|대리점|공급처|공급자|공급업체|매입처|매출처|납품처|판매처|발주처|수주처|구매처|구입처|협력사|협력업체|고객사|원청|하청|시공사|가게|상점|점포|현장|매입사|화주|운송사)(?:명|이름)?$|^(?:company|vendor|supplier)(?:name)?$/],
  ['name', new RegExp(`^(?:[^|/]{0,6}(?:이름|성명|성함)|${FORE}(?:${WHO})(?:명|이름|성명|성함|님|분)?|(?:full|first|last|customer|client|employee|member|student|contact|buyer|receiver|sender|owner)?(?:name|person)|customer|client|receiver|recipient|sender|buyer|employee|staff|member|student)$`)],
];
const NOTE = /^(?:.{0,6}(?:비고|메모|메시지|메세지|특이사항|요청사항|요구사항|전달사항|참고사항|유의사항|상담내용|상담내역|문의내용)|내용|상세내용|기타사항|remarks?|notes?|comments?|memo)$/; // 무엇이든 적는 열
const PLAINLABEL = /^(?:학교|학교명|은행|은행명|품종|업태|종목|업태[,/·]?종목|건명|제목|견적번호|주문번호|접수번호|법인(?:등록)?번호|검사결과|고친번호|날짜|일자|일시|시간|요일|월|일|년|번호|순번|연번|no|품목|품명|상품명?|제품명?|규격|단위|수량|단가|금액|공급가액|세액|부가세|합계|소계|총액|계|비고|메모|구분|분류|항목|내용|상태|결제|결제방법|입금|출금|입금액|출금액|잔액|미수금?|매출|매입|매출액|수입|지출|등급|포인트|횟수|성별|나이|연령|학년|반|부서|직급|직위|입사일|퇴사일|가입일|등록일|만료일|시작일|종료일|기간|예약일|방문일|접수일|납기|납기일|마감|마감일|기한|완료일|지급일|우선순위|진행상황|장소|위치|재고|배송비|할인|참고|특이사항|사유|확인|서명|도장|제목|회차|점수|출석|결석|date|item|qty|price|amount|total|memo|note|type|status)$/;

const NEVER = /^(?:학교|학교명|은행|은행명|품종|업태|종목|업태[,/·]?종목|건명|품목|품명|상품명?|제품명?|규격|단위|직급|직위|부서|반|학년|요일|월|상태|결제|결제방법|성별|등급|사유|item|type|status)$/; // 사람 이름이 들어갈 리 없는 열
const flat = text => text.normalize('NFKC').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/^[\s\d.)•·※*-]+/, '').replace(/\s+/g, '').replace(/[:*※.·)\]]+$/, '').replace(/\d+$/, '').toLowerCase();

const LONG = /주민(?:등록)?\s?번호|외국인(?:등록)?\s?번호/; // 설문의 물음이나 영문을 함께 적은 긴 제목

// '고객명' → 'name'. 이름표가 아니면 ''
export function kindOf(text) {
  if (text.length > 24) {
    return text.length < 200 && LONG.test(text) ? 'rrn' : '';
  }
  const label = flat(text);
  return label.length > 0 && label.length < 16 && !THING.test(label) ? LABELS.find(([, test]) => test.test(label))?.[0] ?? '' : '';
}
// '이름', '서류 이름', 'name'은 사람 이름이 아닐 수도 있다. 적힌 것이 사람 이름처럼 생겼을 때만 이름으로 본다
const SURE = new RegExp(`^(?:성명|성함|${FORE}(?:${WHO})(?:명|이름|성명|성함|님|분)?)$`);
const isLabel = text => Boolean(kindOf(text)) || NOTE.test(flat(text)) || PLAINLABEL.test(flat(text)) || /[:：]\s*$/.test(text);

// ---- 적힌 모양
const digits = text => narrow(text).replace(/\D/g, '');
// 주민등록번호처럼 생긴 열세 자리: 태어난 날이 되는 여섯 자리와 1~8 로 시작하는 일곱 자리. 하이픈이 없어도 찾는다. 돌려주는 것은 숫자만
const LIKE = /(?:^|\D)(\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))[\s.\-–]{0,3}([1-8]\d{6})(?!\d)/;
const GOODS = /바코드|상품|품목|제품|품번|주문|송장|운송|택배|등기|계좌|통장|카드|법인|승인|전표|코드|일련|시리얼|barcode|code|sku|ean|isbn|order|track|serial/i; // 열세 자리를 쓰는 다른 번호
const isBarcode = d => /^(?:880|97[89])/.test(d) && Array.from(d).reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0;
function likeRrn(text) {
  const [, a, b] = (text.length > 12 && LIKE.exec(narrow(text))) || [];
  return a && !isBarcode(a + b) ? a + b : '';
}
const SHAPES = {
  rrn: text => /^\d{6}\s?-\s?[1-8][\d*]{6}$/.test(text),
  phone: text => /^\(?0\d{1,3}\)?[-.\s)]{0,2}\d{3,4}[-.\s]{0,2}\d{4}$/.test(text) && digits(text).length > 8,
  mail: text => /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(text),
  card: text => /^\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4}$/.test(text),
  address: text => text.length > 8 && /[가-힣](?:시|도|군|구)\s*[가-힣\d]+(?:읍|면|동|로|길|리)\s*\d/.test(text),
  name: personLike,
};
const COVERED = /^[가-힣]{1,2}[*＊○◯●ㅇxX]+[가-힣]?$/; // '홍*동'은 벌써 가린 것이다
const TEAM = /(?:[가-힣]{2}(?:팀|부서|본부|센터|파트)|^(?:영업|총무|인사|관리|생산|구매|물류|경리|회계|재무|기획|개발|품질|자재|배송|지원|운영|홍보|설계|공사|시공|안전|시설|전산|교육|접수|경영|기술|연구|제조|포장|출고|입고)(?:부|과|실|반|조))$/; // '담당'에 사람이 아니라 부서를 적기도 한다
// 이름표 아래나 옆에 있는 것이 그 이름표와 맞는지
const saying = text => text.length > 60 || /(?:니다|세요|어요|아요|에요|예요|네요|십시오)(?=[\s.!?,)]|$)|^\d+[.)]\s|\s(?:모아|바로)?\s?(?:보기|하기|가기|적기|넣기|바꾸기|고르기)$/.test(text); // 이름이 아니라 설명이다
const titled = text => /\d/.test(text) && kindOf(text.replace(/[\d\s().-]+$/, '')) !== ''; // '등록번호 000-00-00000'
const FITS = {
  name: text => lettersOf(text).length > 1 && text.length < 40 && !saying(text) && !titled(text) && !COVERED.test(text) && !TEAM.test(text),
  firm: text => lettersOf(text).length > 1 && text.length < 40 && !saying(text) && !titled(text),
  phone: text => digits(text).length > 3 && digits(text).length < 40 && lettersOf(text).length < 20,
  rrn: text => [6, 7, 12, 13].includes(digits(text).length) || likeRrn(text) !== '', // 전화번호와 한 칸에 적기도 한다
  address: text => text.length > 4 && lettersOf(text).length > 1 && !saying(text),
  mail: text => (/[a-z]/i.test(text) || lettersOf(text).length > 1) && !saying(text),
  account: text => digits(text).length > 7,
  card: text => digits(text).length > 11,
  bizno: text => digits(text).length === 10,
  birth: text => [4, 5, 6, 7, 8].includes(digits(text).length) && lettersOf(text).length < 5,
  car: text => /\d{2,3}\s?[가-힣]\s?\d{4}/.test(text),
  memo: text => !saying(text),
};
// 이름표를 보지 않아도 그것인 줄 알 만한지
const CLEAR = {
  name: text => personLike(lettersOf(text)) || givenLike(lettersOf(text.replace(TITLE, ''))) || /^[A-Z][a-z'-]+(?: [A-Z][a-z'.-]*)+$/.test(text) || text.split(/[\s,/·()]+/).some(word => personLike(word.replace(TITLE, ''))),
  firm: text => SUFFIX.test(lettersOf(text)) || BEFORE.test(text) || AFTER.test(text) || /\(주\)|㈜/.test(text),
  address: text => /[가-힣\d](?:시|도|군|구|읍|면|동|로|길|리|호|층|가)(?=[\s\d,(]|$)/.test(text) && (/\d/.test(text) || /(?:시|도|군|구)\s/.test(text)),
  mail: text => text.includes('@'),
};
// 이름표 바로 옆에 있는 것은 더 꼼꼼히 본다. 옆 칸이 비어 있으면 그 옆의 다른 이름표가 걸리기 쉽다
const NEAR = {
  ...CLEAR,
  name: text => CLEAR.name(text) || (/^[가-힣]{2,4}$/.test(lettersOf(text)) && SURNAMES.includes(text.trim()[0]) && !/\s/.test(text.trim()) && !PLAIN.has(lettersOf(text))),
  firm: () => true,
};
// 글 속에 섞인 것
const MIXED = /(?:^|\D)01[016-9][\s.-]{0,2}\d{3,4}[\s.-]{0,2}\d{4}(?!\d)|(?:^|\D)\(?0(?:2|[3-6][1-5]|70|50\d|80)[)\s.-]{1,2}\d{3,4}[\s.-]{1,2}\d{4}(?!\d)|(?:^|\D)\d{6}\s?[-–]\s?[1-8]\d{6}(?!\d)|[\w.+-]+@[\w-]+\.[\w-]+|(?:^|[^\d-])\d{4}([ -])\d{4}\1\d{4}\1\d{4}(?![\d-])/;
const CALLED = /(?:담임|담당|담당자|대표|대표자|작성자|작성|강사|기사|원장|점장|실장|팀장|출력|확인)\s*[:：]?\s*([가-힣]{3})(?![가-힣])/g;
const CALLING = /(?:^|[^가-힣])([가-힣]{3})\s?(?:고객님|회원님|손님|사장님|대표님|선생님|어머님|아버님|원장님|부장님|과장님|실장님|팀장님|대리님|기사님|님|씨|학생|어린이|환자)(?![가-힣]{3})/g;
const COMMON = /^(?:일반|전통|실내|실외|종합|전문|대형|소형|중형|신규|기존|전국|동네|우리|국내|해외|개인|법인|온라인|오프라인|주변|인근|수도권|지방|프랜차이즈|가맹|직영)/; // '실내인테리어', '일반음식점'은 가게 이름이 아니다
const INLINE = /^\s*([^:：\n]{1,16}?)\s*[:：]\s*(\S[^\n]*)$/;
const GIVEN = /^\s*(.{2,30}?)\s*(귀하|귀중|貴中|貴下)\s*$/;

const TITLES = { name: '이름', firm: '거래처', phone: '전화번호', rrn: '주민등록번호', address: '주소', mail: '메일', account: '계좌번호', card: '카드번호', bizno: '사업자등록번호', birth: '생년월일', car: '차량번호', memo: '비밀번호' };
const ORDER = ['name', 'rrn', 'phone', 'address', 'mail', 'account', 'card', 'birth', 'car', 'firm', 'bizno', 'memo'];

// 묶음 하나: { id, kind, title, cells: [[시트, 칸, 앞에서 뺄 글자 수, 뒤에서 뺄 글자 수], …] }
export async function find(book, rest = async () => {}) {
  const groups = new Map();
  const others = new Map();
  const tops = book.sheets.map(() => new Set()); // 머리글 줄에 든 칸
  const covered = new Set(); // 별표로 벌써 가려 둔 것
  const taken = book.sheets.map(s => new Uint8Array(s.row.length)); // 이미 어느 묶음에 든 칸(1)과 이름표(2)
  const put = (kind, title, sheet, i, a = 0, b = 0) => {
    const id = `${kind}|${title}`;
    groups.has(id) || groups.set(id, { id, kind, title, cells: [] });
    groups.get(id).cells.push([sheet, i, a, b]);
    taken[sheet][i] = 1;
  };
  const textOf = (s, i) => s.kind[i] === TEXT || s.kind[i] === NUMBER ? String(s.value[i]).trim() : '';
  const isDate = (s, i) => s.kind[i] === NUMBER && Boolean(book.styles.list[s.style[i]]?.date);
  const fits = (kind, s, i) => {
    const text = textOf(s, i);
    const short = kind === 'rrn' && s.kind[i] === NUMBER && /^\d{10,11}$/.test(text); // 수로 적어 앞의 0 이 둘이나 셋 빠진 것
    return text !== '' && (isDate(s, i) ? kind === 'birth' : short || FITS[kind](text)) && !(s.kind[i] === NUMBER && ['name', 'firm', 'mail', 'address', 'car'].includes(kind));
  };
  // 열세 자리 번호를 쓰는 다른 열인지. 맨 위의 몇 칸에 적힌 제목을 본다
  const goods = book.sheets.map(s => new Set(Array.from(s.cols).filter(([, list]) => list.slice(0, 6).some(i => s.kind[i] === TEXT && s.value[i].length < 25 && GOODS.test(s.value[i]))).map(([col]) => col)));

  for (const [sheet, s] of book.sheets.entries()) {
    await rest();
    const isMark = i => s.kind[i] === TEXT && s.value[i].length < 25 && isLabel(s.value[i]);
    const rows = new Map(); // 줄 → 무엇이든 적힌 칸들
    const kinds = new Map(); // 칸 → 이름표의 뜻
    s.row.forEach((row, i) => {
      if (textOf(s, i) !== '') {
        rows.has(row) ? rows.get(row).push(i) : rows.set(row, [i]);
        const kind = s.kind[i] === TEXT ? kindOf(s.value[i]) : '';
        kind && kinds.set(i, kind);
      }
    });
    const marks = row => rows.get(row).filter(i => isMark(i) && !/^법인(?:등록)?번호$/.test(flat(s.value[i]))).length;
    // 머리글 줄인지. 글자만 셋 넘게 늘어서 있고, 바로 아래에도 그 칸들이 거의 채워져 있다
    const isHead = (row) => {
      const list = rows.get(row);
      const under = rows.get(row + 1) ?? rows.get(row + 2) ?? [];
      return list.length > 2 && list.every(i => s.kind[i] === TEXT && s.value[i].length < 25) && marks(row) > 1
        && list.filter(i => under.some(j => s.col[j] === s.col[i] && !isMark(j))).length >= list.length * 0.5;
    };
    rows.forEach((list, row) => isHead(row) && list.forEach(i => tops[sheet].add(i)));
    const share = (list, test) => list.length ? list.filter(test).length / list.length : 0;

    for (const [i, kind] of kinds) {
      if (taken[sheet][i] === 1) {
        continue; // 이름 칸에 든 '담당자' 같은 말
      }
      const title = s.value[i].replace(/\s+/g, ' ').replace(/[\s:：*]+$/, '').trim();
      const row = rows.get(s.row[i]);
      const right = row[row.indexOf(i) + 1];
      const beside = right !== undefined && s.col[right] - s.col[i] < 13 && !isMark(right) && !taken[sheet][right] && fits(kind, s, right);
      const list = s.cols.get(s.col[i]);
      const below = [];
      for (let p = list.indexOf(i) + 1; p < list.length; p++) {
        const j = list[p];
        if (textOf(s, j) === '') {
          continue;
        }
        if (isMark(j)) {
          if (s.value[j] === s.value[i]) {
            continue; // 쪽마다 다시 적은 머리글
          }
          if (kinds.has(j) || marks(s.row[j]) > 1 || !below.length) {
            break; // 다른 이름표나 다음 표를 만났다
          }
        }
        below.push(j);
      }
      kind === 'name' && [right, ...below].some(j => j !== undefined && COVERED.test(textOf(s, j))) && covered.add(kind);
      const clear = CLEAR[kind] ? j => CLEAR[kind](textOf(s, j)) : j => fits(kind, s, j);
      const long = s.value[i].length > 24; // 제목이 아니라 표 위에 적은 안내일 수도 있어서, 번호를 다 적은 칸만 본다
      const good = below.filter(j => fits(kind, s, j) && (!long || digits(textOf(s, j)).length > 9) && (/\d/.test(textOf(s, j)) || !PLAIN.has(lettersOf(textOf(s, j)))));
      const sure = SURE.test(flat(s.value[i])) || kind !== 'name';
      // 이름 줄 아래에 이어 적은 '모두 몇 명' 같은 말은 뺀다
      const real = kind === 'name' && share(good, clear) >= 0.5 ? good.filter(j => clear(j) || !/\s/.test(textOf(s, j))) : good;
      const head = tops[sheet].has(i);
      const least = head && sure ? 0 : 0.5;
      const down = good.length > 0 && good.length >= below.length * 0.3 && (least ? share(good, clear) >= least : true);
      // 아래도 옆도 그럴듯하면 머리글 줄인지, 어느 쪽이 더 그것답게 생겼는지를 본다
      if (down && (!beside || head || (share(good, clear) >= 0.5 && !clear(right)) || (good.length > 2 && share(good, clear) > 0.8))) {
        real.forEach(j => taken[sheet][j] || put(kind, title, sheet, j));
        // '성명(주민등록번호)' 처럼 두 가지를 위아래로 적은 칸
        kind !== 'rrn' && RESIDENT.test(title) && below.forEach(j => taken[sheet][j] || !likeRrn(textOf(s, j)) || put('rrn', TITLES.rrn, sheet, j));
      }
      else if (beside && !(head && below.length > 1) && (NEAR[kind]?.(textOf(s, right)) ?? true)) { // 아래에 딴것이 늘어선 머리글이면 옆 칸도 머리글이다
        put(kind, title, sheet, right);
      }
    }

    // '담당자: 김민수'나 '한빛상사 귀중'처럼 한 칸에 함께 적은 것
    s.row.forEach((_, i) => {
      if (taken[sheet][i] || s.kind[i] !== TEXT || s.value[i].length > 80) {
        return;
      }
      const text = s.value[i];
      const line = INLINE.exec(text);
      const kind = line && kindOf(line[1]);
      if (kind && FITS[kind](line[2])) {
        put(kind, line[1].trim(), sheet, i, text.indexOf(line[2], line[0].indexOf(line[1]) + line[1].length), 0);
        return;
      }
      const given = GIVEN.exec(text);
      if (given && lettersOf(given[1]).length > 1) {
        put(given[2] === '귀하' && !SUFFIX.test(given[1]) ? 'name' : 'firm', given[2], sheet, i, 0, text.length - given[1].length - text.indexOf(given[1]));
      }
    });
  }

  // 이름표가 없는 열은 모양으로 본다
  for (const [sheet, s] of book.sheets.entries()) {
    await rest();
    for (const [col, list] of s.cols) {
      const some = list.filter(i => !taken[sheet][i] && textOf(s, i) !== '' && !(s.kind[i] === NUMBER && isDate(s, i)));
      const texts = Array.from(new Set(some.filter(i => s.kind[i] === TEXT && !isLabel(s.value[i])).map(i => s.value[i].trim()))).slice(0, 400);
      const numbers = some.filter(i => s.kind[i] === NUMBER);
      const top = some.find(i => s.kind[i] === TEXT && isLabel(s.value[i]));
      const never = top !== undefined && (NEVER.test(flat(s.value[top])) || THING.test(flat(s.value[top])));
      const alike = text => !goods[sheet].has(col) && likeRrn(text) !== '';
      const kind = ['rrn', 'mail', 'card', 'phone', 'address', ...never ? [] : ['name']].find((k) => {
        const n = texts.filter(text => SHAPES[k](text) || (k === 'rrn' && /^[\d\s]+$/.test(text) && alike(text))).length;
        return n >= (k === 'name' ? 3 : 2) && n >= texts.length * 0.6;
      });
      const mobile = numbers.length > 1 && numbers.filter(i => /^1[016-9]\d{7,8}$/.test(s.value[i])).length >= numbers.length * 0.8;
      if (kind || mobile) {
        const what = kind ?? 'phone';
        kind && some.forEach(i => s.kind[i] === TEXT && tops[sheet].has(i) && (taken[sheet][i] = 2)); // 머리글 줄에 든 '원아명' 은 이름처럼 생겼어도 제목이다
        some.filter(i => !taken[sheet][i] && (s.kind[i] === TEXT ? kind && !isLabel(s.value[i]) && FITS[what](s.value[i]) : mobile || FITS[what](String(s.value[i])))).forEach(i => put(what, `${TITLES[what]} 같은 것`, sheet, i));
        continue;
      }
      // 무엇인지 모르는 열. 바꿀지 사람이 고르게 한다
      const head = some.find(i => s.kind[i] === TEXT);
      const words = some.filter(i => i !== head && s.kind[i] === TEXT && !isLabel(s.value[i]) && lettersOf(s.value[i]).length > 1);
      const long = numbers.filter(i => Number.isInteger(s.value[i]) && s.value[i] >= 1e7);
      const plain = some.some(i => alike(textOf(s, i)) && !MIXED.test(textOf(s, i))); // 숫자로만 적은 주민등록번호 같은 것
      if (words.length || long.length > 1 || plain) {
        const named = head !== undefined && (isLabel(s.value[head]) || tops[sheet].has(head));
        const title = named ? s.value[head].replace(/\s+/g, ' ').trim() : `${s.name} ${letters(col)}열`;
        const id = `any|${title}`;
        others.has(id) || others.set(id, { id, kind: 'any', title, rank: named ? NOTE.test(flat(title)) ? 0 : 1 : 2, named, cells: [] });
        some.filter(i => s.formula[i] < 0 && (named ? i !== head : s.kind[i] !== TEXT || !saying(s.value[i]))).forEach(i => (s.kind[i] === TEXT ? !isLabel(s.value[i]) : s.value[i] >= 1e7) && others.get(id).cells.push([sheet, i, 0, 0]));
      }
    }
    // 이름이 옆으로 늘어선 줄
    const rows = new Map();
    s.row.forEach((row, i) => !taken[sheet][i] && s.kind[i] === TEXT && !isLabel(s.value[i]) && s.value[i].trim() && rows.set(row, [...rows.get(row) ?? [], i]));
    rows.forEach((list) => {
      const names = list.filter(i => personLike(s.value[i]));
      if (names.length > 2 && names.length >= list.length * 0.6) {
        list.forEach(i => FITS.name(s.value[i]) && put('name', '옆으로 적힌 이름', sheet, i));
      }
    });
  }

  const left = [];
  const alike = []; // 주민등록번호처럼 생긴 것이 든 칸: [시트, 칸, 숫자]. 다 바꾼 뒤에도 남아 있으면 알린다
  const said = new Set();
  const shops = new Set(); // 그 가운데 제목에 적은 가게 이름
  book.sheets.forEach((s, sheet) => s.kind.forEach((kind, i) => {
    const like = goods[sheet].has(s.col[i]) ? '' : likeRrn(textOf(s, i));
    const rrn = like && !isMade('rrn', like) ? like : '';
    rrn && alike.push([sheet, i, rrn]);
    if (kind === TEXT && !taken[sheet][i] && s.value[i].length > 5) {
      const text = s.value[i];
      ((MIXED.test(text) && MIXED.test(text.replace(MADE, ' '))) || (rrn && RESIDENT.test(text))) && left.push([sheet, i, 0, 0]);
      [CALLING, CALLED].forEach((test) => {
        for (const [, name] of text.matchAll(test)) {
          personLike(name) && !/[요다는를에면까든]$/.test(name) && !madeName(name) && said.add(name);
        }
      });
      // '한빛미용실 고객 명단'처럼 제목에 적은 가게 이름
      s.row[i] < 6 && s.formula[i] < 0 && text.length < 40 && !saying(text) && text.split(/[^\p{L}\p{N}()]+/u).forEach((word) => {
        const end = SUFFIX.exec(word)?.[0].length ?? 0;
        end && word.length - end > 1 && word.length < 12 && !isLabel(word) && !PLAIN.has(lettersOf(word)) && !COMMON.test(word) && !madeName(word) && said.add(word) && shops.add(word);
      });
    }
  }));
  const known = new Set(Array.from(groups.values()).filter(g => g.kind === 'name' || g.kind === 'firm').flatMap(g => g.cells.map(([sheet, i, a, b]) => String(book.sheets[sheet].value[i]).slice(a, b ? -b : undefined)).map(text => lettersOf(text.trim().replace(TITLE, '')))));
  const persons = book.sheets.filter(({ name }) => personLike(name)).length; // 사람마다 한 장씩 둔 파일
  const sheets = book.sheets.filter(({ name }) => !madeName(name) && ((persons > 1 && personLike(name)) || /\(주\)|㈜/.test(name) || (lettersOf(name).length > 2 && SUFFIX.test(name.trim()) && !isLabel(name)) || known.has(lettersOf(name)))).map(x => x.name);

  return {
    groups: Array.from(groups.values()).filter(g => g.cells.length).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.cells.length - a.cells.length),
    others: Array.from(others.values()).map(g => ({ ...g, cells: g.cells.filter(([sheet, i]) => !taken[sheet][i]) })).filter(g => g.cells.length).sort((a, b) => a.rank - b.rank || b.cells.length - a.cells.length),
    mixed: left, // 글 속에 번호나 메일이 섞인 칸
    alike,
    said: Array.from(said).filter(name => !known.has(lettersOf(name))), // '박서준님'처럼 글 속에만 나오는 이름
    shops,
    covered,
    sheets, // 사람이나 가게 이름을 단 시트
  };
}
