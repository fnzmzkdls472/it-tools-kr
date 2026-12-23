// 이 휴대폰에 저장된 주문과 가게 정보
import { openStore } from '../core/store.js';
import { bill, clean, empty } from './model.js';

export const store = openStore({
  key: 'too-liz.order',
  version: 1,
  guide: 'too-liz.com 휴대폰 예약 주문서에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/order-form 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

export const orderOf = id => store.data.orders.find(order => order.id === id);

// 주문 하나를 넣거나 고친다. 돌려주는 것은 되돌리는 함수
export function putOrder(order) {
  const old = orderOf(order.id);
  store.change(({ orders }) => {
    const at = orders.findIndex(({ id }) => id === order.id);
    orders.splice(at < 0 ? orders.length : at, 1, order);
  });
  return () => (old ? putOrder(old) : dropOrder(order.id));
}

// 몇 가지만 고친다. 다른 창에서 지웠으면 아무 일도 하지 않는다
export function edit(id, values, count = 1) {
  const old = orderOf(id);
  if (!old) {
    return () => {};
  }
  const before = Object.fromEntries(Object.keys(values).map(key => [key, old[key]]));
  store.change(data => Object.assign(data.orders.find(order => order.id === id) ?? {}, values), count);
  return () => edit(id, before, count);
}

export function dropOrder(id) {
  const at = store.data.orders.findIndex(order => order.id === id);
  const old = store.data.orders[at];
  store.change(data => (data.orders = data.orders.filter(order => order.id !== id)));
  return () => old && store.change(({ orders }) => orders.splice(at, 0, old));
}

// 여러 주문을 한꺼번에 드린 것으로 한다. 드린 날은 찾는 날로 적는다. paid 면 남은 돈도 받은 것으로 한다
export function handOver(some, paid) {
  const before = new Map(some.map(({ id, given, got }) => [id, { given, got }]));
  store.change(({ orders }) => orders.filter(({ id }) => before.has(id)).forEach((order) => {
    const { total, left } = bill(order);
    Object.assign(order, { given: order.given || order.day, got: paid && left > 0 ? total : order.got });
  }));
  return () => store.change(({ orders }) => orders.forEach(order => Object.assign(order, before.get(order.id))));
}

// 지난 날의 주문을 모두 지운다. before 보다 앞선 날이다
export function dropBefore(before) {
  const old = store.data.orders;
  store.change(data => (data.orders = data.orders.filter(({ day }) => day >= before)));
  return () => store.change(data => (data.orders = [...old.filter(({ id }) => !data.orders.some(order => order.id === id)), ...data.orders]));
}
