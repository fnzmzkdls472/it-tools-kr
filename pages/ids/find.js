// 파일에서 번호가 든 칸을 찾는다. 제목을 먼저 보고, 제목으로 모르면 든 것의 생김새로 안다
import { clean, isPhone, numberIn } from './cell.js';
import { likeFirm } from './desk.js';
import { bornOf, obeys, sortOf } from './rule.js';

export const flat = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[\s*:;·ㆍ.,_'"`~\-/|()[\]{}<>【】※☆★①-⑳]+/g, '');
const NOT = /(?:명|명칭|상호|구분|유형|여부|주소|소재지|상태|종류|대표|대표자|성명|이름|전화|연락처|일|일자|일시|날짜|시각|시간|과세|메일|이메일|앞자리|뒷자리|코드|인원|수)$/;
const HINT = /[([<【][^()[\]<>【】]*(?:필수|선택|옵션|하이픈|숫자|제외|포함|없이|입력|예\)?\s*[:)]|\d)[^()[\]<>【】]*[)\]>】]/g; // 제목에 덧붙인 말: (필수), ('-' 없이 숫자만), (예: 000-00-00000)
const SAMPLE = /(?:예\s*[):：]|예시\s*[):：]?|보기\s*[):：]|ex\s*[):：.])[\s\d-]*\d{5,}/i; // 괄호 없이 적은 보기: '주민등록번호 예) 900101-1234567'
const bared = label => label.replace(HINT, '').replace(SAMPLE, '');

