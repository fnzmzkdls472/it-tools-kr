// 내 정보: 명세서의 보내는 곳, 도장, 셈하는 방법
import { choice, field, h, refresh } from '../core/ui.js';
import { autoField, autoSaved, numberField, screen, tell } from './parts.js';
import { photoSeal } from './seal.js';
import { setMonth, store } from './state.js';

// at: 처음 보일 곳. 'account' 입금 계좌, 'seal' 도장, 'vat' 셈하는 방법
export function me({ at } = {}) {
  const now = store.data.me;
  const find = data => data.me;
  const here = (name, props) => ({ ...props, 'data-focus': at === name ? '' : undefined });
  const text = (label, key, props) => autoField(label, key, find, here(key, props));
  const title = (name, words) => h('h2', here(name, { tabIndex: -1 }), words);
  const set = (key, value) => store.change((data) => {
    data.me[key] = value;
  }, 0);

  // 셈하는 방법을 바꾸면 전에 적은 줄의 금액도 바뀐다. 묻지 않고 바꾸되 되돌릴 수 있게 한다
  const rule = key => (value) => {
    const old = store.data.me[key];
    set(key, value);
    setMonth(''); // 마감하는 날이 바뀌면 이번 달이 달라질 수 있다
    refresh();
    if (store.data.rows.length) {
      tell('모든 거래처의 전에 적은 줄까지 다시 셈했습니다.', () => set(key, old));
    }
  };

  const vat = choice('부가세', [
    ['out', '따로 더함', '단가 10,000원이면 세액 1,000원을 더해 11,000원입니다.'],
    ['in', '단가에 포함', '단가 11,000원이면 공급가액 10,000원과 세액 1,000원으로 나눕니다.'],
    ['none', '적지 않음', '명세서에 세액 칸이 없습니다. 세액을 적지 않는 곳에 맞습니다.'],
  ], now.vat, rule('vat'));
  const cents = choice('원 미만', [[true, '반올림'], [false, '버림']].map(option => [...option, '세액에 1원 미만이 나올 때 씁니다. 거래처와 같은 쪽으로 맞추세요.']), now.up, rule('up'));
  const close = field('마감하는 날', h('select', {
    onchange: event => rule('close')(Number(event.target.value)),
  }, h('option', { value: '0' }, '말일'), Array.from({ length: 28 }, (_, i) => h('option', { value: `${i + 1}`, selected: i + 1 === now.close }, `${i + 1}일`))),
  { hint: '25일로 고르면 12월분은 11월 26일부터 12월 25일까지입니다.' });

  return screen('내 정보', '',
    autoSaved(),
    h('p.say', '명세서의 보내는 곳에 나옵니다. 비워 두면 빠집니다.'),
    h('div.block',
      text('상호', 'name', { autocomplete: 'organization' }),
      text('대표자', 'owner'),
      numberField(find),
      text('주소', 'address'),
      text('업태', 'trade'),
      text('종목', 'goods'),
      text('전화', 'phone', { type: 'tel' }),
      text('입금 계좌', 'account', { placeholder: '예: 은행 계좌번호 이름' })),
    title('seal', '도장'),
    seal(now, set),
    title('vat', '셈하는 방법'),
    h('p.say', '모든 거래처에 똑같이 쓰고, 전에 적은 줄의 금액도 함께 바뀝니다. 처음에 정하고 그대로 쓰세요.'),
    h('div.block', vat, now.vat !== 'none' && cents, close),
    h('h2', '명세서 맨 아래'),
    h('div.block', choice('작은 글씨', [[true, '넣기'], [false, '빼기']], now.foot, value => set('foot', value))),
    h('p.small', '\'too-liz.com에서 만든 명세서입니다\'라는 줄입니다. PDF에서 누르면 too-liz.com이 열립니다.'));
}

function seal(now, set) {
  const picture = h('img.stamp', { src: now.photo || undefined, alt: '고른 도장', hidden: !now.photo, onerror: () => (picture.hidden = true) }); // 망가진 사진은 보이지 않는다
  const say = h('p.small', { role: 'status' });
  const input = h('input', { type: 'file', accept: 'image/*' });
  input.addEventListener('change', async () => {
    say.textContent = '도장만 남기고 있습니다.';
    try {
      const photo = await photoSeal(input.files[0]);
      set('photo', photo);
      picture.src = photo;
      picture.hidden = false;
      say.textContent = '바탕을 지웠습니다. 명세서에 이렇게 들어갑니다.';
    }
    catch (error) {
      say.textContent = error.message;
    }
    input.value = '';
  });
  const photo = h('div.photo', { hidden: now.seal !== 'photo' }, picture, h('label.btn.line', input, '도장 사진 고르기'), say);
  return h('div.block', choice('도장', [
    ['', '없음', '도장 자리에 (인)이라고 나옵니다.'],
    ['name', '이름으로', '대표자 이름으로 동그란 도장을 만들어 넣습니다. 대표자가 비어 있으면 상호로 만듭니다.'],
    ['photo', '사진에서', '흰 종이에 찍은 도장의 사진을 고르세요. 종이는 지우고 도장만 남깁니다.'],
  ], now.seal, (value) => {
    set('seal', value);
    photo.hidden = value !== 'photo';
  }), photo);
}
