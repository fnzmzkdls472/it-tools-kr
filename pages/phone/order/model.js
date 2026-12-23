// 예약 주문서의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { isDay, korean, moveDay, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { comma, round } from '../core/money.js';
import { clockText, isTime } from '../core/time.js';

export { newId };

export const MAX = { account: 60, words: 150, name: 20, phone: 20, place: 100, item: 40, unit: 6, memo: 300 };
export const MANY = { items: 30 };
export const BIG = 1e9; // 품목 한 줄의 금액은 10억 원보다 작아야 한다
export const UNITS = ['개', '되', '말', 'kg', '상자', '세트', '판', '팩', '봉지', '다발', '송이', '인분', '접시', '장', '병'];

// shop: 가게 이름, 전화, 입금 계좌, 확인 그림에 늘 넣을 말, 맨 아래의 작은 글씨
// orders: { id, day 찾는 날, time('' 이면 정하지 않았다), send 배달인지, place 배달할 곳, name, phone,
//           items: [{ name, qty, unit, price(null 이면 적지 않았다) }], fee 배달비, got 받은 돈, memo 부탁한 말,
//           given 드린 날('' 이면 아직), told 확인을 보낸 날, wrote 적은 날 }
export function empty() {
  return { shop: { name: '', phone: '', account: '', words: '', foot: true }, orders: [] };
}
export const newOrder = () => ({ id: newId(), day: '', time: '', send: false, place: '', name: '', phone: '', items: [], fee: 0, got: 0, memo: '', given: '', told: '', wrote: '' });

// ---- 돈
export const amount = ({ qty, price }) => (price === null ? null : round(qty * price));

// total 합계, left 남은 돈(더 받았으면 음수), priced 값을 하나라도 적었는지, missing 값을 적지 않은 품목이 있는지
export function bill({ items, fee, got }) {
  const prices = items.map(amount);
  const priced = fee > 0 || prices.some(won => won !== null);
  const total = prices.reduce((sum, won) => sum + (won ?? 0), fee);
  return { total, left: priced ? total - got : 0, priced, missing: prices.includes(null) };
}

// 돈이 어떻게 되었는지 짧게. [작은 말, 큰 말]. 값을 적지 않은 품목이 있으면 남은 돈이라고 말하지 않는다
export function moneyWord(order) {
  const { left, priced, missing } = bill(order);
  if (!priced) {
    return order.got > 0 ? ['받은 돈', comma(order.got)] : [];
  }
  return missing ? ['값 빠짐'] : left > 0 ? ['남은 돈', comma(left)] : left < 0 ? ['더 받음', comma(-left)] : ['다 받음'];
}

// ---- 글
const digits = text => text.replace(/\D/g, '');
// 전화번호의 숫자만 적어도 010-1234-5678 꼴로 바꾼다. 모르는 꼴이면 적은 대로 둔다
export function phoneText(text) {
  const found = text.replace(/[\s-]/g, '').match(/^(?:(1\d{3})|(010)(\d{4})|(02|05\d\d|0(?!10)\d\d)(\d{3,4}))(\d{4})$/);
  return found ? found.slice(1).filter(Boolean).join('-') : text.trim();
}
export const isMobile = phone => /^(?:010\d{8}|01[16-9]\d{7,8})$/.test(digits(phone));
export const isShort = phone => digits(phone).startsWith('010') && !isMobile(phone); // 010 번호인데 숫자가 모자라거나 남는다
export const qtyText = ({ qty, unit }) => `${comma(qty)}${unit}`;
export const itemText = item => `${item.name}\u00A0${qtyText(item)}`;
export const itemsText = items => items.map(itemText).join(', ');
export const nameOf = ({ name, phone }) => name || phone || '이름 없음';
export const whenText = ({ day, time }) => [`${korean(day)} ${weekday(day)}요일`, time && clockText(time)].filter(Boolean).join(' ');

// '오늘', '내일', '3일 뒤', '2일 전'
export function dayWord(day, today) {
  const n = Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
  return { '-1': '어제', '0': '오늘', '1': '내일', '2': '모레' }[n] ?? (n > 0 ? `${n}일 뒤` : `${-n}일 전`);
}

// ---- 목록
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const inOrder = (a, b) => compare(a.day, b.day) || compare(a.time, b.time); // 시각을 정하지 않은 것은 그날 맨 앞에 둔다
export const onDay = (data, day) => data.orders.filter(order => order.day === day).sort(inOrder);

// 다가오는 주문. late 는 날이 지났는데 아직 드리지 않은 것, days 는 [날, 그날 주문] 의 목록이다. 오늘은 비어 있어도 넣는다
export function coming({ orders }, today) {
  const days = new Map([[today, []]]);
  for (const order of orders.filter(({ day }) => day >= today).sort(inOrder)) {
    days.set(order.day, [...days.get(order.day) ?? [], order]);
  }
  return { late: orders.filter(({ day, given }) => day < today && !given).sort(inOrder), days: [...days] };
}

// 드렸지만 돈이 남은 주문. 오래된 것이 앞이다
export const owing = ({ orders }) => orders.filter(order => order.given && bill(order).left > 0).sort(inOrder);
export const owed = orders => orders.reduce((sum, order) => sum + Math.max(0, bill(order).left), 0);

