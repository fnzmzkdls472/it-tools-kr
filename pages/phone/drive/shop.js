// 회사 이름과 서류의 모양, 차들
import { button, choice, field, go, h, textInput } from '../core/ui.js';
import { MAX, TITLES, signers } from './model.js';
import { autoSaved, link, screen } from './parts.js';
import { store } from './state.js';

const put = (name, value) => store.change(data => (data[name] = value), 0);

export function shop() {
  const { cars, trips, ...data } = store.data;
  const text = (label, name, props, hint) => {
    const row = field(label, textInput(data[name], { maxLength: MAX[name], ...props }), { hint });
    row.input.addEventListener('input', () => put(name, row.input.value.trim()));
    return row;
  };
  const no = text('사업자 등록번호', 'no', { inputmode: 'numeric', placeholder: '숫자 열 자리' }, '');
  no.input.addEventListener('blur', () => {
    no.input.value = no.input.value.trim().replace(/^(\d{3})-?(\d{2})-?(\d{5})$/, '$1-$2-$3');
    put('no', no.input.value);
  });
  const sign = text('결재 칸', 'sign', { placeholder: '예: 담당, 대표' }, '');
  const signHint = () => {
    const names = signers(sign.input.value);
    sign.say(names.length ? `서류 오른쪽 위에 ${names.join(', ')} 칸이 나옵니다.` : '비워 두면 나오지 않습니다. 쉼표로 나누어 적습니다.');
  };
  sign.input.addEventListener('input', signHint);
  signHint();

  return screen('회사와 차', '',
    autoSaved(),
    h('div.block',
      text('회사 이름', 'name', { autocomplete: 'organization', placeholder: '예: 보기상사' }, '서류의 상호 칸에 들어갑니다.'),
      no,
      choice('서류 이름', [['tax', '운행기록부', `'${TITLES.tax}'로 나옵니다. 세금 신고에 쓰는 이름입니다.`], ['log', '운행일지', `'${TITLES.log}'로 나옵니다. 회사에서 관리하려고 쓸 때 고르세요.`]], data.title, title => put('title', title)),
      sign,
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, foot => put('foot', foot))),
    h('p.small', '작은 글씨는 서류 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다.'),
    h('h2', '차'),
    h('div.more', cars.map(({ id, plate, kind }) => link(plate || '차 번호 없음', [kind, `운행 ${trips.filter(({ car }) => car === id).length}개`].filter(Boolean).join(', '), () => go('car', { id })))),
    button('button.btn.line', '＋ 차 더하기', () => go('car')));
}
