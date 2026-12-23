// 다가오는 주문. 날마다 모아 보이고, 날을 누르면 그날 만들 것이 나온다
import { korean, today, weekday } from '../core/day.js';
import { comma } from '../core/money.js';
import { button, go, h, jump, refresh } from '../core/ui.js';
import { bill, coming, dayWord, onDay, owed, owing, toMake } from './model.js';
import { alarm, comeBack, itemWords, line, link, mine, moveOut, screen, tell, won } from './parts.js';
import { handOver, store } from './state.js';

const ROWS = 80; // 목록에 주문을 이만큼 적고 나면, 그 뒤의 날은 몇 건인지와 만들 것만 보인다

// 하루가 끝나고 여러 주문을 한 번에 드린 것으로 하는 단추
function finish(orders) {
  const all = paid => () => {
    const undo = handOver(orders, paid);
    refresh();
    tell(`${orders.length}건을 ${paid ? '드리고 돈도 받은' : '드린'} 것으로 했습니다.`, undo);
  };
  return orders.length > 1 && h('div.acts', owed(orders) > 0
    ? [button('button.btn.line', '모두 드리고 돈도 받음', all(true)), button('button.btn.line', '모두 드리기만 함', all(false))]
    : button('button.btn.line', '모두 드린 것으로 하기', all(false)));
}

export function board() {
  const now = today();
  const { data, changes, filed } = store;
  const { late, days } = coming(data, now);
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다

  const head = ([day, orders]) => {
    const make = toMake(orders);
    const title = [h('b', dayWord(day, now)), ` ${korean(day)} ${weekday(day)}요일`];
    return orders.length
      ? button('button.date', [h('span', title), h('em', `${orders.length}건`), make.length > 0 && h('small', '만들 것: ', itemWords(make))], () => go('day', { day }))
      : h('p.date', h('span', title), h('em', '없음'));
  };
  let shown = 0;
  const group = ([day, orders]) => {
    const full = shown > 0 && shown + orders.length > ROWS;
    shown += orders.length;
    return [head([day, orders]), full ? '' : orders.map(order => line(order))];
  };
  const unpaid = owing(data);
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '주문 목록'), moveOut(), alarm(),
    late.length > 0 && h('div.block.orders.late',
      h('p.date', h('span', h('b', '날이 지난 주문'), ' 아직 드리지 않았습니다')),
      late.map(order => line(order, true))),
    finish(late),
    h('div.block.orders', days.map(group).flat(2)),
    days.length === 1 && !days[0][1].length && h('p.small', '다가오는 주문이 없습니다. 아래의 단추를 눌러 적으세요.'),
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      unpaid.length > 0 && link('드렸지만 돈이 남은 주문', `${unpaid.length}건, 모두 ${won(owed(unpaid))}`, () => go('unpaid')),
      link('달력과 지난 주문', '날마다 몇 건인지 보고, 이름이나 번호로 찾습니다', () => go('look')),
      link('가게 정보', data.shop.name ? '가게 이름, 전화, 입금 계좌, 늘 넣을 말' : '가게 이름을 적으면 손님에게 보내는 그림에 나옵니다', () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', button('button.btn', '＋ 주문 적기', () => go('write'))));
}

// 하루. 만들 것을 더해 보이고, 그날 주문을 시각 순서로 적는다
export function day({ day }) {
  const orders = onDay(store.data, day);
  const make = toMake(orders);
  const some = orders.length > 0;
  const wait = orders.filter(order => !order.given);
  const due = owed(orders);
  const past = day < today();
  return screen([`${korean(day)} ${weekday(day)}요일`, h('small', dayWord(day, today()))], '',
    make.length > 0 && [
      h('h2.near', wait.length < orders.length ? '남은 만들 것' : '만들 것'),
      h('div.block', h('dl.four', make.flatMap(({ name, qty, unit, count }) => [h('dt', mine(name), count > 1 && h('small', ` ${count}건`)), h('dd', `${comma(qty)}${unit}`)]))),
    ],
    h('h2', some ? `주문 ${orders.length}건` : '주문'),
    h('div.block.orders', some ? orders.map(order => line(order)) : h('p.none', '이날 주문이 없습니다.')),
    due > 0 && h('p.small', `남은 돈은 모두 ${won(due)}입니다.${orders.some(order => bill(order).missing) ? ' 값을 적지 않은 품목은 빠져 있습니다.' : ''}`),
    day <= today() && finish(wait),
    h('div.acts',
      some && button(past ? 'button.btn.line' : 'button.btn', '이날 주문표 뽑기', () => go('wall', { day })),
      !past && button(some ? 'button.btn.line' : 'button.btn', '이날 주문 더하기', () => go('write', { day }))));
}

export function unpaid() {
  const orders = owing(store.data);
  return screen('돈이 남은 주문', '',
    h('p.small', orders.length ? '드리기는 했지만 돈을 다 받지 않은 주문입니다. 누르면 받은 것으로 적을 수 있습니다.' : '드리고 돈을 다 받지 않은 주문이 없습니다.'),
    orders.length > 0 && h('div.block.orders', orders.map(order => line(order, true)), h('dl.total', h('dt', `주문 ${orders.length}건`), h('dd', won(owed(orders))))));
}