// 만들 것: 아직 드리지 않은 주문의 같은 품목을 더한다. [{ name, unit, qty, count 몇 건인지 }]
export function toMake(orders) {
  const sums = new Map();
  for (const { name, qty, unit } of orders.filter(({ given }) => !given).flatMap(({ items }) => items)) {
    const key = `${name}\n${unit}`;
    const old = sums.get(key) ?? { name, unit, qty: 0, count: 0 };
    sums.set(key, { ...old, qty: Number((old.qty + qty).toFixed(3)), count: old.count + 1 });
  }
  return [...sums.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

// 모든 주문의 손님 이름, 전화번호 숫자, 품목에서 찾는다. 새것이 앞이다
export function search({ orders }, words) {
  const word = words.trim().toLowerCase();
  const number = /^[\d\s-]+$/.test(word) ? digits(word) : '';
  return !word
    ? []
    : orders.filter(({ name, phone, items, place }) => (number.length > 2 && digits(phone).includes(number))
      || [name, place, ...items.map(item => item.name)].some(text => text.toLowerCase().includes(word))).sort((a, b) => inOrder(b, a));
}

// ---- 전에 적은 것 다시 쓰기
const RECENT = 300;
const newest = ({ orders }) => orders.slice(-RECENT).reverse(); // 나중에 적은 것이 뒤에 있다

// 전에 판 품목. 자주 나온 것부터이고, 값은 마지막에 적은 것이다
export function knownItems(data) {
  const seen = new Map();
  for (const item of newest(data).flatMap(({ items }) => items)) {
    const key = `${item.name}\n${item.unit}`;
    const old = seen.get(key);
    seen.set(key, { name: item.name, unit: item.unit, price: old?.price ?? item.price, count: (old?.count ?? 0) + 1 });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count);
}

// 전에 온 손님 가운데 적고 있는 이름이나 번호가 맞는 사람. last 는 그 손님의 마지막 주문이다
export function knownPeople(data, name, phone) {
  const [word, number] = [name.trim(), digits(phone)];
  const seen = new Map();
  for (const order of newest(data)) {
    const key = digits(order.phone) || order.name;
    if (key) {
      seen.set(key, { last: order, count: 0, ...seen.get(key), place: seen.get(key)?.place || order.place });
      seen.get(key).count++;
    }
  }
  return [...seen.values()].filter(({ last }) => (word && last.name.includes(word)) || (number.length > 2 && digits(last.phone).includes(number)));
}

// ---- 손님에게 보낼 글. 그림을 못 받는 분에게 문자로 보낸다
export function message(order, shop) {
  const { items, send, place, name, fee, got, memo } = order;
  const { total, left, priced, missing } = bill(order);
  return [
    `${shop.name && `[${shop.name}] `}주문 확인`,
    name && `${name} 님`,
    `${send ? '배달' : '찾으실 때'}: ${whenText(order)}`,
    send && place && `배달할 곳: ${place}`,
    ...items.map(item => [itemText(item).replace('\u00A0', ' '), item.price !== null && `${comma(amount(item))}원`].filter(Boolean).join(' ')),
    fee > 0 && `배달비 ${comma(fee)}원`,
    priced && !missing && `합계 ${comma(total)}원`,
    got > 0 && `내신 돈 ${comma(got)}원`,
    priced && !missing && got > 0 && (left > 0 ? `남은 돈 ${comma(left)}원` : '모두 내셨습니다'),
    left > 0 && shop.account && `입금하실 곳: ${shop.account}`,
    memo && `부탁하신 말: ${memo}`,
    shop.words,
    shop.phone && `문의 ${shop.phone}`,
  ].filter(Boolean).join('\n');
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 날짜를 못 읽는 주문은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const won = x => (Number.isFinite(x) && x >= 0 && x < BIG ? x : 0);
  const day = x => (isDay(x) ? x : '');
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const shop = Object(raw.shop);
  return {
    shop: { name: text(shop.name, MAX.name), phone: text(shop.phone, MAX.phone), account: text(shop.account, MAX.account), words: text(shop.words, MAX.words), foot: shop.foot !== false },
    orders: list(raw.orders).filter(order => isDay(order.day)).map(order => ({
      id: typeof order.id === 'string' ? order.id : newId(),
      day: order.day,
      time: isTime(order.time) ? order.time : '',
      send: order.send === true,
      place: text(order.place, MAX.place),
      name: text(order.name, MAX.name),
      phone: text(order.phone, MAX.phone),
      items: list(order.items).filter(({ name, qty }) => text(name, MAX.item).trim() && won(qty)).slice(0, MANY.items).map(({ name, qty, unit, price }) => ({
        name: text(name, MAX.item).trim(),
        qty,
        unit: text(unit, MAX.unit),
        price: price === null || price === undefined ? null : won(price),
      })),
      fee: won(order.fee),
      got: won(order.got),
      memo: text(order.memo, MAX.memo),
      given: day(order.given),
      told: day(order.told),
      wrote: day(order.wrote),
    })),
  };
}

// 달력에 그릴 날들. 일요일부터 이레씩 이어진다
const sunday = day => moveDay(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
export const weeksFrom = (day, weeks) => Array.from({ length: weeks * 7 }, (_, i) => moveDay(sunday(day), i));
export function monthWeeks(month) {
  const days = weeksFrom(`${month}-01`, 6);
  return days.slice(0, days[35].startsWith(month) ? 42 : days[28].startsWith(month) ? 35 : 28);
}
