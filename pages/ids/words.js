// 화면과 결과 파일에 적을 말. 틀렸다고 잘라 말하지 않고, 무엇과 견주어 볼지 적는다
import { josa } from '../phone/core/josa.js';
import { comma, closed as shut } from '../ship/words.js';
import { shape } from './cell.js';
import { likeFirm } from './desk.js';
import { SIZE, bornOf } from './rule.js';

export { comma };
// 읽지 못한 파일. 주문 파일과 달리 거래처 명단에는 바꿀 ‘기간’이 없다
export function closed(why) {
  return {
    blank: '적힌 것이 없는 파일입니다. 다른 파일인지 보아 주세요.',
    long: '글이 든 줄이 6만 줄을 넘는 파일입니다. 파일을 나누어 넣어 주세요.',
  }[why] ?? shut(why);
}
export const short = (text, n = 28) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
export const KINDS = { biz: '사업자등록번호', person: '주민등록번호', firm: '법인등록번호', both: '사업자등록번호와 주민등록번호' };
export const PICKS = [['biz', '사업자등록번호'], ['person', '주민등록번호, 외국인등록번호'], ['firm', '법인등록번호'], ['both', '둘이 섞인 칸'], ['skip', '보지 않기']];

// 까닭마다 [화면의 제목, 어떻게 할지]. 위에서부터 이 차례로 보인다
export const REASONS = {
  short: ['자릿수가 모자랍니다', '빠뜨린 숫자가 있는지 보세요.'],
  long: ['자릿수가 많습니다', '두 번 적은 숫자가 있는지 보세요.'],
  date: ['없는 날짜입니다', '앞의 여섯 자리가 태어난 날이 아닙니다. 숫자가 바뀌었는지 보세요.'],
  late: ['일곱째 숫자를 보세요', '적힌 대로면 아직 오지 않은 날에 태어난 분입니다. 신분증이나 등본과 견주어 보고, 똑같으면 그대로 두세요.'],
  old: ['일곱째 숫자를 보세요', '9와 0은 1800년대에 태어난 분에게 주던 숫자입니다.'],
  letter: ['숫자가 아닌 글자가 섞여 있습니다', '숫자 0 자리에 영어 O를 적은 것처럼, 보기에는 비슷해도 올리면 오류가 납니다.'],
  other: ['다른 번호를 적은 것 같습니다', '칸을 바꾸어 적었는지 보세요. 사업자등록번호가 없는 손님처럼 일부러 적은 것이면 그대로 두세요.'],
  lost: ['뒤의 숫자가 사라졌습니다', '8.00E+12처럼 줄어든 채 저장된 것은 되돌릴 수 없습니다. 원래 파일이나 서류를 다시 보세요.'],
  many: ['한 칸에 번호가 둘 있습니다', '한 칸에 하나씩 나누어 적어 주세요.'],
  made: ['시험 삼아 적은 번호 같습니다', '같은 숫자나 차례로 이어지는 숫자, 끝자리만 바꿔 적은 숫자입니다.'],
  text: ['번호가 아닌 글이 적혀 있습니다', ''],
  zero: ['맨 앞의 0이 빠졌습니다', '엑셀이 숫자로 여겨 지웠습니다. 0을 넣으면 규칙에 맞는 번호가 됩니다.'],
  biz: ['검사 숫자가 맞지 않습니다', '맨 끝 숫자는 앞의 아홉 숫자로 셈해서 정합니다. 그 셈과 다르니 잘못 적은 숫자가 있을 가능성이 큽니다. 사업자등록증과 견주어 보세요.'],
  person: ['검사 숫자가 맞지 않습니다', '신분증이나 등본과 한 자리씩 견주어 보세요. 똑같으면 그대로 두세요. 2020년 10월 뒤에 번호를 새로 받거나 바꾼 분은 바른 번호여도 이렇게 나옵니다.'],
  foreign: ['외국인등록번호의 검사 숫자가 맞지 않습니다', '외국인등록증과 견주어 보고, 똑같으면 그대로 두세요. 외국인등록번호를 셈하는 방법은 법에 적혀 있지 않아 참고로만 보시면 됩니다.'],
  firm: ['법인등록번호의 검사 숫자가 맞지 않습니다', '등기부와 견주어 보고, 똑같으면 그대로 두세요. 2025년 1월 31일부터 새로 받은 번호에는 검사 숫자가 없어서 바른 번호여도 이렇게 나옵니다.'],
};
export const reasonOf = ({ state, kind, foreign }) => (state === 'check' ? (foreign ? 'foreign' : kind) : state);

