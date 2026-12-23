// 표에 나올 가게 이름과 작은 글씨
import { choice, field, h, textInput } from '../core/ui.js';
import { MAX } from './model.js';
import { autoSaved, screen } from './parts.js';
import { setFoot, setShop, store } from './state.js';

export function shop() {
  const { data } = store;
  const name = field('가게 이름', textInput(data.shop, { maxLength: MAX.shop, autocomplete: 'organization', enterkeyhint: 'done', placeholder: '예: 보기식당' }), { hint: '점검표의 \'상호\'에 나옵니다.' });
  name.input.addEventListener('input', () => setShop(name.input.value.trim()));
  return screen('가게 이름', '', autoSaved(),
    h('div.block', name, choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, setFoot)),
    h('p.small', '작은 글씨는 점검표 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다.'));
}
