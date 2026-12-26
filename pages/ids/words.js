// 화면과 결과 파일에 적을 말. 틀렸다고 잘라 말하지 않고, 무엇과 견주어 볼지 적는다
import { josa } from '../phone/core/josa.js';
import { comma } from '../ship/words.js';
import { shape } from './cell.js';
import { SIZE, bornOf } from './rule.js';

export { closed, comma } from '../ship/words.js';
export const short = (text, n = 28) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
export const KINDS = { biz: '사업자등록번호', person: '주민등록번호', firm: '법인등록번호', both: '사업자등록번호와 주민등록번호' };
export const PICKS = [['biz', '사업자등록번호'], ['person', '주민등록번호, 외국인등록번호'], ['firm', '법인등록번호'], ['both', '둘이 섞인 칸'], ['skip', '보지 않기']];

// 까닭마다 [화면의 제목, 어떻게 할지]. 위에서부터 이 차례로 보인다
export const REASONS = {
  short: ['자릿수가 모자랍니다', '빠뜨린 숫자가 있는지 보세요.'],
  long: ['자릿수가 많습니다', '두 번 적은 숫자가 있는지 보세요.'],
  date: ['없는 날짜입니다', '앞의 여섯 자리가 태어난 날이 아닙니다. 숫자가 바뀌었는지 보세요.'],
  late: ['일곱째 숫자를 보세요', '적힌 대로면 아직 오지 않은 날에 태어난 분입니다.'],
  old: ['일곱째 숫자를 보세요', '9와 0은 1800년대에 태어난 분에게 주던 숫자입니다.'],
  letter: ['숫자가 아닌 글자가 섞여 있습니다', '숫자 0 자리에 영어 O를 적은 것처럼, 보기에는 비슷해도 올리면 오류가 납니다.'],
  other: ['다른 번호를 적은 것 같습니다', ''],
  lost: ['뒤의 숫자가 사라졌습니다', '8.00E+12처럼 줄어든 채 저장된 것은 되돌릴 수 없습니다. 원래 파일이나 서류를 다시 보세요.'],
  many: ['한 칸에 번호가 둘 있습니다', '한 칸에 하나씩 나누어 적어 주세요.'],
  made: ['시험 삼아 적은 번호 같습니다', '같은 숫자나 차례로 이어지는 숫자, 끝자리만 바꿔 적은 숫자입니다.'],
  text: ['번호가 아닌 글이 적혀 있습니다', ''],
  zero: ['맨 앞의 0이 빠졌습니다', '엑셀이 숫자로 여겨 지웠습니다. 0을 넣으면 규칙에 맞는 번호가 됩니다.'],
  biz: ['검사 숫자가 맞지 않습니다', '잘못 적은 숫자가 있을 가능성이 큽니다. 사업자등록증과 견주어 보세요.'],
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
// 결과 칸에 적을 짧은 말
export function mark(line, twin) {
  const { state, foreign } = line;
  const text = state === 'ok'
    ? '맞음'
    : state === 'blank'
      ? '비어 있음'
      : state === 'free'
        ? '날짜와 자릿수 맞음(검사 숫자가 없는 번호)'
        : state === 'mask'
          ? '가린 번호'
          : `확인: ${foreign && state === 'check' ? '검사 숫자가 맞지 않습니다' : REASONS[reasonOf(line)][0]}${noteOf(line) ? ` (${noteOf(line)})` : ''}`;
  return twin ? `${text}, 같은 번호가 ${twin}줄에 또 있음` : text;
}
// 화면에 보일 번호. 주민등록번호의 뒷자리는 가린다. 글자가 섞였거나 자릿수가 다른 번호는 고치지 않고 적힌 대로 보인다
const FRONT = 7; // 일곱째 숫자까지만 보인다. 하이픈이 있으면 그 뒤의 첫 숫자까지만
function asWritten(person, text) {
  if (!person) {
    return short(text);
  }
  const dash = text.search(/\d\s*-/) + 1;
  const all = (text.match(/[^\s-]/g) ?? []).length;
  const last = dash ? text.slice(0, dash).replace(/[\s-]/g, '').length + 1 : all < 10 ? FRONT : all - 6; // 하이픈이 없고 맨 앞의 0이 빠졌으면 일곱째 숫자가 이미 뒷자리다
  let n = 0;
  return short(text.replace(/[^\s-]/g, x => (n++ < Math.min(last, FRONT) ? x : '*')));
}
// 글 속에 주민등록번호로 보이는 것이 있으면 뒷자리를 가린다. 이름 칸에 함께 적는 분도 있다
// 여섯 자리와 일곱 자리 사이에 무엇이 끼었어도(ㅡ · / 전각) 가린다
export const veil = text => text.replace(/(\p{Nd}{6}(?:[^\p{L}\p{N}\n]|[ㅡᅳ]){0,3}\p{Nd})[\p{Nd}*]{4,}/gu, '$1******');
export function seen({ state, kind, digits, text, other, full }) {
  if (['text', 'lost', 'mask', 'many'].includes(state)) {
    return short(veil(text));
  }
  // 사업자등록번호 칸에 적은 주민등록번호도 가린다
  const whole = digits.padStart(13, '0');
  const odd = kind === 'firm' && state !== 'ok' && digits.length === 13 && /[1-8]/.test(digits[6]) && Boolean(bornOf(digits)) && !/^(?:1[1-9]|2[0-8])\d\d(?:1[1-5]|2[1-4])/.test(digits); // 날짜로 읽히고 등기소 번호의 꼴이 아니다
  const person = kind === 'person' || other === 'person' || odd || (kind === 'biz' && other !== 'firm' && (digits.length > 11 || (digits.length > 10 && (Boolean(bornOf(digits)) || (/[3478]/.test(whole[6]) && Boolean(bornOf(whole)))))));
  return ['letter', 'short', 'long', 'zero'].includes(state) ? asWritten(person, text) : shape(person ? 'person' : other || kind, full || digits, true);
}

export function title(all) {
  const sum = key => all.reduce((n, x) => n + x.counts[key], 0);
  const [bad, blank, count] = [sum('bad') + sum('look') + sum('fix'), sum('blank'), sum('all') - sum('blank')];
  const hid = all.reduce((n, x) => n + x.lines.filter(y => y.state === 'mask').length, 0);
  if (hid && !bad) {
    return count === hid ? `번호 ${comma(hid)}개를 모두 가려 두어서 볼 수 없습니다` : `번호 ${comma(count - hid)}개는 규칙에 맞고, 가린 번호 ${comma(hid)}개는 볼 수 없습니다`;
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
