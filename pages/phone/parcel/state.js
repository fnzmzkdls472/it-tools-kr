// 이 휴대폰에 저장된 주문과 가게 정보. 고치는 함수는 모두 되돌리는 함수를 돌려준다
import { today } from '../core/day.js';
import { openStore } from '../core/store.js';
import { clean, empty, newId } from './model.js';

export const store = openStore({
  key: 'too-liz.parcel',
  version: 1,
  guide: 'too-liz.com 택배 주문 모으기에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/parcel-orders 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

export const orderOf = id => store.data.orders.find(order => order.id === id);
export const waiting = () => store.data.orders.filter(order => !order.sent); // 아직 보내지 않은 주문

// 여러 주문의 몇 가지를 한꺼번에 고친다. changes: [[id, { 고칠 것 }], …]. 다른 창에서 지운 주문은 건너뛴다
export function editAll(changes, count = 1) {
  const next = new Map(changes);
  const before = store.data.orders.filter(({ id }) => next.has(id)).map(x => [x.id, Object.fromEntries(Object.keys(next.get(x.id)).map(key => [key, x[key]]))]);
  store.change(({ orders }) => orders.forEach(x => Object.assign(x, next.get(x.id))), count);
  return () => editAll(before, count);
}
export const edit = (id, values, count = 1) => editAll([[id, values]], count);
export const mark = (ids, values) => editAll(ids.map(id => [id, values]));

// 지운 것을 있던 자리에 되돌린다. 그사이에 고치거나 넣은 것은 그대로 둔다. was: 지우기 전의 주문들
function putBack(orders, was, ids) {
  const now = new Map(orders.map(x => [x.id, x]));
  const before = was.filter(({ id }) => ids.has(id) || now.has(id)).map(x => now.get(x.id) ?? x);
  return [...before, ...orders.filter(({ id }) => !was.some(x => x.id === id))];
}
export function dropOrders(list) {
  const ids = new Set(list);
  const was = store.data.orders;
  store.change((data) => {
    data.orders = data.orders.filter(({ id }) => !ids.has(id));
  });
  return () => store.change((data) => {
    data.orders = putBack(data.orders, was, ids);
  });
}

// 새 주문들을 넣는다 → { ids, undo }. 번호는 그날 넣은 차례다(0120-003). 택배 엑셀에 함께 적으면, 돌아온 송장번호의 주인을 찾을 때 쓴다
export function addOrders(list) {
  if (!list.length) {
    return { ids: [], undo() {} };
  }
  const day = today();
  const ids = list.map(() => newId());
  store.change((data) => {
    const from = data.made.day === day ? data.made.count : 0;
    data.orders.push(...list.map((x, i) => ({ ...x, id: ids[i], no: `${day.slice(5).replace('-', '')}-${String(from + i + 1).padStart(3, '0')}`, wrote: day })));
    data.made = { day, count: from + list.length };
  }, list.length);
  return { ids, undo: () => dropOrders(ids) };
}

// 두 주문을 하나로 합친다. 뒤의 것(other)은 없어진다
export function joinOrders(id, other, values) {
  const undoDrop = dropOrders([other]);
  const undoEdit = edit(id, values, 0);
  return () => {
    undoEdit();
    undoDrop();
  };
}

export const putShop = values => store.change(({ shop }) => Object.assign(shop, values), 0);
