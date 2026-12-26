// 파일에서 번호가 든 칸을 찾는다. 제목을 먼저 보고, 제목으로 모르면 든 것의 생김새로 안다
import { numberIn } from './cell.js';
import { likeFirm } from './desk.js';
import { bornOf, obeys } from './rule.js';

export const flat = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[\s*:;·ㆍ.,_'"`~\-/|()[\]{}<>【】※☆★①-⑳]+/g, '');
const NOT = /(?:명|명칭|상호|구분|유형|여부|주소|소재지|상태|종류|대표|대표자|성명|이름|전화|연락처|일|일자|일시|날짜|시각|시간|과세|메일|이메일|앞자리|뒷자리|코드|인원|수)$/;
const HINT = /[([<【][^()[\]<>【】]*(?:필수|선택|옵션|하이픈|숫자|제외|포함|없이|입력|예\)?\s*[:)]|\d)[^()[\]<>【】]*[)\]>】]/g; // 제목에 덧붙인 말: (필수), ('-' 없이 숫자만), (예: 000-00-00000)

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
const NAME = /성명|이름|상호|업체|거래처|회사|법인명|고객|소득자|근로자|근무자|직원|사원|기부자|후원자|회원|조합원|사업자명|공급받는자|대표|교인|강사|신청인|신청자|가입자|대상자|수급자|입주자|계약자|예금주|매장|가맹점|사업장|협력사|매입처|매출처|납품처|공급처|기관|단체|지점|원생|원아|학생|아동|성함|임차인|임대인|기사|name|company/;
const SHOP = /상호|업체|거래처|회사|법인명|사업자명|공급받는자|매장|가맹점|사업장|협력사|매입처|매출처|납품처|공급처|기관|단체|지점|company/; // 사업자등록번호 옆에서는 대표자보다 상호를 적는다
const isName = label => NAME.test(flat(label)) && !/번호|코드|주소|소재지|전화|연락처|구분|유형|등급|분류|그룹|종류|담당|관계|은행|계좌|카드|직위|직급|일자|날짜|메일|금액|사업자등록|여부/.test(flat(label));
const isTotal = text => typeof text === 'string' && text.length < 30 && (/^(?:.{0,10}(?:합계|총계|소계|누계|월계|총인원)(?:\d+[명인건곳개])?|계|합|total|subtotal|이하여백|끝|(?:총|이상)\d+[명인건곳개])$/.test(flat(text)) || /^\S.{0,10}\s계$/.test(text.trim()));

