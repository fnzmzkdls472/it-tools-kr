// 이미 가린 것인지 본다. 이 도구가 지어낸 것이거나 별표가 든 것이면 또 가리라고 하지 않는다
import { BANK, FAMILY, REGION, SOUNDS, cores, latin } from './fake.js';
import { SUFFIX, lettersOf } from './words.js';

const digitsOf = text => text.replace(/\D/g, '');
const STARRED = /[*＊○●◯〇]|x{3}/i; // '홍*동', '010-****-5678', '010-XXXX-5678'
const FULL = 2000;
const EACH = 420; // 지어낸 한글은 이만큼마다 마지막 글자가 한 칸씩 밀린다

// 지어낸 이름은 차례가 정해져 있다. 앞의 most 번째 안에 이 글자가 나오는지 본다(거꾸로 셈해서 찾는다)
function korean(text, named, most) {
  const family = named ? FAMILY.indexOf(text[0]) : 0;
  const at = Array.from(named ? text.slice(1) : text, c => SOUNDS.indexOf(c));
  const end = at.length - 1;
  if (family < 0 || end < 0 || at.includes(-1)) {
    return false;
  }
  for (let turn = 0; turn * EACH < most && turn < SOUNDS.length; turn++) {
    const first = end ? at[0] : (at[0] - turn + SOUNDS.length) % SOUNDS.length;
    if (first % 2 || at.some((i, j) => i !== (first + j + (j === end ? turn : 0)) % SOUNDS.length)) {
      continue;
    }
    for (let n = turn * EACH + first / 2; n < Math.min(most, (turn + 1) * EACH); n += 42) {
      if (!named || n % FAMILY.length === family) {
        return true;
      }
    }
  }
  return false;
}
const words = new Map(); // 글자 수 → 지어낸 영어 이름들
function english(text) {
  const size = text.length;
  words.has(size) || words.set(size, new Set(Array.from({ length: FULL }, (_, n) => latin(n, size))));
  return words.get(size).has(text);
}
// '파하상사', 'MAB무역'처럼 뒤에 붙는 말은 떼고 본다
function invented(key, most) {
  const head = (text, named) => (small => (big => (!small || english(small)) && (!big || korean(big, named && !small, most)))(text.replace(/[a-z]/g, '')))(text.replace(/[^a-z]/g, ''));
  const end = SUFFIX.exec(key)?.[0].length ?? 0;
  return head(key, key.length < 5) || (end > 0 && end < key.length && head(key.slice(0, -end), false));
}
// 이름이 하나도 없으면 undefined
const names = (text, most, but = () => false) => (list => list.length ? list.every(x => invented(x.key, most)) : undefined)(cores(text, true).filter(x => !but(x.key)));

export const madeName = text => names(text, FULL) === true;
// 글 속에 섞인, 지어낸 번호와 메일
export const MADE = /(?:01\d|0\d{1,2})[\s.-]{0,2}000\d?[\s.-]{0,2}\d{4}(?!\d)|user\d+@example\.com|900101\s?[-–]\s?100\d{4}|0{4}([ -])\d{4}\1\d{4}\1\d{4}/g;

const early = d => d.length > 5 && Number(d.slice(1)) < 1e5 && /^[01]/.test(d); // 1, 2, 3 으로 차례를 매긴 번호
// 국번을 뗀다. 숫자로 적어 앞의 0 이 없어진 것도 있다. 1600-1234 같은 번호는 그대로 둔다
const HEAD = /^(?:82)?(?:01\d|0[3-8]\d|02|1\d(?=\d{7,8}$)|[3-8]\d(?=\d{6,8}$)|2(?=\d{7,8}$))/;

// 참이면 이미 가린 것, 거짓이면 아직 가리지 않은 것, undefined 면 가릴 것이 없는 칸이다
// most: 이 파일에서 지어냈을 이름의 수. 많이 잡을수록 진짜 이름을 지어낸 것으로 잘못 보기 쉽다
export function isMade(kind, text, most = FULL) {
  const flat = text.trim();
  if (STARRED.test(flat)) {
    return true;
  }
  const d = digitsOf(flat);
  if (!d && !lettersOf(flat)) {
    return undefined;
  }
  switch (kind) {
    case 'phone': return d.length > 5 && early(d.replace(HEAD, ''));
    case 'rrn': return /^900101(?:$|1?0)/.test(d);
    case 'account': return early(d) && names(flat, most, key => BANK.test(key)) !== false;
    case 'card':
    case 'bizno': return early(d);
    case 'address': return REGION.exec(flat)[0].trim() === flat ? undefined : /(?:^|\s)(?:가나로|주소) \d+$/.test(flat);
    case 'birth': return /(?:^|\D)0?1\D+0?1\D*$|^\d{2}(?:\d\d)?0101$/.test(flat);
    case 'mail': return /^user\d+(?:@example\.com)?$/i.test(flat);
    case 'car': return /(?:^|\D)0{2,3}\s?[가-힣]/.test(flat); // 앞에 지역이 붙은 것도 있다(서울 00가 0001)
    case 'memo': return /^\S+ \d+$/.test(flat);
    default: return names(flat, most);
  }
}
