// 송장번호 알리기: 보냈다는 글을 문자로 보내거나 복사해서 카톡에 붙인다
import { korean, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { digits } from '../core/phone.js';
import { button, go, h, refresh } from '../core/ui.js';
import { callOf, isMobile, itemsText, nameOf, shippedText, trackText } from './model.js';
import { copyButton, mine, screen, tell } from './parts.js';
import { edit, mark, store } from './state.js';

const MOST = 50;

// 문자 앱을 여는 줄. 알릴 글을 담아 둔다. 누르면 알린 것으로 적는다
export function byText(order, look, after = () => {}) {
  const phone = callOf(order);
  return isMobile(phone) && h(`${look}.on-phone`, {
    href: `sms:${digits(phone)}?&body=${encodeURIComponent(shippedText(order, store.data.shop))}`,
    onclick() {
      edit(order.id, { told: today() }, 0);
      after();
    },
  }, '문자로 알리기');
}
// 알릴 글을 복사하는 단추. 복사하면 알린 것으로 적는다
export function copyTold(order, look, after = () => {}) {
  return copyButton(look, '알릴 글 복사', () => {
    edit(order.id, { told: today() }, 0);
    setTimeout(after, 1500); // 복사했다는 말을 읽을 사이를 둔다
    return shippedText(order, store.data.shop);
  }, '복사했습니다. 카톡에서 그분의 대화에 붙여 넣으세요.');
}

export function tellAll() {
  const list = store.data.orders.filter(x => x.sent && x.track && !x.told);
  const done = store.data.orders.filter(x => x.told === today());
  return screen('송장번호 알리기', '',
    h('p.say', list.length ? `${comma(list.length)}분에게 아직 알리지 않았습니다.` : '알릴 분이 없습니다. 송장번호를 넣으면 여기에 나옵니다.'),
    !store.data.shop.name && list.length > 0 && h('div.notice.tip', h('p', '글의 첫머리에 넣을 가게 이름을 아직 적지 않았습니다. ', button('button', '가게 이름 적기', () => go('shop')))),
    ...list.slice(0, MOST).map(x => h('div.block.p-tell',
      button('button.p-line', [h('b', mine(nameOf(x))), h('span', mine(itemsText(x.items))), h('small', `송장 ${trackText(x.track)}${x.from.name ? `, 주문하신 분 ${x.from.name}` : ''}`)], () => go('order', { id: x.id })),
      h('div.acts', byText(x, 'a.btn', () => setTimeout(refresh, 800)), copyTold(x, 'button.btn.line', refresh)))),
    list.length > MOST && h('p.small', `앞의 ${MOST}분만 보입니다. 알린 분은 빠지고 다음 분이 나옵니다.`),
    list.length > 1 && button('button.plain', '모두 알린 것으로 하기', () => {
      const undo = mark(list.map(x => x.id), { told: today() });
      refresh();
      tell(`${comma(list.length)}분을 알린 것으로 했습니다.`, undo);
    }),
    done.length > 0 && h('p.small', `오늘(${korean(today())}) 알린 분은 ${comma(done.length)}분입니다.`));
}
