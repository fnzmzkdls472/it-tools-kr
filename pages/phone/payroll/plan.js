// 휴대폰 근무표에 적은 근무를 달력으로 가져온다. 이 브라우저에 저장된 근무표를 읽고, 없으면 근무표에서 보관한 글을 받는다. 화면은 taking.js 에 있다
import { textIn } from '../core/keep.js';
import { standalone } from '../core/local.js';
import { isIPhone } from '../core/send.js';
import { h } from '../core/ui.js';
import { weekName } from '../schedule/model.js';
import { nameOf } from './parts.js';
import { KEY, planOf, sourceOf } from './roster.js';
import { taking } from './taking.js';

const HOW = '근무표의 \'적은 것 보관하기\'에서 저장한 파일을 고르거나, 거기서 복사한 글을 붙여 넣으세요.';
function read(text) {
  const plan = planOf(text);
  return plan && sourceOf(plan);
}
function saved() {
  try {
    return read(localStorage.getItem(KEY) ?? '');
  }
  catch { // 저장이 막힌 브라우저다
    return null;
  }
}

export const plan = taking({
  name: 'plan',
  title: '근무표에서 시간 가져오기',
  read,
  saved,
  take: read => textIn('label.btn.line', read),
  nothing: taker => [
    h('p.say', '이 브라우저에 적은 휴대폰 근무표가 없습니다. 근무표를 적으면 그 시간을 여기로 가져와 급여를 계산합니다.'),
    h('a.btn', { href: '/phone/staff-schedule' }, '휴대폰 근무표 열기'),
    h('h2', '근무표를 다른 곳에 적어 두었으면'),
    h('p.small', isIPhone() && standalone() && '아이폰의 홈 화면에서 연 근무표는 여기서 보이지 않을 수 있습니다. ', HOW),
    ...taker(),
  ],
  how: () => h('p.small', HOW),
  fold: '다른 곳에 적은 근무표에서 가져오기',
  back: '이 브라우저에 적은 근무표로 돌아가기',
  wrong: '휴대폰 근무표에서 보관한 것이 아닙니다. 보관한 글을 처음부터 끝까지 넣으세요.',

  offer: '휴대폰 근무표에 적은 근무를 달력에 넣습니다',
  same: '근무표와 같습니다',
  only: n => `근무표에만 있는 분 ${n}명`,
  none: when => `근무표에 ${nameOf(when)} 근무가 없습니다`,
  other: when => `${nameOf(when)} 근무 보기`,
  many: (n, isGiven) => `${isGiven ? '가져온 근무표에' : '근무표에'} 적은 분 ${n}명`,
  lead: () => h('p.small', '근무표대로 나온 것으로 달력을 맞춥니다. 결근했거나 시간이 달랐던 날은 가져온 다음 달력에서 고치세요.'),
  over: '직접 고친 것도 근무표대로 바꾸기',
  unknown: '근무표에 시간이 없어서',
  by: '근무표로는',
  night: ' 쉬는 시간은 밤이 아닌 때로 보았습니다.',
  gone: () => '근무표에서 뺀 분입니다.',
  gap: '빈 주',
  lost: '근무표에 없어서,',
  blank: weeks => weeks.map(weekName).join(', '),
  away: weeks => `${weeks}에는 근무표에 아무도 없습니다.`,
  rest: weeks => `근무표에 아무도 적지 않은 주는 가져오지 않습니다: ${weeks}. 마저 적은 다음 다시 가져오세요.`,
  idle: when => `근무표에 ${nameOf(when)} 근무가 하나도 없는 분`,
  done: (n, when) => `${n}명의 ${nameOf(when)} 근무를 근무표에서 가져왔습니다.`,
});
