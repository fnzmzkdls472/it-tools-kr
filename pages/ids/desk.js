// 번호 칸 하나를 줄마다 본다. 규칙에 맞는지, 같은 번호가 또 있는지, 이름과 번호가 엇갈리는지
import { frontless, isThree, numberIn, shape } from './cell.js';
import { FREE, bornOf, isForeign, judge, obeys } from './rule.js';

// 열세 자리가 사람 것인지 회사 것인지. 법인등록번호는 등기소 넷(11xx~28xx), 법인의 종류 둘(11~15, 21~24)로 시작해서 110111 처럼 날짜로 읽히는 것이 많다
// 그 뒤의 차례가 십만을 넘어 일곱째 숫자가 1~8 이 되는 것은 주식회사(11)로 본다. 다른 종류까지 그렇게 보면 2011년 뒤에 태어난 아이의 번호와 헷갈린다
export const likeFirm = digits => /^(?:1[1-9]|2[0-8])\d\d(?:11|(?:1[2-5]|2[1-4])(?![1-8]))/.test(digits);
const isOdd = (born, digits) => /[09]/.test(digits[6]) || (likeFirm(digits) && (!born || born < FREE)); // 사람의 번호로 보기 어려운 것. 날짜가 없다고 회사 번호로 보면, 달이나 날을 잘못 적은 주민등록번호 열에 하나가 맞는 번호가 된다
function thirteen(digits) {
  const born = bornOf(digits);
  if (born >= '1900' && (born >= FREE || obeys('person', digits))) {
    return 'person';
  }
  return obeys('firm', digits) ? (isOdd(born, digits) ? 'firm' : 'person') : /[09]/.test(digits[6]) ? 'firm' : 'person';
}

// 둘이 섞인 칸('주민(사업자)등록번호')에서는 자릿수로 안다. three: 000-12-34560 처럼 나누어 적었는지
function meant(kind, digits, three) {
  if (kind !== 'both') {
    return kind;
  }
  if (digits.length <= 10) {
    const full = digits.padStart(13, '0');
    return digits.length === 10 && !three && !obeys('biz', digits) && /[34]/.test(full[6]) && bornOf(full) && obeys('person', full) ? 'person' : 'biz';
  }
  return digits.length === 13 ? thirteen(digits) : 'person';
}
// 다른 종류의 번호를 적은 것. 틀렸다고 하기 전에 그것부터 알린다
function other(kind, digits) {
  if (kind === 'person' && digits.length === 10 && obeys('biz', digits) && digits[0] !== '0') {
    return 'biz';
  }
  if (kind === 'biz' && digits.length === 13) {
    return thirteen(digits);
  }
  if (kind === 'person' && digits.length === 13) {
    return obeys('firm', digits) && thirteen(digits) === 'firm' ? 'firm' : '';
  }
  return kind !== 'firm' ? '' : digits.length === 10 && obeys('biz', digits) ? 'biz' : digits.length === 13 && obeys('person', digits) && !isOdd(bornOf(digits), digits) ? 'person' : '';
}

// 앞자리와 뒷자리가 나뉘어 있어 0 이 빠진 것이 분명한 번호. 0 을 넣고 본다
function filled(full, today) {
  const seen = judge('person', full, today);
  return { ...seen, full, state: ['ok', 'free'].includes(seen.state) ? 'zero' : seen.state };
}