// 줄마다 덧붙일 말
export function noteOf({ state, kind, digits, born, letters, other, full, maybe }) {
  return {
    short: () => `${SIZE[kind]}자리여야 하는데 ${digits.length}자리${maybe ? ', 맨 앞의 0이 빠졌을 수 있음' : ''}`,
    check: () => (full ? '맨 앞의 0도 빠져 있음' : ''),
    long: () => `${SIZE[kind]}자리여야 하는데 ${digits.length}자리`,
    late: () => `${born.slice(0, 4)}년생으로 읽힘`,
    old: () => `${born.slice(0, 4)}년생으로 읽힘`,
    letter: () => `섞인 글자: ${letters.join(', ')}`,
    other: () => `${josa(KINDS[other], '으로', '로')} 보임`,
  }[state]?.() ?? '';
}
// 결과 칸에 적을 짧은 말. 파일만 받아 보는 분도 무엇과 견줄지 안다. twin: 같은 번호가 적힌 다른 줄의 수
const AGAINST = { biz: '사업자등록증과 견주어 보세요', person: '등본과 똑같으면 그대로 두세요', foreign: '외국인등록증과 똑같으면 그대로 두세요', firm: '등기부와 똑같으면 그대로 두세요' };
export function mark(line, twin) {
  const { state } = line;
  const text = state === 'ok'
    ? '맞음'
    : state === 'blank'
      ? '비어 있음'
      : state === 'free'
        ? '날짜와 자릿수 맞음(검사 숫자가 없는 번호)'
        : state === 'mask'
          ? '가린 번호'
          : `확인: ${state === 'check' ? '검사 숫자가 맞지 않습니다' : REASONS[reasonOf(line)][0]}${noteOf(line) ? ` (${noteOf(line)})` : ''}${state === 'check' ? `. ${AGAINST[reasonOf(line)]}` : ''}`;
  return twin ? `${text}, 같은 번호가 모두 ${comma(twin + 1)}번 적혀 있음` : text; // ‘1줄에 또 있음’은 첫째 줄에 있다는 말로 읽힌다
}
// 화면에 보일 번호. 주민등록번호의 뒷자리는 가린다. 글자가 섞였거나 자릿수가 다른 번호는 고치지 않고 적힌 대로 보인다
const FRONT = 7; // 일곱째 숫자까지만 보인다. 하이픈이 있으면 그 뒤의 첫 숫자까지만, 없으면 맨 앞의 0이 빠졌을 수 있으니 뒤에서 여섯을 세어 가린다
function asWritten(person, text) {
  if (!person) {
    return short(text);
  }
  const dash = text.search(/\d\s*-/) + 1;
  const count = text.replace(/[\s-]/g, '').length;
  const last = dash ? text.slice(0, dash).replace(/[\s-]/g, '').length + 1 : count > 6 ? count - 6 : FRONT;
  let n = 0;
  return short(text.replace(/[^\s-]/g, x => (n++ < Math.min(last, FRONT) ? x : '*')));
}
// 글 속에 주민등록번호로 보이는 것이 있으면 뒷자리를 가린다. 이름 칸에 함께 적는 분도 있다
// 하이픈이 아닌 줄표나 점으로 이은 것, 900101 을 90.01.01 로 적은 것, 맨 앞의 0이 빠진 것도 본다
const half = text => text.replace(/[０-９]/g, x => String.fromCharCode(x.charCodeAt(0) - 0xFEE0));
const BIT = '[^0-9A-Za-z가-힣*]'; // 숫자와 숫자를 잇는 것
const BORN = `(?:\\d{6}|\\d\\d${BIT}\\d\\d${BIT}\\d\\d)`;
const LONG = new RegExp(`(^|\\D)(${BORN}${BIT}{0,8}\\d)${BIT}?[\\d*]{4,}`, 'g');
const LOST = new RegExp(`(^|\\D)(\\d{5}${BIT}{1,8}[3478]|\\d{5,6})\\d{6}(?!\\d)`, 'g');
// 0 을 영어 O 로 적은 것, 보이지 않는 글자가 든 것, 숫자를 하나씩 띄어 적은 것을 숫자로 읽는다
const LIKE = { 'o': '0', 'O': '0', 'l': '1', 'I': '1', '|': '1' };
const digit = text => text.normalize('NFKC').replace(/[\u00AD\u200B-\u200F\u2060\uFEFF]/g, '').replace(/[\doOlI|]+/g, x => (/\d/.test(x) ? x.replace(/[oOlI|]/g, y => LIKE[y]) : x)).replace(/\d(?: \d){5,}/g, x => x.replaceAll(' ', ''));
// 해를 네 자리로 적은 것, 점이나 '년 월 일' 로 나눈 것, 앞뒤 사이에 '(남)' 이나 '뒷자리' 같은 말이 든 것, 뒷자리를 띄어 적은 것. 날짜 구간과 계좌번호는 아니다
const [MONTH, DAY] = ['(?:1[0-2]|0?[1-9])', '(?:[12]\\d|3[01]|0?[1-9])(?!\\d)'];
const REST = `(?:(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])|([-./ ]|\\. )${MONTH}\\3${DAY}|년 ?${MONTH}월 ?${DAY}일?)`;
const SIX = '(?=[ .\\-*]*\\d)(?:[ .\\-]{0,2}[\\d*]){6}'; // 이미 다 가린 것은 다시 만지지 않는다
function apart(back) {
  const dates = [['0?\\d\\d', '1-8'], ['19\\d\\d', '1256'], ['20\\d\\d', '3478']].map(([year, first]) => new RegExp(`(^|\\D)(${year}${REST}\\D{0,8}[${first}])${back}(?![ .\\-]?\\d)`, 'g'));
  return [
    ...dates,
    new RegExp(`(^|\\D)(\\d\\d[01][ .\\-]\\d[0-3]\\d\\D{0,3}[1-8])${SIX}(?!\\d)`, 'g'), // 900 101 1234567
    /(^|\D)(\d{5,8}\s?-\s?(?!(?:19|20)\d{6}(?!\d))[1-8])\d{6,8}(?!\d)/g, // 숫자를 더 적거나 덜 적은 것. '20261201-20261226' 은 날짜다
  ];
}
const [LOOSE, TIGHT] = [apart(`(?:${SIX}|(?=\\*{0,5}\\d)[\\d*]{4,6})`), apart(SIX)];
function cover(text, list) {
  const plain = digit(text);
  const made = list.reduce((x, shape) => x.replace(shape, '$1$2******'), plain);
  return made === plain ? text : made.replace(/\*{7,}/g, '******');
}
export const veil = text => cover(half(text).replace(LOST, '$1$2******').replace(LONG, '$1$2******'), LOOSE);
// 파일 이름에는 받은 날과 시각이 붙는 일이 많다. 여섯 자리와 일곱 자리가 꼭 맞게 나란할 때만 가린다
const EXACT = new RegExp(`(^|\\D)(${BORN}${BIT}{0,8}[1-8])\\d{6}(?!\\d)`, 'g');
export const veilName = name => cover(half(name).replace(EXACT, '$1$2******'), TIGHT);
// 다른 칸에 적은 주민등록번호도 가린다. 어느 칸이든 법인등록번호로 보이는 것만 다 보인다
function mayBePerson(kind, digits, text) {
  const n = digits.length;
  if (n < 11 || ((n === SIZE.firm || kind === 'firm') && likeFirm(digits)) || /^\s*\d{3}\s*-\s*\d\d\s*-/.test(text)) { // 123-45-678901 처럼 한 자리 더 적은 사업자등록번호
    return false;
  }
  const full = digits.padStart(SIZE.person, '0');
  return n === 11 ? Boolean(bornOf(digits)) || (/[3478]/.test(full[6]) && Boolean(bornOf(full))) : n !== SIZE.person || /[1-8]/.test(digits[6]);
}
export function seen({ state, kind, digits, text, other, full }) {
  if (['text', 'lost', 'mask', 'many'].includes(state)) {
    return short(veil(text));
  }
  const person = kind === 'person' || other === 'person' || mayBePerson(kind, full || digits, text);
  return ['letter', 'short', 'long', 'zero'].includes(state) ? asWritten(person, text) : shape(person ? 'person' : other || kind, full || digits, true);
}

