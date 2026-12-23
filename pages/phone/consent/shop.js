// 가게 이름과 전화. 손님 화면과 종이에 나온다
import { phoneText } from '../core/phone.js';
import { choice, field, h, longInput, textInput } from '../core/ui.js';
import { MAX } from './model.js';
import { autoSaved, screen } from './parts.js';
import { store } from './state.js';

const put = (name, value) => store.change(data => (data[name] = value), 0);

export function shop() {
  const { data } = store;
  const text = (label, name, input, hint) => {
    const row = field(label, input(data[name], { maxLength: MAX[name] }), { hint });
    row.input.addEventListener('input', () => put(name, row.input.value.trim()));
    return row;
  };
  const tel = text('전화', 'tel', (value, props) => textInput(value, { ...props, type: 'tel', placeholder: '예: 02-123-4567' }), '손님이 동의를 거두거나 지워 달라고 할 때 전화할 곳입니다.');
  tel.input.addEventListener('blur', () => {
    tel.input.value = phoneText(tel.input.value);
    put('tel', tel.input.value);
  });
  return screen('가게 이름과 전화', '',
    autoSaved(),
    h('div.block',
      text('가게 이름', 'shop', (value, props) => textInput(value, { ...props, 'autocomplete': 'organization', 'placeholder': '예: 보기 애견미용', 'data-focus': value ? undefined : '' }), '손님 화면과 종이의 맨 위에 나옵니다.'),
      tel,
      text('주소, 등록번호', 'about', (value, props) => longInput(value, { ...props, placeholder: '안 적어도 됩니다' }), '종이의 맨 아래에 나옵니다. 애견 호텔이면 영업 등록번호와 주소를 적으세요.'),
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, foot => put('foot', foot))),
    h('p.small', '작은 글씨는 종이 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다. 이미 받은 동의서에는 그때의 가게 이름과 전화가 그대로 남습니다.'));
}
