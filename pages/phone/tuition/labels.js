// 명단과 수납 장부의 칸 이름, 칸에 적힌 돈과 날짜를 알아본다
import { read } from '../core/money.js';

const spaced = x => String(x ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
export const flat = x => spaced(x).replace(/ /g, '');
const bare = x => flat(x).replace(/\([^)]*\)|\[[^\]]*\]|[*:·ㆍ※▼▲]/g, ''); // '수강료(원)' 은 '수강료'

// ---- 달: '1월', '26년 1월분', '2026-01', 엑셀 날짜로 된 제목(2026-01-01)
const TAIL = '(?:분|달|수강료|원비|회비|교육비|수업료|학원비|관비|레슨비|납부|납입|수납|입금|납부액|수납액|금액)*';
const MONTHS = [
  new RegExp(`^(?:(\\d{4}|\\d{2})(?:년도?|[.\\-/]))?(\\d{1,2})월${TAIL}$`),
  /^(20\d\d)[.\-/](\d{1,2})\.?$/,
  /^(20\d\d)-(\d\d)-01$/,
];
export function monthLabel(x) {
  const text = bare(x);
  const [, y, m] = MONTHS.map(shape => text.match(shape)).find(Boolean) ?? [];
  const month = Number(m);
  return month >= 1 && month <= 12 ? { what: 'month', month, year: y ? Number(y.length === 2 ? `20${y}` : y) : undefined } : undefined;
}

// ---- 칸 이름
const LABELS = [
  ['name', /^(?:(?:원생|학생|수강생|관원|회원|아동|아이|유아|자녀|대상자|학습자|수련생|교육생|단원|원아|선수)(?:명|이름|성명|성함)?|이름|성명|성함)$/],
  ['parent', /^(?:보호자|학부모|부모|부모님|학부모님|신청인|납부자|납입자|어머니|아버지|어머님|아버님|엄마|아빠|모|부)(?:명|이름|성명|성함)?$/],
  ['relation', /관계$/],
  ['birth', /^(?:생년월일|생일|출생일|출생|출생년도|출생연도|생년)$/],
  ['grade', /^(?:학년|학년반|나이|연령|학년나이)$/],
  ['phone', /(?:전화|전화번호|연락처|휴대폰|휴대폰번호|핸드폰|핸드폰번호|휴대전화|휴대전화번호|hp)$/i],
  ['day', /^(?:날짜|일자|일시|(?:수납|납부|납입|결제|입금|거래|승인|수강료납부)(?:일|일자|일시|날짜|연월일|년월일))$/],
  ['when', /^(?:(?:해당|청구|납부|납입|수납|수강|교육|결제)?월)$/],
  ['count', /^(?:개월|개월수|(?:납부|수강|납입|등록)개월(?:수)?)$/],
  ['sum', /^(?:계|누계|총액|총금액|들어온돈|(?!받을|청구).{0,8}(?:합계|총계|총액))$/], // '받을 합계' 는 낸 돈이 아니다
  ['paid', /^(?:실)?(?:납부|납입|수납|입금|결제|낸)(?:액|금액|돈|금)$/],
  ['fee', /^(?:월|한달)?(?:수강료|원비|교육비|수업료|회비|관비|레슨비|학원비|교습비|납부할금액|금액|단가|월액)$/],
  ['what', /^(?:항목|구분|내용|내역|적요|비고|메모|종류|품목|(?:수납|청구|결제|납부)(?:항목|내용|구분)|상품|상품명|비목|과목|반|강좌|강좌명|수업)$/],
  ['state', /^(?:상태|(?:납부|수납|결제|입금|취소)(?:상태|여부)|납부|수납|완납)$/],
];
export function labelOf(x) {
  const text = bare(x);
  if (!text || text.length > 14) {
    return undefined;
  }
  const month = monthLabel(x);
  const what = /\((?:보호자|학부모|부모|부|모|부\/모|신청인)\)$/.test(flat(x)) ? 'parent' : LABELS.find(([, shape]) => shape.test(text))?.[0]; // '이름(보호자)'
  return month ?? (what ? { what } : undefined);
}
export const isSum = x => /^(?:합계|총합계|총계|계|합|.{0,6}(?:합계|총계))$/.test(bare(x));
export const isTotal = x => isSum(x) || /^(?:소계|누계|평균|인원|총원|총인원)$/.test(bare(x));

// ---- 칸에 적힌 돈
const NONE = /^(?:[x×✕✗]|-+|[–—]|0+원?|미납|미수|미수납|미입금|미결제|안냄|휴원|휴회|휴학|휴강|휴식|퇴원|퇴회|퇴관|탈퇴|없음|무료|면제|방학|쉼|n|no|해당없음)$/i;
const WORD = '(?:o|ok|ㅇ|ᄋ|○|◯|〇|●|◎|v|√|✓|✔|☑|y|yes|완|완납|완료|납|납부|납입|입금|수납|결제|냄|카드|현금|이체|계좌|계좌이체|자동이체|통장|지역화폐|제로페이|cms)';
const PAID = new RegExp(`^${WORD}(?:[/,+()]*${WORD})*\\)?$`, 'i');
const DAY = /^(?:(?:20)?\d\d[.\-/년])?\d{1,2}[.\-/월]\d{1,2}일?\.?$|^\d{1,2}일$/;
const DATES = /20\d\d ?[.\-/년] ?\d{1,2}(?: ?[.\-/월] ?\d{1,2}(?!\d) ?일?)?|\d{1,2} ?월 ?\d{1,2}(?!\d) ?일?|(?:^|[^\d,])\d{1,2}\/\d{1,2}(?!\d)/g; // 돈과 함께 적은 날짜
const MONEY = /\d[\d,.]*(?: ?만(?: ?\d+ ?천)?| ?천)?/g;