const WHOLE = new Set(['ok', 'free', 'check', 'zero']); // 자릿수가 다 있는 번호
export const plain = name => name.normalize('NFKC').replace(/주식회사|유한회사|\(주\)|\(유\)|㈜|[\s().,'"·]/g, '').toLowerCase();

// column: find.js 가 찾은 칸. kind: 사람이 바꾸어 고른 종류
// → [{ at, name, text, digits, kind, state, foreign, full?, born?, sort?, letters?, other? }]
export function linesOf({ rows, kind: first }, today, kind = first) {
  return rows.map(({ at, value, name }) => {
    const { digits, state, letters } = numberIn(value);
    const text = typeof value === 'number' ? String(value) : String(value).trim();
    if (state && state !== 'letter') {
      return { at, name, text, digits: '', kind: kind === 'both' ? 'biz' : kind, state };
    }
    const three = digits.length === 10 && isThree(value);
    const own = meant(kind, digits, three);
    const put = own === 'person' ? frontless(value) : '';
    const full = /^.{6}[3478]/.test(put) && bornOf(put) ? put : ''; // 0 으로 시작하는 것은 2000년부터 2009년까지 태어난 분뿐이다
    const seen = full ? filled(full, today) : own === 'person' && three ? { state: 'short' } : judge(own, digits, today); // 사업자등록번호에 0 셋을 붙여 없던 주민등록번호를 만들지 않는다
    const not = ['ok', 'zero', 'free'].includes(seen.state) ? '' : other(own, digits); // 이미 다시 볼 것으로 나온 줄에서만, 까닭을 더 알맞은 것으로 바꾼다
    // 영어 O 를 0 으로 적은 것처럼 글자가 섞인 번호는, 숫자로 바꾸어 맞을 때도 고치라고 알린다
    return { at, name, text, digits, kind: own, mixed: kind === 'both', ...seen, ...letters && { letters, state: 'letter', fine: seen.state === 'ok' }, ...not && { state: 'other', other: not }, foreign: own === 'person' && (full || digits).length === 13 && isForeign(full || digits) };
  });
}

// 끝자리만 바꾸어 여럿 적은 것. 맞는 끝자리를 알아내려는 것이라 어느 것이 맞는지 답하지 않는다. 진짜 명단에는 없는 일이다
const wholeOf = x => x.full ?? x.digits;
function longOf(x) { // 맨 앞의 0 이 빠진 것은 0 을 넣은 열세 자리로
  const [all, full] = [wholeOf(x), wholeOf(x).padStart(13, '0')];
  return x.kind === 'biz' && !x.mixed ? '' : all.length === 13 ? all : all.length > 9 && all.length < 13 && x.kind !== 'firm' && /[3478]/.test(full[6]) && bornOf(full) ? full : '';
}
// tried: 보지 않는 칸까지 세어 끝자리만 바꾼 것이 셋 넘는 앞 열두 자리(find.js 의 triedIn)
export function probed(lines, tried = new Set()) {
  const ends = new Map();
  const long = lines.map(x => [x, longOf(x)]).filter(([, all]) => all);
  long.forEach(([, all]) => {
    const key = all.slice(0, 12);
    ends.has(key) || ends.set(key, new Set());
    ends.get(key).add(all[12]);
  });
  // 회사 번호는 차례로 받은 것일 수 있다. 어느 것이 맞는지만 답하지 않는다
  long.filter(([, all]) => ends.get(all.slice(0, 12)).size > 2 || tried.has(all.slice(0, 12))).forEach(([x]) => Object.assign(x, x.kind === 'firm' ? { state: 'check', other: undefined, letters: undefined } : { state: 'made', other: undefined, letters: undefined, foreign: false }));
  return lines;
}

// 같은 번호가 두 줄 넘게 있는 것 → [{ digits, kind, lines, names: 서로 다른 이름들 }]
export function twinsOf(lines) {
  const groups = new Map();
  lines.filter(x => WHOLE.has(x.state)).forEach((x) => {
    const key = `${x.kind}${wholeOf(x)}`;
    groups.has(key) || groups.set(key, []);
    groups.get(key).push(x);
  });
  return Array.from(groups.values()).filter(x => x.length > 1).map((list) => {
    const names = Array.from(new Map(list.filter(x => x.name).map(x => [plain(x.name), x.name])).values());
    return { digits: list[0].full ?? list[0].digits, kind: list[0].kind, lines: list, names };
  });
}
// 이름은 같은데 번호가 다른 것 → [{ name, lines }]
export function splitOf(lines) {
  const groups = new Map();
  lines.filter(x => x.name && WHOLE.has(x.state)).forEach((x) => {
    const key = `${x.kind}|${plain(x.name)}`;
    groups.has(key) || groups.set(key, new Map());
    const numbers = groups.get(key);
    const digits = wholeOf(x);
    numbers.has(digits) || numbers.set(digits, x);
  });
  return Array.from(groups.values()).filter(x => x.size > 1).map(x => ({ name: Array.from(x.values())[0].name, lines: Array.from(x.values()) }));
}

export const LEVEL = { ok: 'ok', free: 'none', mask: 'none', blank: 'blank', check: 'look', zero: 'fix', letter: 'bad', short: 'bad', long: 'bad', date: 'bad', late: 'bad', old: 'bad', made: 'bad', lost: 'bad', many: 'bad', text: 'bad', other: 'bad' };
// 칸 하나에서 본 것 모두
export function reckon(column, today, kind, lines = probed(linesOf(column, today, kind))) {
  const twins = twinsOf(lines);
  const mine = lines.length > 2 && twins.length === 1 && twins[0].lines.length === lines.length && twins[0].names.length === 1; // 세금계산서 목록의 ‘공급자’ 칸. 줄마다 우리 가게다
  const repeated = mine || (lines.length > 8 && twins.reduce((n, x) => n + x.lines.length, 0) > lines.length * 0.4); // 거래마다 한 줄씩 적는 표. 같은 번호가 되풀이되는 것이 당연하다
  const count = level => lines.filter(x => LEVEL[x.state] === level).length;
  return {
    lines,
    repeated,
    twins: repeated ? twins.filter(x => x.names.length > 1) : twins,
    split: splitOf(lines),
    counts: { all: lines.length, ok: count('ok'), none: count('none'), blank: count('blank'), look: count('look'), fix: count('fix'), bad: count('bad') },
  };
}

// 고쳐 적은 번호. 앞의 0 을 넣고 모양을 하나로 맞춘다. 숫자를 다 알 수 없는 것은 적힌 대로 둔다
export function tidyOf({ state, kind, digits, full, text, fine }, hyphen) {
  const whole = full ?? digits;
  return WHOLE.has(state) || (state === 'letter' && fine) ? (hyphen ? shape(kind, whole) : whole) : text;
}