const filled = x => x !== '' && x !== undefined;
const widest = rows => rows.reduce((n, x) => Math.max(n, x.length), 0); // 줄이 십만이 넘으면 Math.max(...) 는 넘친다
// 번호 대신 적은 말. '하이픈 없이' 같은 안내나 '발급일자' 같은 둘째 제목 줄과 다르다
const NONE = /^[\s([]*(?:(?:해당\s*(?:사항\s*)?)?없음|미(?:제출|등록|발급|확인|정|기재|수취|회신|입력)|(?:확인|발급|등록|신청|제출|진행)\s*(?:중|예정|필요|요망|불가|안\s*됨)|추후\s*[가-힣]{0,6}|예정|모름|보류|폐업|휴업|누락|대기|무|x|n\/?a)(?![가-힣a-z])/i;
const isNone = x => typeof x === 'string' && (NONE.test(x) || /^[-.\s]+$/.test(x));
// 무엇이든 적힌 칸의 번호들. 멀리 떨어진 칸에 빈칸 하나만 있어도 만 칸이 넘는 시트가 된다
function usedOf(rows) {
  const used = new Set();
  rows.forEach(cells => cells.forEach((x, i) => filled(x) && used.add(i)));
  return used;
}
const EIGHT = 8; // 숫자가 이보다 적으면 번호로 보지 않는다
const read = value => numberIn(value);
function looks(value) {
  const { digits, state } = read(value);
  return digits.length >= EIGHT || state === 'mask' || state === 'lost' || state === 'many';
}

// 제목으로 모르는 칸. 든 것의 모양과 검사 숫자로 안다
export function guess(values, few = false) {
  const all = values.filter(filled).slice(0, 400).map(x => ({ text: typeof x === 'number' ? '' : String(x).trim(), ...read(x) })).filter(x => x.state !== 'blank');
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
  const part = test => list.filter(x => test(x.digits)).length / Math.max(1, list.length);
  const [dated, right, firm] = [part(x => Boolean(bornOf(x))), part(x => Boolean(bornOf(x)) && (obeys('person', x) || bornOf(x) > '2020-10')), part(x => obeys('firm', x) && (likeFirm(x) || /[09]/.test(x[6])))]; // 틀리게 적은 주민등록번호 열에 하나는 우연히 법인 규칙에 맞는다
  const hyphen = share(x => /^\d{6}-\d{7}$/.test(x.text)) >= 0.5;
  return firm >= 0.5 && firm > right ? 'firm' : dated >= 0.8 && (right >= 0.4 || hyphen || few) ? 'person' : '';
}

// 이름이 든 칸. 같은 줄의 제목 가운데 번호의 종류에 맞고 가장 가까운 것
function nameAt(rows, head, col, kind) {
  const cells = rows[head] ?? [];
  const fits = i => (kind === 'both' ? 0 : Number(SHOP.test(flat(cells[i])) !== (kind !== 'person')));
  let list = cells.map((x, i) => i).filter(i => i !== col && isName(cells[i]));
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

// 한 사람이 두세 줄을 쓰는 표. 사원코드, 사원명, 주민등록번호를 한 칸에 위아래로 적는다 → 몇 줄마다 번호가 있는지. 보통 표면 0
const TALL = 5;
function stepOf(rows, { head, col, kind, until }) {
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
  const whole = ({ digits, state }) => (kind === 'biz' ? digits.length === 10 : digits.length === 13 || state === 'mask' || (kind === 'both' && digits.length === 10));
  const at = rows.map((_, i) => i).filter(i => i > head && i < until && filled(rows[i][col]) && whole(read(rows[i][col])));
  let [top, end] = [head, head]; // 제목이 몇 줄인지
  while (head - top < TALL && isLabel(top - 1)) {
    top--;
  }
  while (end - head < TALL && isLabel(end + 1)) {
    end++;
  }
  const tall = end - top + 1;
  const gaps = at.slice(1).map((x, i) => x - at[i]);
  const step = tall > 1 && tall <= TALL && at.filter(x => (x - head) % tall === 0).length > at.length * 0.6
    ? tall
    : Array.from({ length: TALL - 1 }, (_, i) => i + 2).find(n => gaps.length > 1 && gaps.filter(x => x === n).length > gaps.length * 0.6) ?? 0; // 부서마다 소계가 끼면 어긋난다
  // 번호와 번호 사이의 줄에는 사원코드나 이름이 적혀 있다. 비어 있으면 번호를 안 적은 줄일 뿐이다
  const between = step ? at.flatMap(x => Array.from({ length: step - 1 }, (_, i) => x - 1 - i)).filter(x => x > head) : [];
  return between.filter(x => filled(rows[x][col])).length > between.length * 0.6 ? step : 0;
}
// 그런 표에서 이름이 적힌 자리 → [번호에서 몇 줄 떨어졌는지, 칸]
function nameNear(rows, { head, col, kind }, step) {
  return Array.from({ length: step * 2 - 1 }, (_, i) => i - step + 1).flatMap((by) => {
    const at = nameAt(rows, head + by, by ? -1 : col, kind);
    return at === undefined ? [] : [[by, at]];
  }).sort((a, b) => Math.abs(a[1] - col) - Math.abs(b[1] - col) || Math.abs(a[0]) - Math.abs(b[0]))[0];
}

// 표 하나의 번호 칸 → { sheet, col, head, label, kind, name: 이름 칸, rows: [{ at, value, name }] }
function gather(rows, sheet, { head, col, label, kind, until }) {
  const step = head < 0 ? 0 : stepOf(rows, { head, col, kind, until });
  const [by, name] = (step && nameNear(rows, { head, col, kind }, step)) || [0, head < 0 ? nameless(rows, 0, col) : nameAt(rows, head, col, kind) ?? nameless(rows, head + 1, col)];
  const own = at => (name === undefined ? '' : String(rows[at + by]?.[name] ?? '').trim());
  const list = [];
  let last = -1;
  let due = head + step; // 다음 번호가 있을 줄
  for (let at = head + 1; at < until; at++) {
    const value = rows[at][col] ?? '';
    if (step && !(filled(value) && looks(value)) && (at !== due || read(value).state === 'text')) {
      continue;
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
  // 번호가 있는 줄과 같은 표의 줄인지: 다른 칸의 수와 글이 반 넘게 같다. 두 칸짜리 명단은 이름만 있어도 된다
  const like = (at, from) => {
    const keys = (rows[from] ?? []).map((x, i) => i).filter(i => i !== col && filled(rows[from][i]));
    return keys.filter(i => filled(rows[at][i]) && typeof rows[at][i] === typeof rows[from][i]).length * 2 > keys.length;
  };
  const enough = at => rows[at].filter(filled).length > (head >= 0 && rows[head].filter(filled).length === 2 ? 0 : 1);
  const end = list[last - 1]?.at;
  const gap = at => rows.slice(end, at).some(x => !x.some(filled));
  const tail = list.slice(last).filter(x => x.name && name !== undefined && enough(x.at) && (!gap(x.at) || (!filled(x.value) && like(x.at, end) && rows[x.at].filter(filled).length > 1)));
  const top = list.slice(0, first).filter(x => filled(x.value) && read(x.value).state !== 'text' ? true : x.name && enough(x.at) && !isName(x.name) && !rows[x.at].some(y => kindOf(y) && kindOf(y) !== 'no') && (!filled(x.value) || isNone(x.value)));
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
      const dash = filled(a) && filled(b) && (front(a) || back(b)) ? `${String(a).replace(/[\s-]/g, '')}-${String(b).replace(/[\s-]/g, '')}` : filled(a) && !filled(b) ? a : b;
      made[at][col] = at < list[0] ? (at === head ? '주민등록번호' : '') : dash;
      made[at][col + 1] = '';
    }
  }
  return made;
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

export function columnsOf(sheets, pasted = false) {
  const [found, others] = [[], []];
  const mayBe = x => typeof x === 'string' && x.length <= 60 && /[업민외거법]|bi|bu|re|rrn|ssn/i.test(x) && !/\d{5}/.test(x); // 큰 파일에서 칸마다 부른다. 제목일 수 없는 것은 먼저 거른다
  sheets.forEach(({ rows: raw, state }, sheet) => {
    if (state && state !== 'visible') {
      return;
    }
    const rows = joined(raw);
    const wide = widest(rows);
    rows.forEach((cells, at) => cells.forEach((x, col) => typeof x === 'string' && x.length < 30 && x.includes('등') && flat(x) === '등록번호' && sidesOf(cells, col).forEach((side) => {
      const kind = guess([cells[side]]);
      kind && found.push({ sheet, col: side, head: -1, label: x.trim(), kind, name: undefined, rows: [{ at, value: cells[side], name: '' }] });
    })));
    const used = usedOf(rows);
    // 바로 아래에 번호가 있는 제목 줄들
    const titles = rows.map((x, at) => at).filter(at => rows[at].some((y, c) => mayBe(y) && !['', 'no'].includes(kindOf(y)) && rows.slice(at + 1, at + 4).some(x => looks(x[c] ?? ''))) && !rows[at].some(y => looks(y)));
    for (let col = 0; col < wide; col++) {
      if (!used.has(col)) {
        continue;
      }
      // 제목 칸들. 한 칸 아래로 표가 둘 이상 이어질 수 있다
      const heads = rows.map((x, at) => at).filter(at => mayBe(rows[at][col]) && !['', 'no'].includes(kindOf(rows[at][col])));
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
        const one = gather(rows, sheet, { head, col, label: String(rows[head][col]).trim(), kind: kindOf(rows[head][col]), until: other < 0 ? next : other });
        if (one.rows.length) {
          any = true;
          found.push(one);
          return;
        }
        // 제목 오른쪽에 번호가 적힌 양식: '등록번호 | 123-45-67890'
        const side = rows[head].findIndex((x, c) => c > col && filled(x));
        side > 0 && looks(rows[head][side]) && found.push({ sheet, col: side, head: -1, label: String(rows[head][col]).trim(), kind: one.kind, name: undefined, rows: [{ at: head, value: rows[head][side], name: '' }] });
      });
      if (any) {
        continue;
      }
      // 제목으로 모르는 칸
      const first = rows.findIndex(x => looks(x[col] ?? ''));
      if (first < 0 || found.some(x => x.sheet === sheet && x.col === col)) {
        continue;
      }
      const up = rows.slice(0, first).map((x, at) => at).filter(at => filled(rows[at][col])).pop() ?? -1; // 번호가 드문 칸은 제목이 첫 번호에서 멀다
      const titled = up >= 0 && typeof rows[up][col] === 'string' && /번호|no$|(?:사업자|등록증|외국인|주민)$/.test(flat(rows[up][col]));
      const head = titled || first - up < 4 ? up : -1;
      const label = head < 0 ? '' : String(rows[head][col]).trim();
      const kind = kindOf(label) === 'no' ? '' : guess(rows.slice(first).map(x => x[col] ?? ''), head < 0 && (wide === 1 || (pasted && rows.length < 3)));
      const one = gather(rows, sheet, { head: head < 0 ? first - 1 : head, col, label, kind, until: rows.length });
      const numbers = one.rows.filter(x => looks(x.value));
      if (kind && numbers.length < 3 && head < 0 && wide > 1 && !pasted) { // 표가 아니라 양식에 하나씩 적힌 번호: '등록번호 | 123-45-67890 | 상호 | …'
        numbers.forEach(x => found.push({ ...one, head: -1, name: undefined, label: beside(rows[x.at], col), rows: [{ ...x, name: '' }] }));
      }
      else if (kind) {
        ((titled && numbers.length > 2) || numbers.length * 2 >= one.rows.length) && found.push({ ...one, head: head < 0 ? -1 : head });
      }
      else if ((kindOf(label) !== 'no' || rows.filter(x => /^\s*(?:\d{3}-\d{2}-\d{5}|\d{6}-\d{7})\s*$/.test(x[col])).length > 2) && numbers.filter(x => [9, 10, 11, 12, 13].includes(read(x.value).digits.length)).length * 2 >= one.rows.length) {
        others.push({ ...one, head: head < 0 ? -1 : head });
      }
    }
  });
  const piled = [];
  found.filter(x => x.rows.length).forEach((x) => {
    const single = x.head < 0 && x.rows.length === 1;
    const same = single && piled.find(y => y.single && y.sheet === x.sheet && y.col === x.col && y.kind === x.kind && y.label === x.label);
    const alone = single && !found.some(y => y !== x && y.sheet === x.sheet && y.rows.some(z => z.at === x.rows[0].at));
    const near = alone && x.name === undefined ? nameBy(sheets[x.sheet].rows, x.rows[0].at, x.kind) : '';
    const rows = near ? [{ ...x.rows[0], name: near }] : x.rows;
    same ? same.rows.push(...rows) : piled.push({ ...x, single, rows: rows.slice() });
  });
  piled.forEach(x => x.rows.sort((a, b) => a.at - b.at));
  return { found: piled.map(({ single: _, ...x }) => x), others };
}
