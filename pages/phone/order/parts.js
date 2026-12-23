// 예약 주문서 화면들이 함께 쓰는 부품
import { dateText, korean, parts, today, weekday } from '../core/day.js';
import { HOLIDAYS, isRed } from '../core/holidays.js';
import { frame, mine } from '../core/local.js';
import { comma } from '../core/money.js';
import { clockParts } from '../core/time.js';
import { button, go, h } from '../core/ui.js';
import { bill, itemsText, nameOf, qtyText, whenText } from './model.js';
import { store } from './state.js';

export { autoSaved, copyButton, doing, link, mine, whereSaved } from '../core/local.js';
export { clockText, timeField } from '../core/time.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.orders.length > 0,
  spare: '지난 주문',
});
export const won = n => `${comma(n)}원`;
// 품목들. 한 품목은 되도록 한 줄에 두고, 글자를 크게 해서 넘치면 이름과 수량 사이에서 나눈다
export const itemWords = items => items.flatMap((item, i) => [i ? ' ' : '', h('i.one-item', mine(`${item.name} ${qtyText(item)}${i < items.length - 1 ? ',' : ''}`))]);

// 돈이 어떻게 되었는지 짧게. [작은 말, 큰 말]
export function moneyWord(order) {
  const { left, priced } = bill(order);
  if (!priced) {
    return order.got > 0 ? ['받은 돈', comma(order.got)] : [];
  }
  return left > 0 ? ['남은 돈', comma(left)] : left < 0 ? ['더 받음', comma(-left)] : ['다 받음'];
}

// 좁은 칸에 적을 시각: 10시, 8:30
function short(time) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${time.slice(3)}` : '시'}`;
}

// 목록의 한 줄. dated 면 시각 대신 날짜를 적는다
export function line(order, dated) {
  const [y, m, d] = parts(order.day);
  const [half, clock] = dated
    ? [`${y === parts(today())[0] ? '' : `${y}년 `}${m}월`, `${d}일`]
    : order.time ? [clockParts(order.time)[0], short(order.time)] : ['시각 없음'];
  const [small, big] = moneyWord(order);
  const items = itemsText(order.items);
  const tag = order.given ? (order.send ? '배달함' : '드림') : order.send && '배달';
  return button(`button.order${order.given ? '.given' : ''}`, [
    h('span.at', h('small', half), clock && h('b', clock)),
    h('span.what', h('b', mine(nameOf(order))), tag && h('em', tag), h('small', itemWords(order.items))),
    h('span.won', small && [h('small', small), big && h('b', big)]),
  ], () => go('order', { id: order.id }), {
    'aria-label': [nameOf(order), tag, whenText(order), items, [small, big && `${big}원`].filter(Boolean).join(' ')].filter(Boolean).join(', '),
  });
}

// 달력. days 는 일요일부터 이레씩 이어지는 날들이고, 칸마다 그날의 주문이 몇 건인지 적는다
// off(day): 고를 수 없는 날, dim(day): 옅게 보일 날
export function calendar(days, { picked, off = () => false, dim = () => false, choose }) {
  const counts = new Map();
  store.data.orders.forEach(({ day }) => counts.set(day, (counts.get(day) ?? 0) + 1));
  const tone = day => (isRed(day) ? '.sun' : weekday(day) === '토' ? '.sat' : '');
  const cell = (day) => {
    const n = counts.get(day);
    return h('td', button(`button${tone(day)}${day === picked ? '.on' : ''}${dim(day) ? '.dim' : ''}`, [h('b', dateText(day)), n && h('small', `${n}건`)], () => choose(day), {
      'disabled': off(day),
      'aria-pressed': String(day === picked),
      'aria-label': [`${korean(day)} ${weekday(day)}요일`, HOLIDAYS[day], n && `주문 ${n}건`].filter(Boolean).join(', '),
    }));
  };
  return h('table.cal',
    h('thead', h('tr', [...'일월화수목금토'].map((name, i) => h(`th${['.sun', '', '', '', '', '', '.sat'][i]}`, { scope: 'col' }, name)))),
    h('tbody', Array.from({ length: days.length / 7 }, (_, i) => h('tr', days.slice(i * 7, i * 7 + 7).map(cell)))));
}
