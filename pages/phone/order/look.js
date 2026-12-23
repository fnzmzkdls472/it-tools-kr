// 달력과 지난 주문 찾기, 가게 정보
import { moveDay, moveMonth, parts, today } from '../core/day.js';
import { button, choice, field, go, h, longInput, refresh, replace, textInput } from '../core/ui.js';
import { MAX, bill, monthWeeks, phoneText, search } from './model.js';
import { autoSaved, calendar, line, screen, tell, won } from './parts.js';
import { dropBefore, store } from './state.js';

const MOST = 50; // 찾은 것을 몇 건까지 보일지
const YEAR = 365;
let words = ''; // 찾던 말. 주문을 보고 돌아와도 그대로 둔다

export function look({ month = today().slice(0, 7) }) {
  const [y, m] = parts(month);
  const { orders } = store.data;
  const mine = orders.filter(({ day }) => day.startsWith(month));
  const total = mine.reduce((sum, order) => sum + bill(order).total, 0);
  const before = moveDay(today(), -YEAR);
  const old = orders.filter(({ day }) => day < before).length;
  const move = n => () => replace('look', { month: moveMonth(month, n) });

  const input = textInput(words, { enterkeyhint: 'search', placeholder: '이름, 전화번호, 품목' });
  const found = h('div', { role: 'status' });
  function find() {
    words = input.value;
    const list = search(store.data, words);
    found.replaceChildren(...!words.trim()
      ? []
      : list.length
        ? [h('div.block.orders', list.slice(0, MOST).map(order => line(order, true))), list.length > MOST ? h('p.small', `새것부터 ${MOST}건만 보입니다. 모두 ${list.length}건입니다.`) : '']
        : [h('p.small', '찾는 주문이 없습니다.')]);
  }
  input.addEventListener('input', find);
  find();

  return screen('달력과 지난 주문', '',
    h('div.block', field('찾기', input)),
    found,
    h('div.block.gap',
      h('div.month',
        button('button', '‹', move(-1), { 'aria-label': '한 달 전' }),
        h('p', h('b', `${y}년 ${m}월`)),
        button('button', '›', move(1), { 'aria-label': '한 달 뒤' })),
      calendar(monthWeeks(month), { picked: today(), dim: day => !day.startsWith(month), choose: day => go('day', { day }) }),
      h('dl.total', h('dt', mine.length ? `주문 ${mine.length}건` : '주문 없음'), total > 0 && h('dd', won(total)))),
    h('p.small', '날을 누르면 그날 주문이 나옵니다.'),
    old > 0 && [
      h('p.small', `1년이 넘은 주문이 ${old}건 있습니다. 이제 보지 않는다면 손님 정보가 남지 않게 지우세요.`),
      button('button.btn.line', '1년 넘은 주문 지우기', () => {
        const undo = dropBefore(before);
        refresh();
        tell(`${old}건을 지웠습니다.`, undo);
      }),
    ]);
}

export function shop() {
  const put = (key, value) => store.change(data => (data.shop[key] = value), 0);
  const auto = (label, key, make, props, hint) => {
    const row = field(label, make(store.data.shop[key], { maxLength: MAX[key], ...props }), { hint });
    row.input.addEventListener('input', () => put(key, row.input.value.trim()));
    return row;
  };
  const phone = auto('전화', 'phone', textInput, { inputmode: 'tel' });
  phone.input.addEventListener('blur', () => put('phone', phone.input.value = phoneText(phone.input.value)));
  return screen('가게 정보', '',
    autoSaved(),
    h('div.block',
      auto('가게 이름', 'name', textInput, { autocomplete: 'organization', placeholder: '예: 보기떡집' }, '손님에게 보내는 그림 맨 위에 나옵니다.'),
      phone,
      auto('입금 계좌', 'account', longInput, { placeholder: '은행, 번호, 예금주' }, '남은 돈이 있을 때만 나옵니다.'),
      auto('늘 넣을 말', 'words', longInput, { placeholder: '예: 찾으러 오실 때 이 그림을 보여 주세요' }, '확인 그림과 문자의 아래쪽에 나옵니다.'),
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], store.data.shop.foot, foot => put('foot', foot))),
    h('p.small', '작은 글씨는 그림 맨 아래의 \'too-liz.com에서 만든 주문 확인입니다\'라는 줄입니다.'));
}
