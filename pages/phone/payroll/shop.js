// 가게와 급여 주는 날
import { full, isDay } from '../core/day.js';
import { button, choice, dayField, field, h, textInput } from '../core/ui.js';
import { known } from '../papers/model.js';
import { MAX, at, paydayOf } from './model.js';
import { autoSaved, nameOf, picker, redraw, screen, sinceMonth } from './parts.js';
import { month, set, store } from './state.js';

// 다른 도구에 적어 둔 가게 이름. 저장이 막힌 브라우저에서는 읽지 못한다
function otherName() {
  try {
    return known(key => localStorage.getItem(key)).name ?? '';
  }
  catch {
    return '';
  }
}

export function shop() {
  const { data } = store;
  const when = month();
  const rule = at(data.rules, when);
  const name = field('가게 이름', textInput(data.shop, { maxLength: MAX.shop, autocomplete: 'organization', placeholder: '예: 보기카페' }), { hint: '명세서와 급여대장에 나옵니다.' });
  name.input.addEventListener('input', () => set('shop', name.input.value.trim()));
  const other = !data.shop && otherName().slice(0, MAX.shop);

  const { ask, put } = sinceMonth(data.rules, when, rules => set('rules', rules));
  const five = choice('직원 수', [
    [false, '4명까지', '연장, 밤, 휴일에 일한 시간도 그대로 셉니다. 쉬는 공휴일에 돈을 주지 않아도 됩니다(노동절은 줍니다).'],
    [true, '5명 이상', '연장, 밤, 휴일에 일한 시간에 절반을 더 얹고, 공휴일에 쉬어도 돈을 줍니다.'],
  ], rule.five, value => put({ five: value }));

  // ---- 급여 주는 날
  const { next, day } = data.payday;
  const say = h('p.p-say', { role: 'status' });
  const told = () => (say.textContent = `${nameOf(when)} 급여는 ${full(paydayOf(store.data, when))}에 줍니다.`);
  const pay = change => () => {
    set('payday', { ...store.data.payday, ...change() });
    told();
  };
  const days = picker(Array.from({ length: 31 }, (_, i) => [i + 1, i === 30 ? '마지막 날' : `${i + 1}일`]), day, value => pay(() => ({ day: Number(value) }))());
  const which = choice('어느 달', [[false, '같은 달'], [true, '다음 달']], next, value => pay(() => ({ next: value }))());
  const own = data.months[when]?.payday ?? '';
  const only = dayField(`${nameOf(when)}만`, own, { hint: `${nameOf(when)} 급여만 다른 날에 주면 고르세요.` });
  const setOnly = value => store.change((all) => {
    all.months = { ...all.months, [when]: { who: {}, ...all.months[when], payday: value } };
  }, 0);
  only.input.addEventListener('input', () => {
    if (isDay(only.input.value)) {
      setOnly(only.input.value);
      told();
    }
  });
  told();

  return screen('가게와 급여 주는 날', '',
    autoSaved(),
    h('div.block', name, other && h('div.known', button('button', [h('b', other), h('small', '다른 서류에 적은 이름 넣기')], () => {
      set('shop', other);
      redraw();
    })), ask, five),
    h('p.small', '직원 수는 한 달 동안 날마다 일한 사람 수의 평균입니다. 알바도 넣고 사장님은 뺍니다.'),
    h('h2', '급여 주는 날'),
    h('div.block', which, field('며칠', days), say),
    h('details.p-fold', { open: Boolean(own) }, h('summary', '이달만 다른 날에 주기'), h('div.block', only, own && button('button.plain', '정해 둔 날로 되돌리기', () => {
      setOnly('');
      redraw();
    }))),
    h('details.p-fold', { open: rule.split === 5 }, h('summary', '일주일에 6일 나오는 분이 있으면'), h('div.block', choice('주휴수당', [
      [6, '6으로 나누기', '대법원은 나오기로 한 날 수로 나누는 것이 원칙이라고 했습니다.'],
      [5, '5로 나누기', '조금 더 주게 됩니다. 정해서 모두에게 똑같이 하세요.'],
    ], rule.split, value => put({ split: value })))),
    h('div.block', choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, value => set('foot', value))),
    h('p.small', '작은 글씨는 명세서와 급여대장 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다.'));
}
