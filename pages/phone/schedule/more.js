// 한 달 시간 모아 보기, 가게 이름과 모양
import { moveMonth, parts, today } from '../core/day.js';
import { button, choice, field, h, replace, textInput } from '../core/ui.js';
import { standalone } from '../core/local.js';
import { isIPhone } from '../core/send.js';
import { MAX, hoursText, monthDays, setFirst, total } from './model.js';
import { autoSaved, copyButton, mine, screen } from './parts.js';
import { store } from './state.js';

export function month({ month = today().slice(0, 7) } = {}) {
  const [y, m] = parts(month);
  const sums = total(store.data, ...monthDays(month));
  const some = sums.some(({ count }) => count);
  const blank = sums.some(({ blank }) => blank);
  const move = n => () => replace('month', { month: moveMonth(month, n) });
  const line = ({ person, minutes, count }) => `${person.name}: ${count}일, ${hoursText(minutes)}`;
  return screen('한 달 시간', '',
    h('div.block',
      h('div.month',
        button('button', '‹', move(-1), { 'aria-label': '한 달 전' }),
        h('p', h('b', `${y}년 ${m}월`)),
        button('button', '›', move(1), { 'aria-label': '한 달 뒤' })),
      some
        ? h('dl.four', sums.flatMap(({ person, minutes, count }) => [h('dt', mine(person.name), ' ', h('small', `${count}일`)), h('dd', hoursText(minutes))]))
        : h('p.none', '이 달에 적은 근무가 없습니다.')),
    blank && h('p.small', '시간을 적지 않은 근무는 날수에만 들어갑니다.'),
    some && h('a.btn', { href: `/phone/payroll#plan-${month}` }, '이 시간으로 급여 계산하기'),
    some && isIPhone() && standalone() && [ // 홈 화면에 따로 둔 급여대장에서는 이 근무표가 보이지 않을 수 있다
      h('p.small', '급여대장도 홈 화면에 따로 추가해 두었으면, 아래의 단추로 복사한 다음 급여대장의 \'근무표에서 시간 가져오기\'에 붙여 넣으세요.'),
      copyButton('button.btn.line', '급여대장에 넣을 근무표 복사하기', store.text, '복사했습니다. 급여대장의 \'근무표에서 시간 가져오기\'에 붙여 넣으세요.'),
    ],
    some && copyButton('button.btn.line', '글로 복사하기', () => [`${store.data.shop} ${m}월 근무 시간`.trim(), ...sums.filter(({ count }) => count).map(line)].join('\n'), '복사했습니다. 메모나 카카오톡에 붙여 넣으세요.'),
    h('p.small', '근무표에 적은 시간에서 쉬는 시간을 빼고 더했습니다. 실제로 일한 시간이 다르면 그날 칸을 고치세요. 주휴수당과 가산수당은 넣지 않은 시간입니다.'));
}

export function look() {
  const { data } = store;
  const shop = textInput(data.shop, { maxLength: MAX.shop, autocomplete: 'organization', enterkeyhint: 'done', placeholder: '예: 가나카페' });
  shop.addEventListener('input', () => store.change(data => (data.shop = shop.value.trim()), 0));
  return screen('가게 이름과 모양', '',
    autoSaved(),
    h('div.block',
      field('가게 이름', shop, { hint: '근무표 맨 위에 나옵니다. 비워 두면 빠집니다.' }),
      choice('한 주의 시작', [[1, '월요일'], [0, '일요일']], data.first, first => store.change(data => setFirst(data, first), 0)),
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, foot => store.change(data => (data.foot = foot), 0))),
    h('p.small', '작은 글씨는 그림 맨 아래의 \'too-liz.com에서 만든 근무표입니다\'라는 줄입니다. PDF에서는 누르면 이 사이트가 열립니다.'));
}
