// 확인 그림과 하루치 주문표를 그려서 보여 주고 보낸다
import { clock, korean, today, weekday } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { fileName, save, send } from '../core/send.js';
import { button, go, h } from '../core/ui.js';
import { WIDE, WIDTH, slip, wall as wallOf } from './draw.js';
import { bill, message, nameOf, onDay } from './model.js';
import { byText } from './order.js';
import { copyButton, gone, link, screen } from './parts.js';
import { edit, orderOf, store } from './state.js';

export const slipPapers = (order, shop, when) => papers(JSON.stringify(['slip', order, shop, when]), WIDTH, p => slip(p, order, shop, { when }), `${nameOf(order)} 주문 확인`);
export const wallPapers = (day, orders, shop, when) => papers(JSON.stringify(['wall', day, orders, shop, when]), WIDE, p => wallOf(p, day, orders, shop, { when }), `${korean(day)} 주문표`);

export const zoom = zoomer(screen);

const nameTip = () => !store.data.shop.name && h('div.notice.tip', h('p', '가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop'))));

export function sheet({ id }) {
  const order = orderOf(id);
  if (!order) {
    return gone();
  }
  const { shop } = store.data;
  const { told } = order; // 보내고 나서도 이 화면의 그림은 그대로다
  const picture = slipPapers({ ...order, told: '', given: '' }, shop, korean(order.wrote || today()));
  const owed = bill(order).left > 0;
  return screen('주문 확인 보내기', '',
    nameTip(),
    told && h('p.small', `${korean(told)}에 보냈습니다.`),
    h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    picture,
    copyButton('button.plain', '글로 복사하기', () => message(order, shop), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    h('div.more', link('가게 정보', owed && !shop.account ? '입금 계좌를 적으면 남은 돈과 함께 나옵니다' : '가게 이름, 전화, 입금 계좌, 늘 넣을 말', () => go('shop'))),
    sending(picture, fileName(`${shop.name} 주문 확인 ${nameOf(order)} ${korean(order.day)}`), [
      ['button.btn', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'png'],
    ], { extra: byText(order, 'a.btn.line'), done: saved => !(saved && order.told) && edit(id, { told: today() }, 0) }));
}

export function wall({ day }) {
  const orders = day ? onDay(store.data, day) : [];
  if (!orders.length) {
    return gone();
  }
  const { shop } = store.data;
  const picture = wallPapers(day, orders, shop, `${korean(today())} ${clock()}`);
  return screen([`${korean(day)} ${weekday(day)}요일`, h('small', '주문표')], '',
    h('p.small', '손님 이름과 전화번호가 들어 있습니다. 가게 안에서만 쓰세요.'),
    picture,
    sending(picture, fileName(`${shop.name} 주문표 ${korean(day)}`), [
      ['button.btn', 'A4 PDF로 보내기', send, 'pdf'],
      ['button.btn.line', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
    ]));
}
