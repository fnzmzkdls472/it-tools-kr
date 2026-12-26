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
  const x = flat(label.replace(HINT, '')).replace(/필수(?:입력|항목)?$/, '');
  if (!x || x.length > 30) {
    return '';
  }
  if (/전화|연락처|휴대|핸드폰|팩스|계좌|송장|바코드|상품|품번|품목|주문|카드|우편|금액|종사업장|내외국인/.test(x) || NOT.test(x)) {
    return 'no';
  }
  const biz = /사업자|bizno|businessno|businessnumber|businessregistration/.test(x);
  const person = /주민|외국인|거소|residentno|residentnumber|^rrn$|^ssn$/.test(x);
  const firm = /법인/.test(x) && /번호|no/.test(x);
  return biz && (person || firm) ? 'both' : firm && person ? 'both' : biz ? 'biz' : person ? 'person' : firm ? 'firm' : '';
}
const NAME = /성명|이름|상호|업체|거래처|회사|법인명|고객|소득자|근로자|근무자|직원|사원|기부자|후원자|회원|조합원|사업자명|공급받는자|대표|교인|강사|신청인|신청자|가입자|대상자|수급자|입주자|계약자|예금주|name|company/;
const SHOP = /상호|업체|거래처|회사|법인명|사업자명|공급받는자|company/; // 사업자등록번호 옆에서는 대표자보다 상호를 적는다
const isName = label => NAME.test(flat(label)) && !/번호|코드|주소|전화|연락처|구분|일자|날짜|메일|금액|사업자등록|여부/.test(flat(label));
const isTotal = text => typeof text === 'string' && text.length < 12 && /[계합인]/.test(text) && /^(?:합계|총계|소계|계|총합계|누계|총인원|합)$/.test(flat(text));

const filled = x => x !== '' && x !== undefined;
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
  const list = cells.map((x, i) => i).filter(i => i !== col && isName(cells[i]));
  return list.sort((a, b) => fits(a) - fits(b) || (a > col) - (b > col) || Math.abs(a - col) - Math.abs(b - col))[0];
}
function nameless(rows, from, col) { // 제목이 없는 명단. 글이 가장 많이 든 가까운 칸
  const some = rows.slice(from, from + 60);
  const wide = Math.max(0, ...some.map(x => x.length));
  const words = i => some.filter(x => /[가-힣a-z]{2}/i.test(String(x[i] ?? '')) && String(x[i]).length < 30).length;
  return Array.from({ length: wide }, (_, i) => i).filter(i => i !== col && words(i) > some.length * 0.6).sort((a, b) => (a > col) - (b > col) || Math.abs(a - col) - Math.abs(b - col))[0];
}

// 번호 대신 적은 말. '하이픈 없이' 같은 안내나 '발급일자' 같은 둘째 제목 줄과 다르다
const STAND = /^\s*\(?(?:[-.\s]+|(?:해당\s*(?:사항\s*)?)?없음|미(?:등록|발급|제출|정|확인|기재|입력)|(?:확인|신청|발급|등록)\s*(?:중|예정|필요|요망|불가|안\s*됨)|추후\s*\S{0,6}|모름|보류|폐업|휴업|누락|대기)\)?\s*$/;
// 한 사람이 두세 줄을 쓰는 표. 사원코드, 사원명, 주민등록번호를 한 칸에 위아래로 적는다 → 몇 줄마다 번호가 있는지. 보통 표면 0
const TALL = 5;
function stepOf(rows, { head, col, kind, until }) {
  const isLabel = at => typeof rows[at]?.[col] === 'string' && rows[at][col].trim() !== '' && !STAND.test(rows[at][col]) && !/\d{4}/.test(rows[at][col]) && rows[at].filter(x => typeof x === 'string' && x.trim()).length > 2 && !rows[at].some(x => typeof x === 'number');
  if (!isLabel(head) || (!isLabel(head - 1) && !isLabel(head + 1))) {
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
  const step = tall <= TALL && at.filter(x => (x - head) % tall === 0).length > at.length * 0.6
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
    if (!same && (filled(value) || (own(at) && !total))) {
      list.push({ at, value, name: own(at) });
      looks(value) && (last = list.length);
    }
  }
  // 첫 번호 위의 빈 줄은 두 줄짜리 제목이고, 마지막 번호 아래의 빈 줄은 표 밖의 글이다
  const first = list.findIndex(x => looks(x.value));
  const tail = list.slice(last).filter(x => x.name && name !== undefined && rows[x.at].filter(filled).length > 1);
  const top = list.slice(0, first).filter(x => filled(x.value) && !(x.name && STAND.test(x.value)) ? read(x.value).state !== 'text' : rows[x.at].filter(filled).length > 1 && !isName(x.name) && !rows[x.at].some(y => kindOf(y) && kindOf(y) !== 'no'));
  return { sheet, col, head, label, kind, name, rows: first < 0 ? [] : [...top, ...list.slice(first, last), ...tail] };
}

