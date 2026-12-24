// 우리 가게와 상품, 그리고 손님에게 보낼 주문 양식
import { comma } from '../core/money.js';
import { button, field, go, h, longInput, textInput } from '../core/ui.js';
import { MANY, MAX, askText, phoneText, renames, strangers } from './model.js';
import { autoSaved, copyButton, link, mine, redraw, screen, tell } from './parts.js';
import { editAll, putShop, store, waiting } from './state.js';
import { courierField } from './tracks.js';

const FEW = 8;

export function shop() {
  const { shop, orders } = store.data;
  const auto = (label, key, input, hint) => {
    const row = field(label, input, { hint });
    row.input.addEventListener('input', () => putShop({ [key]: row.input.value.replace(/\s*\n\s*/g, ' ').trim() }));
    return row;
  };
  const phone = auto('전화', 'phone', textInput(shop.phone, { inputmode: 'tel', maxLength: MAX.phone }));
  phone.input.addEventListener('blur', () => {
    phone.input.value = phoneText(phone.input.value);
    putShop({ phone: phone.input.value });
  });

  // ---- 상품. 적은 이름으로 택배 엑셀에 적힌다
  const [rows, names, match] = [h('div'), h('div.known'), h('div')];
  let list = shop.products.map(x => ({ ...x }));
  const save = () => putShop({ products: list.map(x => ({ name: x.name.trim(), also: x.also.trim() })).filter(x => x.name) });
  // 보낼 주문에 다르게 적힌 상품 이름을 적어 둔 이름으로 맞춘다
  function drawMatch() {
    const changes = renames(waiting(), store.data.shop.products);
    match.replaceChildren(...changes.length
      ? [button('button.btn.line', `보낼 주문 ${comma(changes.length)}건의 상품 이름 맞추기`, () => {
          const undo = editAll(changes.map(([id, items]) => [id, { items }]));
          redraw();
          tell(`${comma(changes.length)}건의 상품 이름을 맞추었습니다.`, undo);
        })]
      : []);
  }
  function drawNames() {
    const some = strangers(orders, list).slice(0, FEW);
    names.replaceChildren(...some.length && list.length < MANY.products
      ? [h('p', '주문에 나온 이름입니다. 누르면 넣습니다.'), ...some.map(x => button('button', mine(x), () => add(x)))]
      : []);
  }
  function add(name, focus = false) {
    list.push({ name, also: '' });
    save();
    draw();
    focus && rows.lastElementChild.querySelector('input').focus();
  }
  function draw() {
    rows.replaceChildren(...list.map((x) => {
      const [name, also] = [
        textInput(x.name, { 'aria-label': '상품 이름', 'placeholder': '예: 감귤 5kg', 'maxLength': MAX.item }),
        textInput(x.also, { 'aria-label': `${x.name || '상품'}을 다르게 부르는 말`, 'placeholder': '다르게 부르는 말 (없으면 비움)', 'maxLength': MAX.also }),
      ];
      const put = () => {
        [x.name, x.also] = [name.value, also.value];
        save();
        drawMatch();
      };
      [name, also].forEach(y => y.addEventListener('input', put));
      return h('div.item', h('div.in', name), button('button.drop', '빼기', () => {
        list = list.filter(y => y !== x);
        save();
        draw();
      }, { 'aria-label': `${x.name || '상품'} 빼기` }), h('div.in.p-also', also));
    }));
    drawNames();
    drawMatch();
  }
  draw();

  return screen('우리 가게와 상품', '',
    autoSaved(),
    h('h2', '상품'),
    h('p.small', '적어 두면 손님이 ‘5키로 두 개’처럼 짧게 써도 알아봅니다. 여러 가지로 부르는 상품은 부르는 말을 쉼표로 나누어 적으세요.'),
    h('div.block.p-items', rows, button('button.add', '＋ 상품 더하기', () => add('', true)), names),
    match,
    h('h2', '보내는 분'),
    h('p.small', '택배 엑셀의 보내는 분 칸과, 송장번호를 알리는 글에 들어갑니다.'),
    h('div.block',
      auto('가게 이름', 'name', textInput(shop.name, { autocomplete: 'organization', maxLength: MAX.name, placeholder: '예: 보기농장' })),
      phone,
      auto('주소', 'address', longInput(shop.address, { maxLength: MAX.address })),
      auto('우편번호', 'zip', textInput(shop.zip, { inputmode: 'numeric', maxLength: MAX.zip }))),
    h('h2', '택배사'),
    h('div.block', courierField()),
    h('h2', '카톡에서 쓰는 이름'),
    h('div.block', auto('내 이름', 'me', textInput(shop.me, { maxLength: MAX.name }), '대화를 통째로 넣을 때, 사장님이 쓴 글을 빼고 읽습니다.')));
}

// 손님에게 보낼 주문 양식. 손님이 채워서 보내면 그대로 읽힌다
export function ask() {
  const { shop } = store.data;
  const text = askText(shop);
  return screen('손님에게 보낼 주문 양식', '',
    h('p.say', '이 글을 복사해 손님에게 보내세요. 손님이 채워서 보낸 글을 ‘주문 글 넣기’에 넣으면 됩니다.'),
    h('div.block', h('p.p-raw', mine(text))),
    copyButton('button.btn', '양식 복사하기', () => text, '복사했습니다. 카톡이나 문자에 붙여 넣으세요.'),
    h('div.more', link(shop.products.length ? '상품 고치기' : '상품 적어 두기', shop.products.length ? '양식의 ‘고르실 것’이 바뀝니다' : '양식에 ‘고르실 것’이 함께 나와서 손님이 고르기 쉽습니다', () => go('shop'))));
}
