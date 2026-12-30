// 출퇴근 기록(/excel/work-hours)에서 센 시간을 달력으로 가져온다. 거기서 '이 시간으로 급여 계산하기'를 누르면 이 창에만 적어 두고 넘어온다. 창을 닫으면 사라진다
// 기록을 컴퓨터에서 세고 급여대장은 휴대폰에 있으면, 거기서 복사한 글을 붙여 넣는다. 화면은 taking.js 에 있다
import { korean } from '../core/day.js';
import { textIn } from '../core/keep.js';
import { h } from '../core/ui.js';
import { HAND } from '../../clock/hand.js';
import { nameOf } from './parts.js';
import { recordOf, sourceOf } from './record.js';
import { taking } from './taking.js';

const COUNTER = '/excel/work-hours';
const HOW = '출퇴근 기록을 센 쪽에서 \'급여대장에 넣을 글 복사하기\'를 누르고, 그 글을 카톡의 나에게 보내기 같은 곳으로 옮겨 여기에 붙여 넣으세요.';
function saved() {
  try {
    const record = recordOf(sessionStorage.getItem(HAND) ?? '');
    return record && sourceOf(record);
  }
  catch { // 저장이 막힌 브라우저다
    return null;
  }
}
// 붙여 넣은 글도 이 창에 적어 두어서, 다시 들어와도 남아 있게 한다
function read(text) {
  const record = recordOf(text);
  try {
    record && sessionStorage.setItem(HAND, text);
  }
  catch {
    // 이 화면을 나가면 다시 붙여 넣어야 한다
  }
  return record && sourceOf(record);
}
const range = ([a, b]) => (a === b ? korean(a) : `${korean(a)}~${Number(b.slice(8))}일`);

export const clock = taking({
  name: 'hours',
  title: '출퇴근 기록에서 시간 가져오기',
  read,
  saved,
  take: read => textIn('label', read).slice(1),
  nothing: taker => [
    h('p.say', '지문인식기나 출퇴근 앱에서 받은 파일을 넣으면 사람마다 일한 시간을 셉니다. 센 시간 아래의 \'이 시간으로 급여 계산하기\'를 누르면 여기로 넘어옵니다.'),
    h('a.btn', { href: COUNTER }, '출퇴근 기록 세러 가기'),
    h('h2', '컴퓨터에서 이미 셌으면'),
    h('p.small', HOW),
    ...taker(),
  ],
  how: () => [h('p.small', '기록을 고치거나 다른 파일을 세려면 ', h('a', { href: COUNTER }, '출퇴근 기록 세는 쪽'), '으로 가세요.'), h('p.small', HOW)],
  fold: '다른 기록 가져오기',
  wrong: '출퇴근 기록에서 센 시간이 아닙니다. 복사한 글을 처음부터 끝까지 넣으세요.',

  offer: '지문인식기나 앱에서 받은 파일에서 세어 넣습니다',
  same: '기록과 같습니다',
  only: n => `기록에만 있는 분 ${n}명`,
  none: when => `출퇴근 기록에 ${nameOf(when)} 것이 없습니다`,
  other: when => `${nameOf(when)} 기록 보기`,
  many: n => `기록에 있는 분 ${n}명`,
  lead: ({ rest }) => [
    h('p.small', '출퇴근 기록에서 센 시간으로 달력을 맞춥니다. 다른 날은 가져온 다음 달력에서 고치세요.'),
    !rest && h('div.notice.tip', h('p', h('b', '쉬는 시간을 빼지 않은 시간입니다. '), '쉬는 시간이 있었으면 ', h('a', { href: COUNTER }, '출퇴근 기록 세는 쪽'), '에서 쉰 시간을 고른 다음 다시 가져오세요.')),
  ],
  over: '직접 고친 것도 기록대로 바꾸기',
  unknown: '출근이나 퇴근이 안 찍혀',
  by: '기록으로는',
  night: '',
  gone: ({ last }) => `${korean(last)} 뒤로는 나온 기록이 없습니다.`,
  gap: '기록 밖의 날',
  lost: '기록에 없어서,',
  blank: list => list.map(range).join(', '),
  away: days => `${days}은 기록에 들어 있지 않습니다.`,
  rest: (days, hasOld) => `기록에 들어 있지 않은 날은 가져오지 않습니다: ${days}.${hasOld ? ' 적혀 있던 분들은 이때 그대로 둡니다.' : ''}`,
  idle: () => '기록에 없는 분',
  done: (n, when) => `${n}명의 ${nameOf(when)} 시간을 출퇴근 기록에서 가져왔습니다.`,
});