// 주민등록번호의 앞자리와 뒷자리를 두 칸에 나누어 적은 표는 한 칸으로 붙여서 본다. 앞자리의 0 이 사라진 것도 함께 알게 된다
const APART = /주민(?!세)|외국인|거소|[앞뒤뒷](?:자리|번호|\d|여섯|일곱)/; // '주민세' 옆에 일곱 자리 금액이 오는 급여대장이 많다
export function joined(rows) {
  const wide = rows.reduce((n, x) => Math.max(n, x.length), 0);
  const front = x => (typeof x === 'number' ? x > 100 && x < 1e6 && Number.isInteger(x) : /^\s*\d{6}\s*-?\s*$/.test(x ?? ''));
  const back = x => (typeof x === 'number' ? x >= 1e6 && x < 1e7 && Number.isInteger(x) : /^\s*-?\s*\d(?:\d{6}|[*●xX]{4,6})\s*$/.test(x ?? ''));
  let made = rows;
  for (let col = 0; col < wide - 1; col++) {
    const list = rows.map((x, at) => at).filter(at => front(rows[at][col]) && back(rows[at][col + 1]));
    const dated = list.filter(at => /^\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(String(rows[at][col]).replace(/\D/g, '').padStart(6, '0'))).length > list.length / 2;
    const head = list.length ? [1, 2, 3].map(k => list[0] - k).find(at => at >= 0 && (typeof rows[at][col] === 'string' || typeof rows[at][col + 1] === 'string') && (APART.test(flat(`${rows[at][col] ?? ''}${rows[at][col + 1] ?? ''}`)) || (dated && /등록번호/.test(flat(rows[at][col]))))) : undefined;
    if (head === undefined) {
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
    const wide = rows.reduce((n, x) => Math.max(n, x.length), 0);
    for (let col = 0; col < wide; col++) {
      // 제목 칸들. 한 칸 아래로 표가 둘 이상 이어질 수 있다
      const heads = rows.map((x, at) => at).filter(at => mayBe(rows[at][col]) && !['', 'no'].includes(kindOf(rows[at][col])));
      let any = false;
      heads.forEach((head, i) => {
        if (i && flat(rows[head][col]) === flat(rows[heads[i - 1]][col]) && any) {
          return; // 쪽마다 되풀이한 제목
        }
        const next = heads.find((x, k) => k > i && flat(rows[x][col]) !== flat(rows[head][col])) ?? rows.length;
        const one = gather(rows, sheet, { head, col, label: String(rows[head][col]).trim(), kind: kindOf(rows[head][col]), until: next });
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
      const head = [1, 2, 3].map(k => first - k).find(at => at >= 0 && filled(rows[at][col]) && !looks(rows[at][col])) ?? -1;
      const label = head < 0 ? '' : String(rows[head][col]).trim();
      const kind = kindOf(label) === 'no' ? '' : guess(rows.slice(first).map(x => x[col] ?? ''), head < 0 && (wide === 1 || (pasted && rows.length < 3)));
      const one = gather(rows, sheet, { head: head < 0 ? first - 1 : head, col, label, kind, until: rows.length });
      const numbers = one.rows.filter(x => looks(x.value));
      if (kind && numbers.length < 3 && head < 0 && wide > 1 && !pasted) { // 표가 아니라 양식에 하나씩 적힌 번호: '등록번호 | 123-45-67890 | 상호 | …'
        numbers.forEach(x => found.push({ ...one, head: -1, name: undefined, label: beside(rows[x.at], col), rows: [{ ...x, name: '' }] }));
      }
      else if (kind) {
        numbers.length * 2 >= one.rows.length && found.push({ ...one, head: head < 0 ? -1 : head });
      }
      else if (kindOf(label) !== 'no' && numbers.filter(x => [9, 10, 11, 12, 13].includes(read(x.value).digits.length)).length * 2 >= one.rows.length) {
        others.push({ ...one, head: head < 0 ? -1 : head });
      }
    }
  });
  return { found: found.filter(x => x.rows.length), others };
}