// 칸 하나 → { won } 돈, { small } 천 원이나 만 원 단위일 수도 있는 작은 수, { paid } 냈다는 표시만 있음, { none } 안 냄, { odd } 모르는 말
export function moneyIn(x) {
  if (typeof x === 'number') {
    return x === 0 ? { none: true } : Math.abs(x) < 1000 ? { small: x } : { won: Math.round(x) };
  }
  const text = flat(x);
  if (!text || NONE.test(text)) {
    return { none: true };
  }
  if (PAID.test(text) || DAY.test(text)) {
    return { paid: true };
  }
  const sum = text.match(/^[(△▲-]?([\d,]+(?:\.\d+)?)원?\)?$/); // '150,000', '-150,000', '(150,000)'
  if (sum) {
    const n = Number(sum[1].replace(/,/g, '')) * (/^[(△▲-]/.test(text) ? -1 : 1);
    return n === 0 ? { none: true } : Math.abs(n) < 1000 ? { small: n } : { won: Math.round(n) };
  }
  const list = (spaced(x).replace(DATES, ' ').match(MONEY) ?? []) // 붙여 쓰면 '1/5 150,000' 이 '1/5150,000' 이 되어 틀리게 읽는다
    .map(read).filter(n => n >= 1000 && n < 1e8);
  return list.length === 1 ? { won: list[0] } : list.length ? { won: list.reduce((a, b) => a + b, 0), odd: text } : { odd: text };
}

// ---- 날짜: '2026-01-05', '26.1.5', '1/5', '1월 5일', '20260105'. 해를 적지 않았으면 year 로 본다
export function dayIn(x, year) {
  const text = spaced(x);
  const [, y, m, d] = text.match(/^(\d{4}|\d{2}) ?[.\-/년] ?(\d{1,2}) ?[.\-/월] ?(\d{1,2})(?!\d)/) ?? text.match(/^(20\d\d)(\d\d)(\d\d)(?!\d)/) ?? text.match(/^()(\d{1,2}) ?[.\-/월] ?(\d{1,2})(?!\d)/) ?? [];
  const [month, day] = [Number(m), Number(d)];
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? { year: y ? Number(y.length === 2 ? `20${y}` : y) : year, month } : undefined;
}

// 달만 적은 칸: '1월', '2026-01', 1
export function whenIn(x, year) {
  const [, y, m] = flat(x).match(/^(?:(\d{4}|\d{2})(?:년도?|[.\-/]))?(\d{1,2})월?분?$/) ?? [];
  const month = Number(m);
  return month >= 1 && month <= 12 ? { year: y ? Number(y.length === 2 ? `20${y}` : y) : year, month } : undefined;
}

// ---- 수강료가 아닌 것. 돌려주는 말로 모아서 보여 준다
const OTHERS = [
  ['교재비', /교재|책값|도서|악보/],
  ['도복과 용품', /도복|유니폼|의상|가운|신발|용품|장비|보호구/],
  ['차량비', /차량|셔틀|버스|운행/],
  ['심사비와 대회비', /심사|승급|승품|승단|대회|콩쿠르|콩쿨|참가비|발표회|연주회/],
  ['재료비', /재료/],
  ['급식비와 간식비', /급식|간식|식비|식대/],
  ['캠프와 행사', /캠프|소풍|견학|체험|행사|파티/],
  ['입회비', /입회|입관|가입비|보증금/],
];
export const otherThan = x => OTHERS.find(([, shape]) => shape.test(flat(x)))?.[0];
export const isRefund = x => /환불|취소|반환|반품|환급/.test(flat(x));
export const isUnpaid = x => /^(?:미납|미수|미수납|미입금|미결제|청구|청구중|예정|대기|n|x|×|아니오)$/i.test(flat(x));

// ---- 공제되는 나이를 넘은 아이인지. 모르면 undefined
export function gradeIn(x) {
  const text = flat(x);
  if (/^(?:유|유치|유치원|유치부|유아|유아부|미취학|취학전|예비초|예비초1|예비초등|7세반?|6세반?|5세반?|4세반?|3세반?)/.test(text)) {
    return 0;
  }
  const [, high, n] = text.match(/^(초등?학?교?|중학?교?|고등?학?교?)?(\d{1,2})(?:학년|반|-|$|\D)/) ?? [];
  if (!n) {
    return /^(?:중|고|대학|성인|일반)/.test(text) ? 9 : undefined;
  }
  if (/세|살/.test(text)) {
    return Number(n) >= 10 ? 3 : Number(n) <= 7 ? 0 : 1; // 열 살은 만으로도 아홉 살이 넘었거나 3학년이다
  }
  return !high || high.startsWith('초') ? Number(n) : Number(n) + (high.startsWith('중') ? 6 : 9);
}
const BORN = [
  /^(\d{4}|\d\d)[.\-/년](\d{1,2})[.\-/월](\d{1,2})일?\.?$/,
  /^((?:19|20)\d\d)(\d\d)(\d\d)$/,
  /^(\d\d)(\d\d)(\d\d)(?:-.*)?$/,
  /^((?:19|20)\d\d)년?$/,
];
export function bornIn(x) {
  const text = flat(x);
  const [, y, m = '01', d = '01'] = BORN.map(shape => text.match(shape)).find(Boolean) ?? [];
  if (!y) {
    return undefined;
  }
  const full = y.length === 4 ? y : Number(y) > 40 ? `19${y}` : `20${y}`;
  return `${full}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}
