// 화면과 파일에 적을 말. 시간만 말하고, 돈과 법에 맞는지는 말하지 않는다
import { korean, weekday } from '../phone/core/day.js';
import { josa } from '../phone/core/josa.js';
import { comma } from '../ship/words.js';

export { closed, comma } from '../ship/words.js';
export const WEEK = '일월화수목금토';
const pad = n => String(n).padStart(2, '0');

// 510 → '8시간 30분'
export function long(n) {
  const [hours, minutes] = [Math.floor(n / 60), n % 60];
  return n === 0 ? '0시간' : [hours && `${comma(hours)}시간`, minutes && `${minutes}분`].filter(Boolean).join(' ');
}
// 510 → '8:30'. 표의 칸에 쓴다
export const brief = n => `${Math.floor(n / 60)}:${pad(n % 60)}`;
// 510 → 8.5. 엑셀에 적을 시간. 분으로 다 더한 다음 맨 끝에 한 번만 바꾼다
export const hours = n => Math.round(n / 60 * 100) / 100;
// 537 → '08:57'. 다음 날이면 '다음 날 02:10'
export const clock = n => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
export const clockOf = n => (n === null || n === undefined ? '없음' : `${n >= 2880 ? '이틀 뒤 ' : n >= 1440 ? '다음 날 ' : ''}${clock(n)}`);
export const dated = day => `${korean(day)} ${weekday(day)}`;
export const short = (text, n = 24) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

// 고칠 날의 제목
export const LOOK = {
  noout: '퇴근이 없습니다',
  noin: '출근이 없습니다',
  one: '한 번만 찍혔습니다',
  same: '출근과 퇴근이 같습니다',
  rest: '쉰 시간이 머문 시간보다 깁니다',
  cross: '앞날의 퇴근보다 먼저 출근한 것으로 나왔습니다',
  long: '아주 길게 이어진 근무입니다',
};
// 그분께 물어볼 말. 한 분 것만 담는다
const ASK = { noout: '퇴근 시각이 비어 있습니다. 몇 시에 가셨나요?', noin: '출근 시각이 비어 있습니다. 몇 시에 오셨나요?', one: '한 번만 찍혀 있습니다. 몇 시에 오시고 몇 시에 가셨나요?', same: '출근과 퇴근이 같은 시각으로 찍혀 있습니다. 몇 시에 가셨나요?', rest: '쉰 시간이 이상하게 적혀 있습니다. 얼마나 쉬셨나요?' };
export function asking(name, list) {
  const lines = list.filter(x => ASK[x.what]).map(({ date, what }) => `${dated(date)}요일, ${ASK[what]}`);
  return [`${name}님, 출퇴근 기록을 보다가 여쭙니다.`, ...lines].join('\n');
}

// 하루에 덧붙일 말
const MARK = { fixed: '고친 시각으로 셈', auto: '저절로 찍힌 퇴근', twice: '이어서 두 번 찍힘', switch: '출근을 두 번 누른 듯함', edited: '여기서 고침' };
export function dayNote({ read, off, guess, away, early, late, state, crosses }) {
  return [
    read.word,
    ...Object.keys(MARK).filter(x => read.marks.includes(x)).map(x => MARK[x]),
    read.marks.includes('middle') && read.more.length > 0 && `가운데 찍힌 ${read.more.slice(0, 4).map(clock).join(', ')}${read.more.length > 4 ? ' …' : ''}`,
    away > 0 && `외출 ${long(away)} 뺌`,
    early + late > 0 && `정한 시각 밖 ${long(early + late)}`,
    off && state !== 'off' && state !== 'none' && '휴일',
    crosses && !off && '자정부터 휴일',
    guess && '쉰 시각 모름',
    state === 'only' && '시각 없이 시간만',
    state === 'skip' && '세지 않음',
  ].filter(Boolean);
}