// 칸의 제목 → biz person firm both(둘이 섞인 칸), 'no'(번호가 아닌 칸), ''(모름)
export function kindOf(label) {
  if (typeof label !== 'string' || label.length > 60) {
    return '';
  }
  if (/^검사결과|(?:하이픈을넣은것|숫자만남긴것)\d?$/.test(flat(label))) { // 이 도구가 적어 준 칸(plan.js)
    return 'no';
  }
  const x = flat(label.replace(HINT, '')).replace(/필수(?:입력|항목)?$/, '');
  if (!x || x.length > 30) {
    return '';
  }
  const front = flat(label.replace(HINT, '').split(/[([/,·\n]|\s(?:또는|및|or|and)\s/i)[0]); // '사업자등록번호(생년월일)', '주민등록번호 / 연락처'
  const main = /번호$|no$/.test(front) && !NOT.test(front) && /사업자|주민(?!세)|외국인|법인|거소|biz|business|resident/.test(front) ? front : x;
  if (/전화|연락처|휴대|핸드폰|팩스|계좌|송장|바코드|상품|품번|품목|주문|카드|우편|금액|종사업장|내외국인/.test(main) || NOT.test(main) || /[앞뒤뒷]자리$/.test(x)) {
    return 'no';
  }
  const numbered = /번호|no|number|rrn|ssn/.test(x) || /^(?:주민|거소신고|(?:사업자|주민|외국인)등록|사업자주민|주민사업자)$/.test(x); // ‘개인사업자’, ‘외국인’, ‘주민센터’는 자료이지 번호 칸의 제목이 아니다
  const biz = numbered && /사업자|biz|business/.test(x);
  const person = numbered && /주민(?!세)|외국인|거소|resident|^rrn$|^ssn$/.test(x);
  const firm = /법인(?:주민|사업자)?(?:등록|등기)?(?:번호|no)/.test(x);
  return biz && (person || firm) ? 'both' : firm && person ? 'both' : biz ? 'biz' : person ? 'person' : firm ? 'firm' : '';
}
const NAME = /성명|이름|상호|업체|거래처|회사|법인명|고객|소득자|근로자|근무자|직원|사원|기부자|후원자|회원|조합원|사업자명|공급받는자|대표|교인|강사|신청인|신청자|가입자|대상자|수급자|입주자|계약자|예금주|매장|가맹점|사업장|협력사|매입처|매출처|납품처|공급처|기관|단체|지점|원생|원아|학생|아동|성함|임차인|임대인|차주|기사|name|company/;
const SHOP = /상호|업체|거래처|회사|법인명|사업자명|공급받는자|매장|가맹점|사업장|협력사|매입처|매출처|납품처|공급처|기관|단체|지점|company/; // 사업자등록번호 옆에서는 대표자보다 상호를 적는다
const isName = label => NAME.test(flat(label)) && !/번호|주민(?!성?명|이름)|코드|주소|소재지|전화|연락처|구분|유형|등급|분류|그룹|종류|담당|관계|은행|계좌|카드|직위|직급|일자|날짜|메일|금액|사업자등록|여부/.test(flat(label));
const isTotal = text => typeof text === 'string' && text.length < 30 && /[계합끝백총상]|total|[\u1100-\u11FF\uFF00-\uFFEF]/i.test(text) && (/^(?:.{0,10}(?:합계|총계|소계|누계|월계|총인원)(?:\d+[명인건곳개])?|계|합|total|subtotal|이하여백|끝|(?:총|이상)\d+[명인건곳개])$/.test(flat(text)) || /^\S.{0,10}\s계$/.test(text.trim()));

const filled = x => x !== '' && x !== undefined;
const widest = rows => rows.reduce((n, x) => Math.max(n, x.length), 0); // 줄이 십만이 넘으면 Math.max(...) 는 넘친다
// 번호 대신 적은 말. '하이픈 없이' 같은 안내나 '발급일자' 같은 둘째 제목 줄과 다르다
const NONE = /^[\s([]*(?:(?:사업자|주민|외국인|법인)\s*(?:등록)?\s*(?:번호|증)?\s*)?(?:(?:해당\s*(?:사항\s*)?)?없음|미(?:제출|등록|발급|확인|정|기재|수취|회신|입력)|(?:확인|발급|등록|신청|제출|진행)\s*(?:중|예정|필요|요망|불가|안\s*됨)|추후\s*[가-힣]{0,6}|예정|모름|보류|폐업|휴업|누락|대기|무|x|n\/?a)(?![가-힣a-z])/i;
const isNone = x => typeof x === 'string' && (NONE.test(x) || /^[-.\s]+$/.test(x));
// 무엇이든 적힌 칸의 번호들. 멀리 떨어진 칸에 빈칸 하나만 있어도 만 칸이 넘는 시트가 된다
function usedOf(rows) {
  const used = new Set();
  rows.forEach(cells => cells.forEach((x, i) => filled(x) && used.add(i)));
  return used;
}
const EIGHT = 8; // 숫자가 이보다 적으면 번호로 보지 않는다
const read = value => numberIn(value);
// 숫자가 여섯 자리도 안 되는 글은 번호가 아니다. 주소가 많은 큰 파일에서 칸마다 풀어 보면 몇 초가 더 걸린다. 가린 표시와 전각, 꾸민 숫자가 있으면 풀어 본다
const ENOUGH = /(?:\d\D*){6}|^\s*\d[\d.,]*\s?e|x[^a-z\d]*x|[*#\u00B2-\u00BE\u2022\u2070-\u33FF\uD800-\uDFFF\uFF00-\uFFEF]/i;
// 큰 파일에서 칸마다 부른다. 숫자가 없거나 짧은 글은 풀어 보지 않는다
function looks(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 10 ** (EIGHT - 1) && value < 1e15;
  }
  if (typeof value !== 'string' || !ENOUGH.test(value) || !/\p{N}/u.test(value) || (value.length < EIGHT && !/[ex*●○◦•□■#]/i.test(value))) {
    return false;
  }
  const { digits, state } = read(value);
  return digits.length >= EIGHT || state === 'mask' || state === 'lost' || state === 'many';
}

// 끝자리만 바꾸어 셋 넘게 적은 주민등록번호의 앞 열두 자리. 여러 칸과 시트에 나누어 적거나 보지 않는 칸에 적어도 함께 센다
export function triedIn(sheets) {
  const ends = new Map();
  sheets.forEach(({ rows }) => rows.forEach(cells => cells.forEach((x) => {
    if (typeof x === 'number' ? !(x >= 1e9 && x < 1e13 && Number.isInteger(x)) : typeof x !== 'string' || x.length < 10 || x.length > 80 || !ENOUGH.test(x) || !/\p{N}/u.test(x)) {
      return;
    }
    const all = (typeof x === 'number' ? String(x) : /^\d{6}-?\d{7}$/.test(x) ? x.replace('-', '') : read(x).digits).padStart(13, '0');
    if (all.length === 13 && /[1-8]/.test(all[6]) && bornOf(all)) {
      const key = all.slice(0, 12);
      ends.has(key) || ends.set(key, new Set());
      ends.get(key).add(all[12]);
    }
  })));
  return new Set(Array.from(ends).filter(([, x]) => x.size > 2).map(([key]) => key));
}

// 제목으로 모르는 칸. 든 것의 모양과 검사 숫자로 안다
export function guess(values, few = false, tried = new Set()) {
  const all = values.filter(filled).slice(0, 400).map(x => ({ text: typeof x === 'number' ? '' : clean(x), ...read(x) })).filter(x => x.state !== 'blank');
  const share = test => all.filter(test).length / all.length;
  if (!all.length) {
    return '';
  }
  if ([/^\d{3}-\d{2}-\d{5}$/, /^\d{6}-\d{7}$/].every(shape => share(x => shape.test(x.text)) >= 0.1)) {
    return 'both'; // 사업자와 개인을 한 칸에 적은 거래처 목록
  }
  if (share(x => /^\d{3}-\d{2}-\d{5}$/.test(x.text)) >= 0.5 || (share(x => x.digits.length === 10 && x.digits[0] !== '0' && obeys('biz', x.digits)) >= 0.6 && all.length > 2)) {
    return 'biz';
  }
  if (few && share(x => /^[1-9]\d{9}$/.test(x.digits)) === 1) { // 번호만 한 칸에 적은 것. 전화번호는 0 으로 시작한다
    return 'biz';
  }
  const thirteen = x => x.digits.length === 13;
  if (share(x => thirteen(x) || (x.state === 'mask' && /^\d{6}-/.test(x.text))) < 0.5) {
    return '';
  }
  const list = all.filter(thirteen);
  const known = list.filter(x => !tried.has(x.digits.slice(0, 12)));
  if (known.length < list.length && known.length < 3) { // 끝자리만 바꾸어 여럿 적은 것. 검사 숫자로 칸을 고르면 어느 끝자리가 맞는지 드러난다
    return '';
  }
  const part = test => list.filter(x => test(x.digits)).length / Math.max(1, list.length);
  const [dated, right, firm] = [part(x => Boolean(bornOf(x))), part(x => Boolean(bornOf(x)) && (obeys('person', x) || bornOf(x) > '2020-10')), part(x => obeys('firm', x) && (likeFirm(x) || /[09]/.test(x[6])))]; // 틀리게 적은 주민등록번호 열에 하나는 우연히 법인 규칙에 맞는다
  const hyphen = share(x => /^\d{6}-\d{7}$/.test(x.text)) >= 0.5;
  return firm >= 0.5 && firm > right ? 'firm' : dated >= 0.8 && (right >= 0.4 || hyphen || few) ? 'person' : '';
}

// 제목 줄. 두 줄짜리 제목에서 위아래로 합친 칸의 말은 윗줄에 있다
function headOf(rows, head) {
  const [up, own] = [rows[head - 1] ?? [], rows[head] ?? []];
  const isTitles = up.filter(filled).length > 1 && !up.some(x => (typeof x === 'number' ? !(x > 0 && x < 32) : looks(x)));
  return isTitles ? Array.from({ length: Math.max(up.length, own.length) }, (_, i) => (filled(own[i]) ? own[i] : up[i] ?? '')) : own;
}
// 이름이 든 칸. 같은 줄의 제목 가운데 번호의 종류에 맞고 가장 가까운 것
function nameAt(cells, col, kind) {
  const fits = i => (kind === 'both' ? 0 : Number(SHOP.test(flat(cells[i])) !== (kind !== 'person')));
  let list = cells.map((x, i) => i).filter(i => i !== col && isName(cells[i]));
  const korean = list.filter(i => !/영문|영어|english|passport/.test(flat(cells[i]))); // 영문 이름은 외국인에게만 적혀 있는 일이 많다
  list = korean.length ? korean : list;
  const numbers = cells.map((x, i) => i).filter(i => i === col || !['', 'no'].includes(kindOf(cells[i])) || flat(cells[i]).endsWith('등록번호'));
  if (numbers.length > 1 && col >= 0) { // '공급자 번호 | 상호 | 공급받는자 번호 | 상호': 이름이 번호의 앞에 적힌 표인지 뒤에 적힌 표인지는 첫 번호로 안다
    const at = numbers.indexOf(col);
    const [before, after] = [i => i < col && i > (numbers[at - 1] ?? -1), i => i > col && i < (numbers[at + 1] ?? Number.POSITIVE_INFINITY)];
    const sides = list.some(i => i < numbers[0] && !fits(i)) ? [before, after] : [after, before];
    list = sides.map(side => list.filter(i => side(i) && !fits(i))).find(x => x.length) ?? list;
  }
  return list.sort((a, b) => fits(a) - fits(b) || (a > col) - (b > col) || Math.abs(a - col) - Math.abs(b - col))[0];
}
function nameless(rows, from, col) { // 제목이 없는 명단. 글이 가장 많이 든 가까운 칸
  const some = rows.slice(from, from + 60);
  const wide = widest(some);
  const words = i => some.filter(x => /[가-힣a-z]{2}/i.test(String(x[i] ?? '')) && String(x[i]).length < 30).length;
  return Array.from({ length: wide }, (_, i) => i).filter(i => i !== col && words(i) > some.length * 0.6).sort((a, b) => (a > col) - (b > col) || Math.abs(a - col) - Math.abs(b - col))[0];
}

// 번호 칸의 제목일 수 있는 말. 큰 파일에서 칸마다 부르니, 제목일 수 없는 것은 먼저 거른다
const isNumbered = x => typeof x === 'string' && x.length <= 60 && /[업민외거법]|bi|bu|re|rrn|ssn/i.test(x) && !/\d{5}/.test(/\d{5}/.test(x) ? bared(x) : x) && !['', 'no'].includes(kindOf(x));
// 번호 대신 적은 말. '폐업 사업자등록번호', '(미확인) 주민번호', '폐업 여부' 는 제목이다
const isWord = x => isNone(x) && kindOf(x) !== 'no' && !/번호\s*$/.test(x.replace(/[([][^)\]]*[)\]]/g, ''));
// '…번호' 로 끝나는 제목. '주민번호로 발행', '사업자번호 없음', '사업자등록번호 확인 명단' 은 제목이 아닐 수 있다
const isExact = x => !isWord(x) && [bared(x), bared(x).split(/[([/,·\n]|\s(?:또는|및|or|and)\s/i)[0]].some(y => /(?:번호|no|number|rrn|ssn|등록|주민|사업자)\d*$/.test(flat(y)));
// 표의 제목 줄에 적는 말. 번호 칸이 아니어도 된다
const isTitle = x => typeof x === 'string' && x.length < 40 && !looks(x) && !isWord(x) && (isName(x) || kindOf(x) !== '' || /(?:번호|^no|순번|연번|비고|구분|분류)$/.test(flat(x)));
// 새 표의 제목인지. 옆에도 제목이 적혀 있거나, 숫자가 없는 글뿐이거나, 그 칸뿐이다
function isNew(cells, col) {
  const others = cells.filter((x, i) => i !== col && filled(x));
  return isExact(cells[col]) && (!others.length || others.some(isTitle) || (others.length > 1 && others.every(x => typeof x === 'string' && !/\d/.test(x))));
}

// 번호가 있는 줄(from)과 얼마나 닮았는지: 다른 칸 가운데 수와 글이 같은 칸의 몫
function alike(rows, at, from, col) {
  const keys = (rows[from] ?? []).map((x, i) => i).filter(i => i !== col && filled(rows[from][i]));
  return keys.filter(i => filled(rows[at]?.[i]) && typeof rows[at][i] === typeof rows[from][i]).length / Math.max(1, keys.length);
}
// 번호 대신 말('주민번호로 발행', '개인')을 적은 사람의 줄인지. 번호가 있는 줄(first)과 닮았고 옆에 제목이 없다
const isTitles = (cells, col) => cells.some((x, i) => i !== col && isTitle(x));
const isBody = (rows, at, col, first) => first >= 0 && !isTitles(rows[at] ?? [], col) && alike(rows, at, first, col) >= 0.5;
// 번호 칸의 제목으로 적는 말: '번호', '등록번호(필수)', '사업자', '등록증', '주민'
const isNamed = x => (isNumbered(x) && isExact(x)) || (typeof x === 'string' && !isWord(x) && /번호$|^사업자$|등록증$/.test(flat(bared(x).split(/[([/,·\n]/)[0])));
// 첫 사람의 번호 자리에 적은 말이 첫 번호보다 위에 있어 제목처럼 보일 때, 진짜 제목 줄. 제목이면 -1
function titleOver(rows, at, col, first) {
  if (isNamed(rows[at][col]) || !isBody(rows, at, col, first)) {
    return -1;
  }
  let over = at - 1;
  while (over > at - 20 && over >= 0 && (isBody(rows, over, col, first) || rows[over].filter(filled).length < 2)) {
    over--;
  }
  const cells = rows[over] ?? [];
  const isHead = cells.filter(filled).length > 1 && isTitles(cells, col) && (!filled(cells[col]) || isNamed(cells[col])); // 표 위에 적은 '회사명 | 별빛상사' 가 아니다
  return isHead && filled(rows[at][cells.findIndex((x, i) => i !== col && filled(x))]) ? over : -1; // 두 줄짜리 제목의 둘째 줄은 맨 앞의 '번호'나 '성명' 자리가 비어 있다
}

// 한 사람이 두세 줄을 쓰는 표. 사원코드, 사원명, 주민등록번호를 한 칸에 위아래로 적는다 → 몇 줄마다 번호가 있는지. 보통 표면 0
const TALL = 5;
const BELOW = /^(?:성명|이름|성함|상호명?|업체명|거래처명|대표자?명?|연락처|전화(?:번호)?|휴대(?:폰|전화)|핸드폰|주소|계좌(?:번호)?|은행|생년월일|직종|공종|직책|직급|직위|부서|입사일자?|사원(?:명|코드|번호)|사번)$/; // 번호와 위아래로 짝지어 적는 것의 제목
const PASS = /^\s*[a-z]{1,2}\s?\d{7,8}\s*$/i; // 여권번호
const isCall = x => isPhone(x) || /^\s*01[016-9]\d{7,8}\s*$/.test(x);
// 자릿수가 다 있는 번호
function whole(kind, value) {
  const { digits, state } = read(value);
  return kind === 'biz' ? digits.length === 10 && !isPhone(value) : digits.length === 13 || state === 'mask' || (kind === 'both' && digits.length === 10 && !isPhone(value));
}
// 자릿수를 틀리게 적은 번호로 보이는 것. 전화번호와, 하이픈이 둘 든 계좌번호는 아니다
function close(kind, value) {
  const n = read(value).digits.length;
  return !isCall(value) && (kind === 'biz' ? n > 7 && n < 13 : n > 10 && n < 16 && (String(value).match(/\d\s?-(?=\s?\d)/g) ?? []).length < 2);
}
// 줄마다 다른 사람인 명단에서 우연히 한 줄 걸러 말을 적은 것인지. 줄마다 이름이 다르고, 번호가 있는 줄과 없는 줄에 같은 칸들이 차 있다
function isSingle(rows, { head, col, kind, until }, at) {
  const numbers = new Set(at);
  const body = rows.map((_, i) => i).filter(i => i > head && i < until && filled(rows[i][col]));
  const words = body.filter(i => !numbers.has(i));
  const name = nameAt(headOf(rows, head), col, kind);
  const names = new Set(body.map(i => flat(rows[i][name])));
  const typeOf = x => (filled(x) ? typeof x : '');
  const kinds = (list, i) => new Set(list.map(x => typeOf(rows[x][i])));
  return name !== undefined && !names.has('') && names.size === body.length
    && words.every(i => /^[^\d@]{1,20}$/.test(rows[i][col]) && !isTitles(rows[i], col))
    && rows[head].every((_, i) => i === col || (Array.from(kinds(at, i)).some(x => kinds(words, i).has(x)) && [typeOf(rows[at[0]][i]), ''].includes(typeOf(rows[head + 1][i]))));
}
function stepOf(rows, { head, col, kind, until }) {
  const at = rows.map((_, i) => i).filter(i => i > head && i < until && filled(rows[i][col]) && whole(kind, rows[i][col]));
  const gaps = at.slice(1).map((x, i) => x - at[i]);
  const sure = x => kind === 'biz' || Boolean(bornOf(read(x).digits)); // 번호 아래에 적은 열세 자리 계좌번호가 아닌지
  const twins = at.slice(0, 200).filter((x, i) => at[i + 1] === x + 1 && sure(rows[x][col]) && sure(rows[x + 1][col]));
  if (twins.length * 4 > Math.min(at.length, 200)) { // 바로 아랫줄에도 번호가 있으면 사람마다 한 줄이다
    return 0;
  }
  const often = Array.from({ length: TALL - 1 }, (_, i) => i + 2).find(n => gaps.length > 1 && gaps.filter(x => x === n).length > gaps.length * 0.6) ?? 0; // 부서마다 소계가 끼면 어긋난다
  const between = step => at.flatMap(x => Array.from({ length: step - 1 }, (_, i) => x - 1 - i)).filter(x => x > head).map(x => rows[x][col]);
  // 제목이 어떻게 적혀 있든, 번호가 두세 줄마다 하나씩 있고 사이에 이름이나 주소, 전화번호가 적혀 있으면 그런 표다. 몇 사람 안 되면 우연일 수 있어 제목도 본다
  const told = [rows[head - 1]?.[col], rows[head + 1]?.[col]].some(x => BELOW.test(flat(x))) || /성명|이름|성함|상호/.test(flat(rows[head]?.[col]));
  const middle = often && (told || gaps.length > 3) ? between(often) : [];
  const others = middle.filter(x => filled(x) && !isNone(x) && !PASS.test(x) && !(told ? whole(kind, x) : whole('both', x) || close(kind, x)));
  if (others.length > middle.length * 0.6 && (told || others.every(isCall) || new Set(others).size > others.length * 0.6)) { // 한 줄 걸러 '개인' 이라고 적은 명단은 그런 표가 아니다
    return often;
  }
  const isLabel = (at) => {
    const cells = rows[at] ?? [];
    const [mine, numbers] = [cells[col], cells.filter(x => typeof x === 'number')];
    const words = cells.filter(x => typeof x === 'string' && x.trim()).length;
    return typeof mine === 'string' && mine.trim() !== '' && !isNone(mine) && !/\d{4}/.test(mine) && words > (numbers.length > 4 ? 0 : 1) && numbers.every(x => Number.isInteger(x) && x > 0 && x < 32); // 일용노무비는 제목 줄에 1~31일이 수로 적혀 있다
  };
  const under = rows[head + 1]?.[col]; // 번호의 바로 아래 칸이 ‘주소’인 명부
  if (!isLabel(head) || (!isLabel(head - 1) && !isLabel(head + 1) && !(typeof under === 'string' && under.trim() && !looks(under) && !isNone(under)))) {
    return 0;
  }
  let [top, end] = [head, head]; // 제목이 몇 줄인지
  while (head - top < TALL && isLabel(top - 1)) {
    top--;
  }
  while (end - head < TALL && isLabel(end + 1)) {
    end++;
  }
  const tall = end - top + 1;
  const step = tall > 1 && tall <= TALL && at.filter(x => (x - head) % tall === 0).length > at.length * 0.6 ? tall : often;
  // 번호와 번호 사이의 줄에는 사원코드나 이름이 적혀 있다. 비어 있으면 번호를 안 적은 줄일 뿐이다
  const rest = step ? between(step) : [];
  return rest.filter(filled).length > rest.length * 0.6 && !isSingle(rows, { head, col, kind, until }, at) ? step : 0;
}
// 그런 표에서 이름이 적힌 자리 → [번호에서 몇 줄 떨어졌는지, 칸]
function nameNear(rows, { head, col, kind }, step) {
  return Array.from({ length: step * 2 - 1 }, (_, i) => i - step + 1).flatMap((by) => {
    const at = nameAt(rows[head + by] ?? [], by ? -1 : col, kind);
    return at === undefined ? [] : [[by, at]];
  }).sort((a, b) => Math.abs(a[1] - col) - Math.abs(b[1] - col) || Math.abs(a[0]) - Math.abs(b[0]))[0];
}
// 제목이 '성명(주민등록번호)' 한 칸뿐이면 이름은 같은 칸의 위나 아래에 있다
function nameUnder(rows, { col, kind, until }, first, step) {
  const at = rows.map((_, i) => i).filter(i => i >= first && i < until && filled(rows[i][col]) && whole(kind, rows[i][col]));
  const by = Array.from({ length: step - 1 }, (_, i) => [-1 - i, i + 1]).flat().find(n => at.filter(i => /^[^\d]{2,20}$/.test(rows[i + n]?.[col] ?? '')).length > at.length * 0.6);
  return by === undefined ? undefined : [by, col];
}

// 표 하나의 번호 칸 → { sheet, col, head, label, kind, name: 이름 칸, rows: [{ at, value, name }] }
const NEAR = { biz: /^\s*\d{3}-\d\d-\d{4}\s*$/, person: /^\s*\d{5,6}-\d{5,8}\s*$/ }; // 하이픈까지 보면 자릿수를 틀리게 적은 그 번호다
function gather(rows, sheet, { head, col, label, kind, until, merges = [] }) {
  const step = head < 0 ? 0 : stepOf(rows, { head, col, kind, until });
  const spots = step ? rows.map((_, i) => i).filter(i => i > head && i < until && filled(rows[i][col]) && whole(kind, rows[i][col])) : [];
  const [by, name] = (step && (nameNear(rows, { head, col, kind }, step) ?? nameUnder(rows, { col, kind, until }, spots[0], step))) || [0, head < 0 ? nameless(rows, 0, col) : nameAt(headOf(rows, head), col, kind) ?? nameless(rows, head + 1, col)];
  const own = at => (name === undefined ? '' : String(rows[at + by]?.[name] ?? '').trim());
  const under = new Set(); // 위 칸과 합쳐서 빈 칸. 번호를 안 적은 것이 아니다
  merges.filter(([, left, , right]) => left <= col && col <= right).forEach(([from, , to]) => {
    for (let at = from + 1; at <= to && at < rows.length; at++) {
      under.add(at);
    }
  });
  const list = [];
  let last = -1;
  // 여러 줄을 쓰는 표에서 다음 번호가 있을 줄. 첫 사람이 번호 대신 말을 적었을 수 있어 첫 번호에서 거꾸로 센다
  let due = step ? spots[0] - Math.floor((spots[0] - head - 1) / step) * step : head;
  const titles = new Map(step ? rows.slice(0, spots[0]).map((x, at) => [flat(x[col]), at]).slice(Math.max(0, head - TALL)).reverse() : []);
  let next = 0;
  const isOff = (at) => { // 소계나 쪽 바꿈으로 줄이 어긋나, 그 줄이 번호의 줄이 아닌지
    while (spots[next] <= at) {
      next++;
    }
    return next < spots.length && (spots[next] - at) % step !== 0;
  };
  for (let at = head + 1; at < until; at++) {
    const value = rows[at][col] ?? '';
    if (!filled(value) && under.has(at)) {
      continue;
    }
    if (step && !(filled(value) && (whole(kind, value) || NEAR[kind]?.test(value)))) {
      if (at === due && flat(value) && titles.has(flat(value))) { // 쪽마다 되풀이한 제목
        due = at + spots[0] - titles.get(flat(value));
        continue;
      }
      if (at !== due || (filled(value) && !isNone(value) && !close(kind, value) && isOff(at))) {
        continue;
      }
    }
    due = at + step;
    const total = rows[at].some((x, i) => i !== col && isTotal(x)) || isTotal(own(at)) || /^\(?\d+\s*[명인건]\)?$/.test(own(at));
    const same = head >= 0 && flat(value) === flat(rows[head][col]) && flat(value); // 쪽마다 되풀이한 제목 줄
    if (!same && (total ? looks(value) : filled(value) || own(at))) {
      list.push({ at, value, name: own(at) });
      looks(value) && (last = list.length);
    }
  }
  // 첫 번호 위의 빈 줄은 두 줄짜리 제목이고, 마지막 번호 아래의 빈 줄은 표 밖의 글이다
  const first = list.findIndex(x => looks(x.value));
  const like = (at, from) => alike(rows, at, from, col) > 0.5; // 같은 표의 줄인지
  const end = list[last - 1]?.at;
  // 두 칸짜리 명단은 이름만 있어도 된다
  const enough = at => (step ? like(at + by, end + by) : rows[at].filter(filled).length > (head >= 0 && rows[head].filter(filled).length === 2 ? 0 : 1)); // 여러 줄을 쓰는 표에서는 번호의 줄에 번호만 있다
  const gap = at => rows.slice(end, at).some(x => !x.some(filled));
  const tail = list.slice(last).filter(x => x.name && name !== undefined && enough(x.at) && (!gap(x.at) || (!filled(x.value) && like(x.at, end) && rows[x.at].filter(filled).length > 1)));
  const top = list.slice(0, Math.max(0, first)).filter(x => filled(x.value) && read(x.value).state !== 'text' ? true : x.name && enough(x.at) && !isName(x.name) && !rows[x.at].some(y => isNumbered(y) && isExact(y)) && (!filled(x.value) || isNone(x.value) || (alike(rows, x.at, list[first].at, col) >= 0.5 && !/하이픈|숫자|자리|입력|기재|필수|선택|형식/.test(x.value))));
  return { sheet, col, head, label, kind, name, rows: first < 0 ? [] : [...top, ...list.slice(first, last), ...tail] };
}

// 주민등록번호의 앞자리와 뒷자리를 두 칸에 나누어 적은 표는 한 칸으로 붙여서 본다. 앞자리의 0 이 사라진 것도 함께 알게 된다
const APART = /주민(?!세)|외국인|거소|[앞뒤뒷](?:자리|번호|\d|여섯|일곱)/; // '주민세' 옆에 일곱 자리 금액이 오는 급여대장이 많다
export function joined(rows) {
  const wide = widest(rows);
  const front = x => (typeof x === 'number' ? x > 100 && x < 1e6 && Number.isInteger(x) : /^\s*\d{6}\s*-?\s*$/.test(x ?? ''));
  const back = x => (typeof x === 'number' ? x >= 1e6 && x < 1e7 && Number.isInteger(x) : /^\s*-?\s*\d(?:\d{6}|[*●xX]{4,6})\s*$/.test(x ?? ''));
  let made = rows;
  const used = usedOf(rows);
  for (let col = 0; col < wide - 1; col++) {
    if (!used.has(col) || !used.has(col + 1)) {
      continue;
    }
    const list = rows.map((x, at) => at).filter(at => front(rows[at][col]) && back(rows[at][col + 1]));
    const dated = list.filter(at => /^\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(String(rows[at][col]).replace(/\D/g, '').padStart(6, '0'))).length > list.length / 2;
    const head = list.length ? [1, 2, 3].map(k => list[0] - k).find(at => at >= 0 && (typeof rows[at][col] === 'string' || typeof rows[at][col + 1] === 'string') && (APART.test(flat(`${rows[at][col] ?? ''}${rows[at][col + 1] ?? ''}`)) || (dated && /등록번호/.test(flat(rows[at][col]))))) : undefined;
    const right = head === undefined ? '' : flat(rows.slice(head, list[0]).map(x => x[col + 1]).find(x => typeof x === 'string' && x.trim()) ?? '');
    if (head === undefined || (right && !/주민(?!세)|거소|등록번호|자리|[뒤뒷]|일곱|성별|^(?:번호|후|나머지|일련번호|[27])$/.test(right))) { // '주민번호 앞자리 | 지급액'
      continue;
    }
    made = made === rows ? rows.map(x => x.slice()) : made;
    for (let at = head; at < rows.length; at++) {
      const [a, b] = [rows[at][col] ?? '', rows[at][col + 1] ?? ''];
      if (at > list[0] && filled(a) && filled(b) && !front(a) && !back(b)) { // 아래에 이어지는 다른 표: '사업자번호 | 상호'
        continue;
      }
      const dash = filled(a) && filled(b) && (front(a) || back(b)) ? `${String(a).replace(/[\s-]/g, '')}-${String(b).replace(/[\s-]/g, '')}` : filled(a) && !filled(b) ? a : b;
      made[at][col] = at < list[0] ? (at === head ? '주민등록번호' : '') : dash;
      made[at][col + 1] = '';
    }
  }
  return threes(made, rows);
}
// 사업자등록번호를 세 칸에 나누어 적은 표: 000 | 12 | 34560. 제목은 세 칸을 합친 것이라 옆의 두 칸이 비어 있다
function threes(made, raw) {
  const isPart = (x, n) => /^\d+$/.test(String(x ?? '').trim()) && (typeof x === 'number' ? String(x).length <= n : x.trim().length === n);
  const fits = (cells, col) => [3, 2, 5].filter((n, i) => isPart(cells[col + i], n)).length;
  let now = made;
  made.forEach((cells, head) => cells.forEach((title, col) => {
    if (typeof title !== 'string' || !title.includes('사업자') || !['biz', 'both'].includes(kindOf(title)) || filled(cells[col + 1]) || filled(cells[col + 2])) {
      return;
    }
    const body = made.slice(head + 1).filter(x => filled(x[col]) && filled(x[col + 1]) && filled(x[col + 2]));
    if (!body.length || body.filter(x => fits(x, col) === 3).length * 2 <= body.length) {
      return;
    }
    now = now === raw ? raw.map(x => x.slice()) : now;
    now.slice(head + 1).filter(x => fits(x, col) > 1 && [0, 1, 2].every(i => /^\s*\d+\s*$/.test(x[col + i]))).forEach((x) => { // 한 칸의 자릿수가 틀린 줄도 붙여서 알린다
      x.splice(col, 3, [3, 2, 5].map((n, i) => String(x[col + i]).trim().padStart(typeof x[col + i] === 'number' ? n : 0, '0')).join('-'), '', '');
    });
  }));
  return now;
}
// 카톡이나 메일로 받은 글: '상호: 별빛상사' / '사업자번호: 000-12-34560'. 말과 번호를 두 칸으로 나누면 양식과 같다
function talked(rows) {
  const lines = rows.map(([x]) => /^\s*([^:：\d]{1,14}?)\s*[:：]\s*(.*)$/.exec(String(x ?? '')));
  return lines.some(x => x && isNumbered(x[1])) && lines.filter(Boolean).length > rows.filter(([x]) => filled(x ?? '')).length * 0.6 ? lines.map((x, at) => (x ? [x[1], x[2]] : rows[at])) : rows;
}

// 제목 바로 오른쪽부터 옆으로 이어진 번호들: '등록번호 | 000-12-34560', '사업자등록번호 | 가 | 나 | 다'
function sidesOf(cells, col) {
  const first = cells.findIndex((x, i) => i > col && filled(x));
  const list = [];
  for (let i = first; i > 0 && i < cells.length && [10, 13].includes(read(cells[i]).digits.length); i++) {
    list.push(i);
  }
  return list;
}
// 양식에서 번호에서 가장 가까운 ‘상호 | 값’의 값(위아래 네 줄 안)
function nameBy(rows, at, kind) {
  const list = [];
  for (let row = Math.max(0, at - 4); row <= Math.min(rows.length - 1, at + 4); row++) {
    rows[row].forEach((x, col) => {
      const value = isName(x) && /^.{1,12}$/.test(flat(x)) ? rows[row][col + 1] : '';
      typeof value === 'string' && value.trim() && !isName(value) && !looks(value) && list.push([Math.abs(row - at) + (SHOP.test(flat(x)) === (kind !== 'person') ? 0 : 100), value.trim()]);
    });
  }
  return list.sort((a, b) => a[0] - b[0])[0]?.[1] ?? '';
}
// 양식에서 번호의 왼쪽에 적힌 말
const beside = (cells, col) => String(cells.slice(0, col).reverse().find(x => typeof x === 'string' && x.trim() && !looks(x)) ?? '').trim();

// 표 위에 적은 글이나 안내 문장: '거래처 사업자등록번호 목록' 아래에 '거래일자 | 상호 | 사업자등록번호' 줄이 따로 있다
function isCaption(rows, at, col) {
  let low = at + 1;
  while (low < rows.length && !filled(rows[low][col] ?? '')) {
    low++;
  }
  const text = rows[low]?.[col];
  if (typeof text !== 'string' || looks(text) || isNone(text)) {
    return false;
  }
  const alone = !rows[at].some((x, i) => i !== col && filled(x));
  return isExact(rows[at][col]) ? alone && isTitle(text) && rows[low].filter(filled).length > 1 : alone || isTitle(text);
}
// 번호 칸의 제목이 적힌 줄들. 한 칸 아래로 표가 둘 이상 이어질 수 있다
function headsOf(rows, col) {
  const list = rows.map((_, at) => at).filter(at => isNumbered(rows[at][col]));
  if (!list.length) {
    return list;
  }
  const marks = new Set(list);
  const top = rows.findIndex((x, at) => looks(x[col] ?? '') && !marks.has(at)); // 첫 번호
  const heads = [];
  list.forEach((at) => {
    if (looks(rows[at][col])) { // 보기 번호를 함께 적은 제목이면 바로 아래에 번호가 있다. '사업자번호(000-12-34560)' 라고 적은 자료와 다르다
      const under = rows.slice(at + 1, at + 4).find(x => filled(x[col] ?? ''))?.[col];
      under !== undefined && looks(under) && !isNumbered(under) && !heads.length && heads.push(at);
    }
    else if (!isCaption(rows, at, col)) {
      const isLater = heads.length > 0 || (top >= 0 && at > top); // 위에 제목이나 번호가 있으면 번호 대신 적은 말일 수 있다
      const isFirst = () => isExact(rows[at][col]) || (!rows[at].slice(0, col).some(x => looks(x)) && (titleOver(rows, at, col, top) < 0 || sidesOf(rows[at], col).length > 0));
      (isLater ? isNew(rows[at], col) || (isExact(rows[at][col]) && sidesOf(rows[at], col).length > 0) : isFirst()) && heads.push(at);
    }
  });
  return heads;
}
// 보기 번호를 함께 적은 긴 물음: '… 주민등록번호를 적어 주세요. (예: 900101-1234567)'. 아래에 번호만 적힌 칸이 이어지면 제목이다
const isAsk = x => typeof x === 'string' && looks(x) && /번호/.test(x) && !looks(bared(x)) && /예\s*[):：]|예시|보기|ex|적어|입력|기재|필수|형식|자리|포함|없이|숫자/i.test(x);

// → { found: 번호 칸들, others: 골라서 볼 칸들, tried: 끝자리만 바꾸어 적은 앞 열두 자리(desk.js 의 probed 에 넘긴다) }
export function columnsOf(sheets, pasted = false) {
  const [found, others] = [[], []];
  const tried = triedIn(sheets);
  const seen = []; // 시트마다 칸을 붙이거나 나눈 다음의 줄
  sheets.forEach(({ rows: raw, state, merges }, sheet) => {
    if (state && state !== 'visible') {
      return;
    }
    const rows = pasted && widest(raw) === 1 ? talked(raw) : joined(raw);
    seen[sheet] = rows;
    const wide = widest(rows);
    rows.forEach((cells, at) => cells.forEach((x, col) => typeof x === 'string' && x.length < 30 && x.includes('등') && flat(x) === '등록번호' && sidesOf(cells, col).forEach((side) => {
      const kind = guess([cells[side]], false, tried);
      kind && found.push({ sheet, col: side, head: -1, label: x.trim(), kind, name: undefined, rows: [{ at, value: cells[side], name: '' }] });
    })));
    const used = usedOf(rows);
    // 바로 아래에 번호가 있는 제목 줄들
    const titles = rows.map((_, at) => at).filter(at => rows[at].some((y, c) => isNumbered(y) && isNew(rows[at], c) && rows.slice(at + 1, at + 4).some(x => looks(x[c] ?? ''))) && !rows[at].some(y => looks(isNumbered(y) ? bared(y) : y)));
    for (let col = 0; col < wide; col++) {
      if (!used.has(col)) {
        continue;
      }
      const heads = headsOf(rows, col);
      let any = false;
      heads.forEach((head, i) => {
        if (i && flat(rows[head][col]) === flat(rows[heads[i - 1]][col]) && any) {
          return; // 쪽마다 되풀이한 제목
        }
        const sides = sidesOf(rows[head], col);
        if (sides.length) {
          sides.forEach(side => found.push({ sheet, col: side, head: -1, label: String(rows[head][col]).trim(), kind: kindOf(rows[head][col]), name: undefined, rows: [{ at: head, value: rows[head][side], name: '' }] }));
          return;
        }
        const last = heads.find((x, k) => k > i && flat(rows[x][col]) !== flat(rows[head][col])) ?? rows.length;
        // 아래에 다른 번호 표가 시작되면 거기서 끝난다: 번호가 하나도 없는 제목 줄이고, 바로 아래에 번호가 있다
        const apart = titles.find(at => at > head && at < last && flat(rows[at][col]) !== flat(rows[head][col]) && rows.slice(head + 1, at).some(x => looks(x[col] ?? '')));
        const next = apart ?? last;
        // 아래에 다른 표가 이어지면 거기서 끊는다: '성명 | 휴대폰'
        const other = rows.findIndex((cells, x) => x > head + 1 && x < next && typeof cells[col] === 'string' && kindOf(cells[col]) === 'no' && cells.some((y, c) => c !== col && /^(?:성명|이름|상호명?|업체명?|거래처명?|회사명?|예금주|담당자명?|직원명?|사원명?|고객명?|번호|no|순번)$/.test(flat(y))));
        const one = gather(rows, sheet, { head, col, label: String(rows[head][col]).trim(), kind: kindOf(rows[head][col]), until: other < 0 ? next : other, merges });
        if (one.rows.length) {
          any = true;
          found.push(one);
          return;
        }
        // 제목 오른쪽에 번호가 적힌 양식: '등록번호 | 123-45-67890'
        const side = rows[head].findIndex((x, c) => c > col && filled(x));
        const size = side > 0 && !isCall(rows[head][side]) ? read(rows[head][side]).digits.length : 0;
        size > EIGHT && size < 16 && found.push({ sheet, col: side, head: -1, label: String(rows[head][col]).trim(), kind: one.kind, name: undefined, rows: [{ at: head, value: rows[head][side], name: '' }] });
      });
      if (any) {
        continue;
      }
      // 제목으로 모르는 칸
      const asked = rows.findIndex(x => looks(x[col] ?? '') && !isAsk(x[col]));
      const first = asked < 0 ? rows.findIndex(x => looks(x[col] ?? '')) : asked;
      if (first < 0 || found.some(x => x.sheet === sheet && x.col === col)) {
        continue;
      }
      const above = rows.slice(0, first).map((x, at) => at).filter(at => filled(rows[at][col])).pop() ?? -1; // 번호가 드문 칸은 제목이 첫 번호에서 멀다
      const over = above < 0 ? -1 : titleOver(rows, above, col, first);
      const up = over < 0 ? above : over;
      const titled = up >= 0 && typeof rows[up][col] === 'string' && /번호|no$|(?:사업자|등록증|외국인|주민)$/.test(flat(rows[up][col]));
      const head = titled || first - up < 4 ? up : -1;
      const label = head < 0 ? '' : String(rows[head][col] ?? '').trim();
      const isTalk = x => typeof x === 'string' && filled(x) && !/\p{N}/u.test(x);
      const quiet = (list, of) => (titled ? list.filter(x => !isTalk(of(x))) : list); // '번호' 칸에 번호 대신 적은 말이 많아도 번호 칸이다
      const kind = kindOf(label) === 'no' ? '' : guess(quiet(rows.slice(first).map(x => x[col] ?? ''), x => x), head < 0 && (wide === 1 || (pasted && rows.length < 3)), tried);
      const one = gather(rows, sheet, { head: head < 0 ? first - 1 : head, col, label, kind, until: rows.length, merges });
      const numbers = one.rows.filter(x => looks(x.value));
      const most = quiet(one.rows, x => x.value).length / 2;
      if (kind && numbers.length < 3 && head < 0 && wide > 1 && !pasted) { // 표가 아니라 양식에 하나씩 적힌 번호: '등록번호 | 123-45-67890 | 상호 | …'
        numbers.forEach(x => found.push({ ...one, head: -1, name: undefined, label: beside(rows[x.at], col), rows: [{ ...x, name: '' }] }));
      }
      else if (kind) {
        ((titled && numbers.length > 2) || numbers.length >= most) && found.push({ ...one, head: head < 0 ? -1 : head });
      }
      else if ((kindOf(label) !== 'no' || rows.filter(x => /^\s*(?:\d{3}-\d{2}-\d{5}|\d{6}-\d{7})\s*$/.test(x[col])).length > 2) && numbers.filter(x => [9, 10, 11, 12, 13].includes(read(x.value).digits.length)).length >= most) {
        others.push({ ...one, head: head < 0 ? -1 : head });
      }
    }
  });
  const piled = [];
  found.filter(x => x.rows.length).forEach((x) => {
    const single = x.head < 0 && x.rows.length === 1;
    const same = single && piled.find(y => y.single && y.sheet === x.sheet && y.col === x.col && y.kind === x.kind && y.label === x.label);
    const alone = single && !found.some(y => y !== x && y.sheet === x.sheet && y.rows.some(z => z.at === x.rows[0].at));
    const near = alone && x.name === undefined ? nameBy(seen[x.sheet], x.rows[0].at, x.kind) : '';
    const rows = near ? [{ ...x.rows[0], name: near }] : x.rows;
    same ? same.rows.push(...rows) : piled.push({ ...x, single, rows: rows.slice() });
  });
  piled.forEach(x => x.rows.sort((a, b) => a.at - b.at));
  // 두 번호 칸 가운데 하나만 적는 표(주민등록번호 | 외국인등록번호)와, 법인이 아닌 곳의 법인등록번호는 비어 있어도 빠진 것이 아니다
  const has = new Map(piled.map(x => [x, new Map(x.rows.filter(y => looks(y.value)).map(y => [y.at, y.value]))]));
  piled.forEach((x) => {
    const near = piled.filter(y => y !== x && y.sheet === x.sheet && y.head === x.head && x.head >= 0);
    const either = near.filter(y => Array.from(has.get(y).keys()).filter(at => has.get(x).has(at)).length * 10 <= Math.min(has.get(x).size, has.get(y).size));
    const shops = x.kind === 'firm' ? near.filter(y => y.kind === 'biz') : [];
    x.rows = x.rows.filter(({ at, value }) => filled(value) || !(either.some(y => has.get(y).has(at)) || shops.some(y => has.get(y).has(at) && !sortOf(read(has.get(y).get(at)).digits).includes('법인'))));
  });
  return { found: piled.map(({ single: _, ...x }) => x), others, tried };
}