export function title(all) {
  const sum = key => all.reduce((n, x) => n + x.counts[key], 0);
  const [bad, blank, count, none, ok] = [sum('bad') + sum('look') + sum('fix'), sum('blank'), sum('all') - sum('blank'), sum('none'), sum('ok')];
  if (!bad && none) { // 가린 번호와, 2020년 10월 뒤에 태어난 분의 번호
    return ok ? `번호 ${comma(ok)}개는 규칙에 맞고, ${comma(none)}개는 규칙으로 볼 수 없습니다` : `번호 ${comma(none)}개는 규칙으로 볼 수 없습니다`;
  }
  return bad ? `번호 ${comma(count)}개 가운데 ${comma(bad)}개를 다시 보세요` : blank ? `적힌 번호 ${comma(count)}개는 규칙에 맞고, ${comma(blank)}줄은 비어 있습니다` : `번호 ${comma(count)}개가 모두 규칙에 맞습니다`;
}
export function countText({ ok, none, blank, look, fix, bad }) {
  return [[ok, '맞음'], [bad + look + fix, '다시 볼 것'], [none, '볼 수 없는 번호'], [blank, '비어 있는 줄']].filter(([n]) => n).map(([n, word]) => `${word} ${comma(n)}`).join(', ');
}
// 신청 칸에 옮길 말. 세어 본 수만 적고 이름과 번호는 적지 않는다
export function monthly({ columns }) {
  return ['이런 엑셀이 필요합니다: 번호를 적으면 틀린 것이 바로 보이는 명단', `지금 쓰는 명단: ${columns.map(({ kind, counts }) => `${KINDS[kind]} ${comma(counts.all)}줄(다시 볼 것 ${comma(counts.bad + counts.look + counts.fix)})`).join(', ')}`, ''].join('\n');
}