// 규칙을 한 문장으로
const stair = ([from, rest]) => `${long(from)}부터 ${long(rest)}`;
export function restWords(rules, has) {
  const own = has && rules.file;
  const words = {
    none: own ? '적히지 않은 날은 빼지 않음' : '빼지 않음',
    stay: `머문 ${rules.steps.map(stair).join(', ')}을 뺌`,
    each: `날마다 ${long(rules.each)}을 뺌`,
    clock: `${rules.at.map(([a, b]) => `${clock(a)}~${clock(b)}`).join(', ')}에 있었으면 뺌`,
  }[rules.rest];
  return own ? `파일에 적힌 대로 빼고, ${rules.rest === 'none' ? words : `적히지 않은 날은 ${words}`}` : words;
}
export function ruleLines(rules, { has, holidays }) {
  return [
    ['세는 법', '기록에 찍힌 대로 1분씩. 자르거나 올리지 않음'],
    ['자정을 넘긴 근무', '출근한 날의 시간으로 셈'],
    ['쉬는 시간', restWords(rules, has)],
    ['연장', `하루 ${long(rules.day)}을 넘은 시간과 한 주 ${long(rules.week)}을 넘은 시간을 더함. 같은 시간을 두 번 세지 않음`],
    ['한 주', `${WEEK[rules.start]}요일부터 ${WEEK[(rules.start + 6) % 7]}요일까지`],
    ['밤', '밤 10시부터 아침 6시까지. 일한 시간 안에 이미 든 시간'],
    ['휴일', holidays.length ? `${holidays.join(', ')}. 연장에는 넣지 않고 따로 셈` : '정하지 않음'],
    ...holidays.length ? [['휴일과 한 주', rules.apart ? '휴일에 일한 시간은 한 주를 세는 데 넣지 않음' : '휴일에 일한 시간도 한 주를 세는 데 넣음'], ['자정을 넘긴 휴일', rules.zero ? '0시에서 나눔' : '시작한 날로 봄']] : [],
    ...rules.from !== null || rules.until !== null ? [['정한 시각', `${rules.from === null ? '' : `${clock(rules.from)}부터 `}${rules.until === null ? '' : `${clock(rules.until)}까지`}만 셈. 밖의 시간은 따로 적음`.trim()]] : [],
  ];
}

// 파일을 읽으며 지나친 것. 화면 아래에 접어 둔다
const NOTE = {
  twice: n => `이어서 두 번 찍힌 ${n}줄은 하나로 보았습니다.`,
  early: n => `첫날 새벽의 퇴근 ${n}개는 앞 달에 시작한 근무의 끝이라 세지 않았습니다. 앞 달 파일을 함께 넣으면 이어집니다.`,
  late: n => `마지막 날 밤에 시작한 근무 ${n}개는 퇴근이 이 파일에 없습니다. 다음 달 파일을 함께 넣으면 이어집니다.`,
  total: n => `합계가 적힌 ${n}줄은 세지 않았습니다.`,
  lock: n => `문을 잠그고 연 기록 ${n}줄은 세지 않았습니다.`,
  fail: n => `찍히지 않은 것(인증 실패) ${n}줄은 세지 않았습니다.`,
  door: n => `출근인지 퇴근인지 적히지 않은 출입 ${n}줄은 세지 않았습니다.`,
  dup: n => `똑같은 줄 ${n}개는 한 번만 보았습니다.`,
  nameless: n => `누구 것인지 알 수 없는 ${n}줄은 세지 않았습니다.`,
  dateless: n => `며칠 것인지 알 수 없는 ${n}줄은 세지 않았습니다.`,
  hidden: n => `파일에 숨겨 둔 ${n}줄은 세지 않았습니다.`,
  sheetname: () => '시트 이름을 사람 이름으로 보았습니다.',
  weekday: n => `요일이 날짜와 맞지 않는 곳이 ${n}군데 있습니다. 날짜대로 세었습니다.`,
  differ: n => `같은 사람의 같은 날이 두 곳에 다르게 적힌 것이 ${n}일 있습니다. 먼저 나온 것으로 세었습니다.`,
  rests: () => '쉬는 시간 칸이 여럿이라 모두 더했습니다. 그 가운데 하나가 합계이면 ‘다르게 읽었으면 여기서 고치세요’에서 나머지를 빼세요.',
  unused: n => `시각이나 쉬는 시간이 든 것 같은데 쓰지 않은 칸이 ${n}개 있습니다. 써야 할 칸이면 ‘다르게 읽었으면 여기서 고치세요’에서 고르세요.`,
  half: n => `외출이나 쉬는 시간의 한쪽만 찍힌 날이 ${n}일 있습니다. 빼지 않았습니다.`,
  future: n => `오늘보다 뒤의 날짜가 ${n}일 있습니다.`,
  order: n => `퇴근이 출근보다 앞서 적힌 날이 ${n}일 있습니다.`,
};
export const noteText = ({ what, count }) => NOTE[what]?.(comma(count)) ?? '';

// 신청 칸에 옮길 말. 이름과 시각은 적지 않는다
const SHAPE = { punch: '한 줄에 하나씩 찍힌 기록', day: '하루에 한 줄씩 적힌 기록', grid: '날짜나 이름이 옆으로 놓인 표', text: '글로 적은 기록' };
export function monthly({ now, book, rules, has }) {
  const kinds = [...new Set(book.tables.filter(x => x.used).map(x => SHAPE[x.kind]).filter(Boolean))];
  return [
    '이런 엑셀이 필요합니다: 출퇴근 기록을 붙여 넣으면 급여대장 칸에 일한 시간이 들어가는 파일',
    `지금 쓰는 기록: ${kinds.join(', ') || '출퇴근 기록'}, 한 달에 ${comma(now.people.length)}명`,
    `쉬는 시간: ${restWords(rules, has)}`,
    `연장: 하루 ${long(rules.day)}, 한 주 ${long(rules.week)}을 넘은 시간`,
    '',
  ].join('\n');
}
export const withTo = word => josa(word, '으로', '로');
