// 찾아간 것과 가게 정보
import { moveDay, today } from '../core/day.js';
import { button, choice, field, h, longInput, refresh, textInput } from '../core/ui.js';
import { MAX, phoneText, rulesOf, slipName } from './model.js';
import { autoSaved, line, screen, shopChoice, tell } from './parts.js';
import { dropBefore, store } from './state.js';

const MOST = 50;
const YEAR = 365;

export function past() {
  const list = store.data.tickets.filter(({ out }) => out).sort((a, b) => (a.out < b.out ? 1 : a.out > b.out ? -1 : 0));
  const before = moveDay(today(), -YEAR);
  const old = list.filter(({ out }) => out < before).length;
  return screen('찾아간 것', '',
    h('p.small', list.length ? `모두 ${list.length}개입니다.${list.length > MOST ? ` 새것부터 ${MOST}개만 보입니다. 나머지는 첫 화면의 '찾기'에서 찾으세요.` : ''}` : '아직 찾아간 것이 없습니다.'),
    list.length > 0 && h('div.block.jobs', list.slice(0, MOST).map(ticket => line(ticket))),
    old > 0 && [
      h('p.small', `찾아간 지 1년이 넘은 것이 ${old}개 있습니다. 이제 보지 않는다면 손님 정보와 사진이 남지 않게 지우세요.`),
      button('button.btn.line', '1년 넘은 것 지우기', () => {
        const undo = dropBefore(before);
        refresh();
        tell(`${old}개를 지웠습니다.`, undo);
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

  // 넣을 말은 고치기 전까지 가게에 맞는 것이 나온다
  const rules = field('넣을 말', longInput(rulesOf(store.data.shop), { maxLength: MAX.rules }));
  function say() {
    rules.say([`${slipName(store.data.shop)} 아래쪽에 나옵니다. 가게에 맞게 고치세요. `, store.data.shop.rules !== null && button('button', '처음 글로', () => {
      put('rules', null);
      showRules();
    })].filter(Boolean));
  }
  function showRules() {
    const { shop } = store.data;
    rules.input.value = rulesOf(shop);
    rules.input.style.height = 'auto';
    rules.input.style.height = `${rules.input.scrollHeight}px`;
    say();
  }
  rules.input.addEventListener('input', () => {
    put('rules', rules.input.value.trim());
    say();
  });
  say();
  return screen('가게 정보', '',
    autoSaved(),
    h('div.block',
      shopChoice(store.data.shop.trade, (key) => {
        put('trade', key);
        showRules();
      }),
      auto('가게 이름', 'name', textInput, { autocomplete: 'organization', placeholder: '예: 보기세탁소' }, '손님에게 보내는 그림 맨 위에 나옵니다.'),
      phone,
      auto('주소', 'place', longInput, { placeholder: '예: 보기시 보기로 12, 1층' }),
      auto('여는 시간', 'hours', longInput, { placeholder: '예: 평일 8시~20시, 일요일은 쉽니다' }, '다 됐다고 알리는 글에도 들어갑니다.'),
      rules,
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], store.data.shop.foot, foot => put('foot', foot))),
    h('p.small', '작은 글씨는 그림 맨 아래의 \'too-liz.com에서 만든\'으로 시작하는 줄입니다.'));
}
