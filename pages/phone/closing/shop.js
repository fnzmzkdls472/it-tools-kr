// 가게 이름과 결제 방법
import { button, choice, field, h, refresh, textInput } from '../core/ui.js';
import { MAX } from './model.js';
import { autoSaved, mine, screen, tell } from './parts.js';
import { store } from './state.js';

export function shop() {
  const { data } = store;
  const name = field('가게 이름', textInput(data.shop, { maxLength: MAX.shop, autocomplete: 'organization', placeholder: '예: 보기카페' }), { hint: '그림 맨 위에 나옵니다.' });
  name.input.addEventListener('input', () => store.change(data => (data.shop = name.input.value.trim()), 0));

  const drop = way => () => {
    const { ways } = store.data;
    const undo = () => store.change(data => (data.ways = ways), 0);
    store.change(data => (data.ways = ways.filter(one => one !== way)), 0);
    refresh();
    tell(`${way} 칸을 뺐습니다. 전에 적은 마감에는 그대로 있습니다.`, undo);
  };
  return screen('가게 이름과 결제 방법', '',
    autoSaved(),
    h('div.block', name, choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, foot => store.change(data => (data.foot = foot), 0))),
    h('p.small', '작은 글씨는 그림 맨 아래의 \'too-liz.com에서 만든 마감 정산표입니다\'라는 줄입니다.'),
    h('h2', '매출을 적는 칸'),
    h('div.block.ways',
      h('p', h('span', '현금')),
      data.ways.map(way => h('p', mine(way), button('button.drop', '빼기', drop(way), { 'aria-label': `${way} 빼기` })))),
    h('p.small', '칸을 더하는 것은 마감을 적는 화면의 \'오늘 매출\'에서 합니다.'));
}
