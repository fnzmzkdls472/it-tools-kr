// 우리 학원: 증명서 위쪽과 '확인자' 자리에 나올 것. 한 번 적으면 모든 증명서에 나온다
import { drawing, unpack } from '../core/ink.js';
import { signing } from '../core/signing.js';
import { button, choice, field, finish, form, go, h, longInput, textInput } from '../core/ui.js';
import { known } from '../papers/model.js';
import { photoSeal } from '../statement/seal.js';
import { KINDS, MAX, goodNumber, hasShop, numberText } from './model.js';
import { autoSaved, mine, redraw, screen } from './parts.js';
import { set, setShop, store } from './state.js';

export function kindChoice(pick) {
  return choice('하는 일', Object.entries(KINDS).map(([key, { name, hint }]) => [key, name, hint]), store.data.kind, (kind) => {
    set('kind', kind);
    pick?.(kind);
  });
}

function auto(label, key, make, props, hint) {
  const row = field(label, make(store.data.shop[key], { maxLength: MAX[key], ...props }), { hint });
  row.input.addEventListener('input', () => setShop({ [key]: row.input.value.trim() }));
  return row;
}

// 등록번호는 숫자만 적어도 000-00-00000 꼴로 바꾸고, 숫자를 잘못 적은 것 같으면 알린다
function numberRow() {
  const hint = '학원 등록번호가 아니라 사업자등록증에 있는 번호입니다.';
  const row = auto('사업자 등록번호', 'number', textInput, { inputmode: 'numeric', placeholder: '000-00-00000' }, hint);
  const look = () => {
    const text = row.input.value.trim();
    row.say(goodNumber(text) === false ? '숫자가 하나 틀린 것 같습니다. 등록증을 다시 보세요.' : text && goodNumber(text) === undefined ? '사업자등록번호는 숫자 10개입니다.' : hint);
  };
  row.input.addEventListener('blur', () => {
    row.input.value = numberText(row.input.value);
    setShop({ number: row.input.value.trim() });
    look();
  });
  look();
  return row;
}

// ---- 도장이나 서명
function seal() {
  const { data } = store;
  const picture = h('img.stamp', { src: data.photo || undefined, alt: '고른 도장', hidden: !data.photo, onerror: () => (picture.hidden = true) }); // 망가진 그림은 보이지 않는다
  const say = h('p.small', { role: 'status' });
  const input = h('input', { type: 'file', accept: 'image/*' });
  input.addEventListener('change', async () => {
    say.textContent = '도장만 남기고 있습니다.';
    try {
      const photo = await photoSeal(input.files[0]);
      set('photo', photo);
      picture.src = photo;
      picture.hidden = false;
      say.textContent = '바탕을 지웠습니다. 증명서에 이렇게 들어갑니다.';
    }
    catch (error) {
      say.textContent = error.message;
    }
    input.value = '';
  });
  const more = {
    photo: () => h('div.photo', picture, h('label.btn.line', input, data.photo ? '다른 도장 사진 고르기' : '도장 사진 고르기'), say),
    ink: () => h('div.photo', data.ink && h('div.t-ink', drawing(unpack(data.ink))), button('button.btn.line', data.ink ? '서명 다시 하기' : '서명하기', () => go('sign'))),
  }[data.seal];
  return h('div.block', choice('도장이나 서명', [
    ['', '종이에 직접', '인쇄한 다음 확인자 자리에 도장을 찍거나 서명합니다.'],
    ['photo', '도장 사진', '흰 종이에 찍은 도장의 사진을 고르세요. 종이는 지우고 도장만 남깁니다.'],
    ['ink', '손가락 서명', '대표자가 손가락으로 서명합니다. 모든 증명서에 들어갑니다.'],
  ], data.seal, (value) => {
    set('seal', value);
    redraw();
  }), more?.());
}
export function sign() {
  const { shop, ink } = store.data;
  return signing([h('p.signer', h('b', mine(shop.owner || shop.name))), h('p', '교육비납입증명서의 확인자 자리에 들어갑니다.')], ink, made => set('ink', made));
}

// next: 증명서를 만들려다 온 것이면 [화면, 값]. 다 적고 그리로 간다
export function shop({ next }) {
  const { data } = store;
  let told = '';
  if (!hasShop(data.shop)) { // 다른 서류에 벌써 적은 것이 있으면 넣어 둔다
    const old = known(key => localStorage.getItem(key));
    const found = Object.entries({ name: old.name, number: old.bizno, owner: old.owner, phone: old.tel, address: old.addr }).filter(([key, value]) => value && !data.shop[key]);
    if (found.length) {
      setShop(Object.fromEntries(found.map(([key, value]) => [key, value.slice(0, MAX[key])])));
      told = '다른 서류에 적어 둔 것을 넣었습니다. 맞는지 보세요.';
    }
  }
  const name = auto('상호', 'name', textInput, { autocomplete: 'organization', placeholder: '예: 하늘태권도장' }, '사업자등록증에 적힌 이름입니다.');
  const rows = [
    name,
    numberRow(),
    auto('대표자', 'owner', textInput, { autocomplete: 'name', placeholder: '예: 김대표' }),
    auto('전화번호', 'phone', textInput, { inputmode: 'tel', autocomplete: 'tel', placeholder: '예: 02-123-4567' }),
    auto('주소', 'address', longInput, { autocomplete: 'street-address', placeholder: '예: 서울시 보기구 보기로 12, 2층' }),
  ];
  const kind = kindChoice();
  if (next) {
    const save = () => {
      if (!store.data.shop.name) {
        return name.say('증명서에 나올 상호를 적으세요.', true);
      }
      if (!store.data.kind) {
        kind.scrollIntoView?.({ block: 'center' });
        return kind.say('하나를 고르세요. 증명서의 종류 칸에 들어갑니다.', true);
      }
      finish(...next);
    };
    return screen('우리 학원', '',
      h('p.say', told || '증명서 위쪽에 나올 것입니다. 한 번만 적으면 됩니다.'),
      form(save, h('div.block', rows), h('div.block', kind), seal(), h('div.dock', h('button.btn', { type: 'submit' }, '증명서 보기'))));
  }
  return screen('우리 학원', '', told ? h('p.say', told) : autoSaved(),
    form(() => {}, h('div.block', rows), h('div.block', kind), seal()),
    h('div.block.t-gap', choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, value => set('foot', value))),
    h('p.small', '작은 글씨는 증명서 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다.'));
}
