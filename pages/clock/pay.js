// 센 시간을 휴대폰 급여대장으로 넘기는 자리. 이 창(sessionStorage)에만 적어 두고 급여대장을 연다. 적는 모양은 hand.js 에 있고, 받는 쪽은 phone/payroll/clock.js 이다
// 급여대장이 다른 기기에 있으면 글로 복사해서 옮긴다
import { button, h } from '../phone/core/ui.js';
import { FIRST, LAST, MANY } from '../phone/payroll/range.js';
import { copier } from './give.js';
import { HAND, handOf, paperOf } from './hand.js';
import { go } from './view.js';
import { comma } from './words.js';

const word = month => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;
const WHY = {
  old: `휴대폰 급여대장에는 ${word(FIRST)}부터 ${word(LAST)}까지의 기록을 넣을 수 있습니다. 이 기록은 엑셀로 받아서 쓰세요.`,
  many: `휴대폰 급여대장에는 한 달에 ${MANY.people}명까지 넣을 수 있습니다. 이 기록은 엑셀로 받아서 쓰세요.`,
};

export function payPart(ctx) {
  const { now, sample, free, unfold } = ctx;
  const { why, month, text } = handOf(now);
  if (why === 'none') {
    return [];
  }
  const head = h('h3', { id: 'pay', tabIndex: -1 }, '급여까지 이어서 하기');
  if (sample || why) {
    return [head, h('p.v-text', sample ? '가게의 기록을 넣으시면, 센 시간을 휴대폰 급여대장에 넣어 실수령액과 임금명세서까지 이어서 하실 수 있습니다. 본보기는 넘기지 않습니다.' : WHY[why])];
  }
  const { copying, said, area } = copier(ctx, '급여대장에 넣을 글');
  const fold = h('details.n-fold', { open: unfold.has('hand'), ontoggle: event => ctx.fold('hand', event.target.open) }, h('summary', '급여대장이 다른 기기에 있으면'),
    h('p.v-text', '아래 단추로 복사한 글을 카톡의 나에게 보내기 같은 곳으로 옮기세요. 그 기기에서 휴대폰 급여대장(too-liz.com/phone/payroll)을 열고 ‘출퇴근 기록에서 시간 가져오기’에 붙여 넣으시면 됩니다.'),
    h('p.v-small', '이름과 날마다 일한 시간이 들어 있습니다. 다른 분께는 보내지 마세요.'),
    h('div.go', button('button.btn.line', '급여대장에 넣을 글 복사하기', () => copying(paperOf({ text }), '복사했습니다. 그 기기의 급여대장에 붙여 넣으세요.'), { 'data-key': 'copyhand' })));
  const put = (event) => {
    try {
      sessionStorage.setItem(HAND, text);
    }
    catch { // 저장이 막힌 브라우저다
      event.preventDefault();
      fold.open = true;
      said.textContent = '이 브라우저에서는 바로 넘기지 못합니다. 위의 단추로 글을 복사해서 급여대장에 붙여 넣으세요.';
    }
  };
  const { look } = now.sum;
  const isRaw = !now.people.some(x => x.days.some(y => y.rest > 0)); // 쉰 시간을 하나도 빼지 않았다
  return [
    head,
    h('p.v-text', `센 시간을 휴대폰 급여대장의 달력에 넣어 드립니다. 시급을 적으시면 실수령액과 임금명세서까지 나옵니다.${free ? ` 한 달에 ${free}까지 무료입니다.` : ''}`),
    look > 0 && h('p.v-say', `출근이나 퇴근이 없는 날이 ${comma(look)}일 있습니다. 먼저 `, go('확인할 곳', 'look', 'paylook'), '에서 적으시면 그 시간으로 넘어갑니다.'),
    isRaw && h('p.v-say', '지금은 쉬는 시간을 빼지 않은 시간입니다. 쉬는 시간이 있었으면 먼저 ', go('빼는 방법', 'rest', 'payrest'), '을 골라 주세요.'),
    h('div.go', h('a.btn', { 'href': `/phone/payroll#hours-${month}`, 'onclick': put, 'data-key': 'pay' }, '이 시간으로 급여 계산하기')),
    h('p.v-small', '이름과 날마다 일한 시간이 이 브라우저의 급여대장으로 넘어갑니다. 인터넷으로는 보내지 않습니다.'),
    fold, said, area,
  ];
}

// 새 파일을 넣거나 화면을 비우면, 넘기려고 적어 둔 것도 지운다
export function dropHand() {
  try {
    sessionStorage.removeItem(HAND);
  }
  catch {
    // 저장이 막힌 브라우저에는 지울 것도 없다
  }
}
