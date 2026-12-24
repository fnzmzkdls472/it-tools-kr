// 모은 주문의 꼴과 셈. 화면은 여기서 나온 것만 쓴다
import { goods, packing } from '../../ship/orders.js';
import { addressKey, farAway, hasNumber, isPhone, nameKey, phoneKey, splitAddress, tidy, toDoor } from '../../ship/people.js';
import { isDay, korean, moveDay } from '../core/day.js';
import { newId } from '../core/id.js';
import { comma } from '../core/money.js';
import { UNCLEAR, gather, isNext, isWhole } from './gather.js';
import { productOf } from './items.js';

export { newId };
export { isMobile, phoneText } from '../core/phone.js';

export const MAX = { name: 40, phone: 20, zip: 5, address: 200, item: 60, note: 200, raw: 3000, also: 100, track: 60, courier: 20, qty: 4 };
export const MANY = { items: 30, products: 100 };
const SOON = 3; // 보낸 지 사흘이 안 된 것과 똑같은 글이면 또 붙여 넣은 것으로 본다

// shop: 보내는 분의 이름, 전화, 우편번호, 주소, 카톡에서 쓰는 이름(me), 쓰는 택배사, 상품 [{ name, also 다르게 부르는 말 }]
// made: 마지막으로 주문을 넣은 날과 그날 넣은 수. 주문의 번호를 매긴다
// orders: { id, no '0120-003', wrote 넣은 날, day 글을 받은 날('' 이면 모른다), who 카톡 이름, name, phone, phone2, zip, address,
//           items: [{ name, qty, doubt, many }], note, from: { name, phone } 보내는 분, payer 입금하는 분, pictures 함께 온 사진 수,
//           raw 받은 글, left 옮기지 않은 글들, was 손님이 나중에 고치기 전의 { address, zip, phone, items 글 }, doubts 살펴볼 까닭들, checked 살펴보았는지,
//           sent 보낸 날('' 이면 아직), track 송장번호, told 송장번호를 알린 날 }
export function empty() {
  return { shop: { name: '', phone: '', zip: '', address: '', me: '', courier: '', products: [] }, made: { day: '', count: 0 }, orders: [] };
}
export const fromText = ({ name, phone }) => [name, phone].filter(Boolean).join(' ');
export const newOrder = () => ({ id: '', no: '', wrote: '', day: '', who: '', name: '', phone: '', phone2: '', zip: '', address: '', items: [], note: '', from: { name: '', phone: '' }, payer: '', pictures: 0, raw: '', left: [], was: {}, doubts: [], checked: false, sent: '', track: '', told: '' });

// ---- 살펴볼 까닭. 적힌 것만 보고 알 수 있는 것은 그때그때 셈하고, 글을 읽을 때만 알 수 있는 것(doubts)은 적어 둔다
const KEPT = ['names', 'maybe', 'who', 'self', 'lent', 'again', 'shared', 'total', 'sender', 'mix', 'newaddr', 'newphone', 'newitem', 'change', 'resent', 'twice'];
const ITEM = ['qty', 'many', 'new', 'size', 'maybe'];
const HOMES = /아파트|빌라|오피스텔|맨션|연립|자이(?!언)|푸르지오|래미안|힐스테이트|더샵|e편한세상|아이파크|롯데캐슬/;
// 여러 집이 사는 곳인데 번지 뒤에 동과 호수가 없는지
export const noRoom = address => HOMES.test(address) && !/\d/.test(splitAddress(address)[1].replace(/\([^)]*\)/g, ' '));

function addressDoubt({ address }) {
  return !address
    ? 'noaddress'
    : !hasNumber(address) || !toDoor(address)
        ? 'door'
        : UNCLEAR.test(address)
          ? 'province'
          : noRoom(address) && 'room';
}
// → [{ key, at: 몇 번째 상품인지 }]. 먼저 볼 것이 앞이다
export function reasons(order) {
  const { name, phone, items, doubts } = order;
  const own = key => doubts.includes(key) && key;
  const keys = [
    !name && 'name',
    !phone ? 'nophone' : !isPhone(phone) && 'phone',
    addressDoubt(order),
    !items.length && 'noitem',
    ...KEPT.map(own),
  ];
  return [...keys.filter(Boolean).map(key => ({ key })), ...items.flatMap((item, at) => {
    const key = !item.name ? 'blank' : item.doubt;
    return key ? [{ key: `item-${key}`, at }] : [];
  })];
}
export const isUnsure = order => !order.checked && !order.sent && reasons(order).length > 0;

// 손으로 고친 칸이 풀어 주는 까닭
const SETTLES = { name: ['names', 'maybe', 'who', 'self'], phone: ['lent', 'newphone'], address: ['again', 'newaddr'], items: ['shared', 'total', 'newitem'], from: ['sender', 'lent'] };
export const settled = (doubts, keys) => doubts.filter(x => !keys.some(key => SETTLES[key]?.includes(x)));
const ownersOf = doubt => Object.keys(SETTLES).filter(key => SETTLES[key].includes(doubt));

// 읽은 주문(gather)을 적어 둘 꼴로 바꾼다
export function fromReading({ name, phone, phone2, zip, address, items, note, from, payer, who, day, pictures, left, raw, was, doubts }) {
  return {
    ...newOrder(),
    day,
    who,
    name,
    phone,
    phone2,
    zip,
    address,
    items: items.map(({ name, qty, doubt, many = [] }) => ({ name, qty, doubt: ITEM.includes(doubt) ? doubt : '', many })),
    note,
    from,
    payer,
    pictures,
    raw: raw.slice(0, MAX.raw),
    left,
    was,
    doubts: doubts.filter(x => KEPT.includes(x)),
  };
}

// ---- 같은 글을 또 붙여 넣은 것 가려내기
const FIELDS = ['name', 'phone', 'phone2', 'zip', 'address', 'items', 'note', 'from', 'payer', 'left'];
const plain = (key, x) => JSON.stringify(key === 'items' ? x.items.map(({ name, qty }) => [name, qty]) : x[key]);
const flat = text => text.replace(/\s+/g, '');
const same = x => [nameKey(x.name), phoneKey(x.phone), addressKey(x.address), ...x.items.map(y => `${y.name} ${y.qty}`).sort()].join('|');
const keysOf = x => [flat(x.raw) && `raw ${flat(x.raw)}`, x.phone && x.address && `same ${same(x)}`].filter(Boolean);
const SHORT = 10; // 이보다 짧은 글은 다른 글에 우연히 들어 있을 수 있다
const rowsOf = text => text.split('\n').map(flat).filter(Boolean);
// 글의 줄마다 붙이는 이름표. 짧은 줄은 카톡 이름까지 같아야 같은 글로 본다
const marksOf = x => rowsOf(x.raw).flatMap(y => [y.length > SHORT && y, x.who && `${nameKey(x.who)} ${y}`]).filter(Boolean);

// 전에 넣은 주문의 글만 다시 읽는다. 한 주문으로 읽히지 않으면 없다
export function reread({ who, day, raw }, products) {
  const { orders } = raw ? gather({ messages: [{ who, day, time: '', text: raw, picture: false }] }, { products }) : { orders: [] };
  return orders.length === 1 ? fromReading(orders[0]) : undefined;
}
// 새로 읽은 주문들을 이미 적어 둔 것과 견준다 → { fresh: 새 주문, twins: 이미 넣은 것, grown: [{ old, next: 고칠 칸 }], asks: 바꾸거나 취소한다는데 누구의 주문인지 모르는 말, used: 앞의 주문에 이은 말, joins: 앞의 주문에 이을 수 있는 주문의 수 }
// 같은 대화를 다시 붙여 넣으면 전에 넣은 글 뒤에 새 글이 이어져 있기도 하다. 아직 보내지 않았으면 그 주문을 고치고, 보냈으면 새 주문으로 두고 물어본다
// loose: gather 가 준, 누구의 무엇인지 적히지 않은 글들. apart: 앞의 주문에 잇지 않고 새 주문으로 둔다
export function sortFresh(list, orders, today, { products = [], loose = [], apart = false } = {}) {
  const [seen, rows] = [new Map(), new Map()];
  const put = (map, keys, x) => keys.forEach(key => map.set(key, [...map.get(key) ?? [], x]));
  orders.forEach((x) => {
    put(seen, keysOf(x), x);
    put(rows, marksOf(x), x);
  });
  const from = moveDay(today, -SOON);
  const isNear = (x, old) => !old.sent || (x.day && old.day ? x.day === old.day : old.sent >= from);
  // 같은 분이 같은 날 쓴 글에서 온 것인지. 둘 다 적혀 있을 때만 가린다
  const isHis = (x, old) => (!x.who || !old.who || nameKey(x.who) === nameKey(old.who)) && (!x.day || !old.day || x.day === old.day) && isNear(x, old);
  const isSure = (x, old) => x.who && old.who; // 짧은 글이라도 같은 글로 볼 만하다
  const isLike = (x, y) => FIELDS.every(key => plain(key, x) === plain(key, y)) && x.doubts.every(key => y.doubts.includes(key));
  const grown = new Map();
  const grow = (old, next) => grown.set(old, { ...grown.get(old), ...next });
  const stateOf = old => ({ ...old, ...grown.get(old) }); // 앞의 글로 고치기로 한 것까지
  // 앞의 주문의 글 뒤에 more 를 이어서 읽은 것
  const append = (old, more) => reread({ ...old, raw: `${old.raw}\n${more}` }, products);

  // 앞의 주문과 겹치는 글 → { old, after: 이어서 읽은 것 }. 새로 이어진 글이 없으면 after 가 없다
  const overlap = (x) => {
    const [lines, mine] = [x.raw.split('\n').filter(y => flat(y)), rowsOf(x.raw)];
    const near = [...new Set(marksOf(x).flatMap(key => rows.get(key) ?? []))].filter(old => isHis(x, old));
    const long = list => list.join('').length > SHORT;
    // 전에 넣은 글이 이 글 안에 다 들어 있다. 같은 대화를 다시 붙여 넣은 것이다
    const inside = near.filter((old) => {
      const his = rowsOf(stateOf(old).raw);
      return his.length < mine.length && (long(his) || isSure(x, old)) && mine.some((_, i) => his.every((y, k) => y === mine[i + k]));
    }).sort((a, b) => b.raw.length - a.raw.length)[0];
    if (inside) {
      return { old: inside, after: x };
    }
    // 앞의 주문의 끝에서 이 글이 시작한다. 새로 온 글만 조금 겹치게 복사한 것이다
    const found = near.map((old) => {
      const his = rowsOf(stateOf(old).raw);
      const at = his.findIndex((_, i) => his.slice(i, i + mine.length).every((y, k) => y === mine[k]));
      const [both, more] = at < 0 ? [[], []] : [lines.slice(0, his.length - at), lines.slice(his.length - at)];
      // 다 적힌 두 주문이 이름 줄만 같으면 같은 분께 또 보내는 것이다
      const isOther = more.length && isWhole(old) && isWhole(x) && !isWhole(reread({ ...x, raw: both.join('\n') }, products) ?? newOrder());
      return !both.length || isOther || !(long(both.map(flat)) || isSure(x, old)) ? undefined : { old, more: more.join('\n') };
    }).find(Boolean);
    const after = found?.more && append(stateOf(found.old), found.more);
    return found && (after || !found.more) ? { old: found.old, after } : undefined;
  };
  // 고친 글만 따로 넣은 것. 같은 분의 아직 보내지 않은 주문이 하나뿐이면 그 뒤에 이어서 읽는다. 전에 이어 넣은 줄은 뺀다
  const follow = (x, isLoose = false) => {
    const his = ['phone', 'name', 'who'].filter(key => x[key]).map(key => orders.filter(y => !y.sent && y.raw && nameKey(x[key]) === nameKey(y[key]))).find(list => list.length);
    const old = his?.length === 1 && his[0];
    if (!old || !(isLoose || isNext(x, stateOf(old)))) {
      return undefined;
    }
    const was = rowsOf(stateOf(old).raw);
    const more = x.raw.split('\n').filter(y => flat(y) && !was.includes(flat(y))).join('\n');
    const after = more && append(stateOf(old), more);
    return after || !more ? { old, after } : undefined;
  };
  // 이어서 읽은 것이 앞의 주문과 다른지. 다르면 고칠 칸을 준다
  const change = ({ old, after }) => {
    const now = stateOf(old);
    const was = reread(now, products);
    return after && ![now, was].some(y => y && isLike(after, y)) ? merge(now, was, after) : undefined;
  };

  const [fresh, twins] = [[], []];
  let joins = 0;
  list.forEach((x) => {
    const same = overlap(x);
    const twin = keysOf(x).flatMap(key => seen.get(key) ?? []).filter(y => isNear(x, y));
    if (!same && twin.length && twin.every(y => x.day && y.day && x.day !== y.day)) { // 카톡의 날짜가 다르면 또 시킨 것일 수 있다
      fresh.push({ ...x, doubts: [...x.doubts, 'twice'] });
      return;
    }
    const more = same ?? (twin.length ? {} : follow(x));
    const next = more?.old && change(more);
    if (more && !next) {
      twins.push(x);
      return;
    }
    if (more?.old.sent) {
      fresh.push({ ...x, doubts: [...x.doubts, 'resent'] });
      return;
    }
    joins += next ? 1 : 0;
    if (next && !apart) {
      grow(more.old, next);
      return;
    }
    fresh.push(x);
    put(seen, keysOf(x), x);
  });
  const used = loose.filter((x) => {
    const more = x.who && follow(x, true);
    const next = more && change(more);
    next && grow(more.old, next);
    return next || (more && !more.after);
  });
  return { fresh, twins, grown: Array.from(grown, ([old, next]) => ({ old, next })), asks: loose.filter(x => x.ask && !used.includes(x)), used, joins };
}

// 같은 분이 전에 받은 곳들. 새것이 앞이다. '저번 주소로 보내 주세요'에 쓴다
export function earlier(order, orders) {
  const [who, phone, name, here] = [nameKey(order.who), phoneKey(order.phone), nameKey(order.name), addressKey(order.address)];
  const found = new Map();
  [...orders].reverse().forEach((x) => {
    const key = addressKey(x.address);
    const isHim = (phone && phoneKey(x.phone) === phone) || (who && nameKey(x.who) === who) || (name && nameKey(x.name) === name);
    x.id !== order.id && key && key !== here && isHim && !found.has(key) && found.set(key, x);
  });
  return [...found.values()].slice(0, 3);
}

// 아무것도 적지 않은 주문. 직접 적으려다 그만둔 것이다
export const isBlank = x => ![x.name, x.phone, x.phone2, x.zip, x.address, x.note, x.raw, x.from.name, x.from.phone].some(Boolean) && !x.items.some(y => y.name);
const lacks = x => !x.name || !x.phone || !x.address || !x.items.length;
// 상품 없이 주소나 전화만 있고 고친다는 말이 있는 것. 고쳐 보낸 글만 따로 넣었을 때 생긴다
const isFix = x => !x.items.length && x.doubts.includes('change') && Boolean(x.address || x.phone);
// 같은 분의 아직 보내지 않은 주문 가운데, 둘을 합치면 빠진 것이 채워지는 것. 카톡 한 줄씩 따로 넣었을 때 생긴다
export function mates(order, orders) {
  const isHim = x => ['phone', 'who', 'name'].some(key => nameKey(x[key]) && nameKey(x[key]) === nameKey(order[key]));
  const fits = x => ['name', 'phone', 'address'].every(key => !x[key] || !order[key] || nameKey(x[key]) === nameKey(order[key]) || (key !== 'name' && isFix(x) !== isFix(order)));
  return orders.filter(x => x.id !== order.id && !x.sent && !isBlank(x) && isHim(x) && fits(x) && (lacks(order) || lacks(x)));
}
// 빠진 것이 있는 주문과 합칠 수 있는 다른 주문들. 누구의 것인지 글에 적혀 있지 않을 때 고르시게 한다
export const others = (order, orders) => lacks(order) ? orders.filter(x => x.id !== order.id && !x.sent && !isBlank(x)).reverse() : [];
export function joined(one, other) {
  const late = isFix(other) && !isFix(one); // 고쳐 보낸 글은 뒤에 두고, 거기 적힌 것이 앞선다
  const turned = late || (isFix(one) && !isFix(other));
  const [a, b] = turned && !late ? [other, one] : [one, other];
  const either = key => turned ? b[key] || a[key] : a[key] || b[key];
  const both = (x, y) => [...new Set([...x, ...y])];
  const moved = key => turned && a[key] && b[key] && nameKey(a[key]) !== nameKey(b[key]);
  const news = [moved('address') && 'newaddr', moved('phone') && 'newphone'].filter(Boolean);
  return {
    ...Object.fromEntries(['day', 'who', 'name', 'phone', 'phone2', 'address', 'payer'].map(key => [key, either(key)])),
    zip: moved('address') ? b.zip : either('zip'),
    items: [...a.items, ...b.items].slice(0, MANY.items),
    note: both([a.note], [b.note]).filter(Boolean).join(' / ').slice(0, MAX.note),
    from: fromText(a.from) ? a.from : b.from,
    pictures: a.pictures + b.pictures,
    raw: [a.raw, b.raw].filter(Boolean).join('\n').slice(0, MAX.raw),
    left: both(a.left, b.left),
    was: { ...a.was, ...b.was, ...moved('address') ? { address: a.address, zip: a.zip } : {}, ...moved('phone') ? { phone: a.phone } : {} },
    doubts: both(a.doubts, [...b.doubts.filter(x => !news.length || x !== 'change'), ...news]),
    checked: false,
  };
}

// 글을 더 붙여 다시 읽었을 때. 붙인 글에 새로 나온 것이 앞서고, 그 밖에 손으로 고친 칸은 그대로 둔다
// before: 앞의 글만 읽은 것(손으로 적은 주문이면 없다), after: 붙인 글까지 읽은 것
export function merge(old, before = newOrder(), after) {
  const blank = newOrder();
  const same = (x, key) => plain(key, x) === plain(key, before) || plain(key, x) === plain(key, blank);
  const taken = FIELDS.filter(key => same(old, key) || !same(after, key)); // 붙인 글에 새로 나온 것은 손으로 적은 것보다 앞선다
  const kept = FIELDS.filter(key => !taken.includes(key));
  // 그대로 두는 칸의 까닭은 아직 풀리지 않았다. 카톡 이름을 넣은 것이나 옆 주문과 섞인 것은 이 글만 다시 읽어서는 알 수 없다
  const open = old.checked ? [] : old.doubts.filter(x => !ownersOf(x).length || ownersOf(x).some(key => kept.includes(key)));
  const both = !same(old, 'note') && !same(after, 'note') && !after.note.includes(old.note); // 메시지는 손으로 적은 것도 함께 둔다
  return {
    ...Object.fromEntries(taken.map(key => [key, after[key]])),
    ...both ? { note: `${old.note} / ${after.note}`.slice(0, MAX.note) } : {},
    was: { ...old.was, ...after.was },
    doubts: [...new Set([...settled(after.doubts, kept), ...open])],
    pictures: old.pictures + after.pictures,
    raw: after.raw,
    checked: false,
  };
}

// ---- 상품 이름을 적어 둔 이름으로 맞추기 → [[주문 id, 새 items], …]
export function renames(orders, products) {
  return products.length < 1
    ? []
    : orders.flatMap(({ id, items }) => {
      const next = items.map((item) => {
        const found = item.name && !products.some(x => x.name === item.name) && productOf(item.name, products);
        return found?.name ? { ...item, name: found.name, doubt: found.sized ? 'size' : item.doubt === 'qty' ? 'qty' : '', many: [] } : item;
      });
      return next.some((x, i) => x !== items[i]) ? [[id, next]] : [];
    });
}
// 주문에 나왔지만 적어 두지 않은 상품 이름. 많이 나온 것부터
export function strangers(orders, products) {
  const count = new Map();
  orders.flatMap(x => x.items).forEach(({ name }) => name && !products.some(x => x.name === name) && count.set(name, (count.get(name) ?? 0) + 1));
  return [...count].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

// ---- 글
export const nameOf = ({ name, who, phone }) => name || who || phone || '이름 없음';
export const itemText = ({ name, qty }) => `${name || '상품 모름'} ${comma(qty)}개`;
export const itemsText = items => items.map(itemText).join(', ');
export const isFar = ({ address, zip }) => farAway(address, zip);

// 택배 기사님께 보낼 글
export function listText(orders, shop, day) {
  const head = `${[shop.name, `택배 ${comma(orders.length)}건`].filter(Boolean).join(' ')} (${korean(day)})`;
  return [head, ...orders.map((x, i) => [
    `${i + 1}. ${[x.name, x.phone, x.phone2].filter(Boolean).join(' ')}`,
    [x.zip && `(${x.zip})`, x.address].filter(Boolean).join(' '),
    itemsText(x.items),
    x.note && `메모: ${x.note}`,
    fromText(x.from) && `보내는 분: ${fromText(x.from)}`,
  ].filter(Boolean).join('\n'))].join('\n\n');
}

// 송장번호를 네 자리씩 끊어 적는다. 숫자만 있을 때만. 상자가 둘이면 번호도 둘이다
export const trackText = track => track.split(', ').map(x => /^\d{9,}$/.test(x) ? x.replace(/(\d{4})(?=\d)/g, '$1-') : x).join(', ');
// 보냈다고 손님에게 알릴 글. 선물이면 주문하신 분이 받는 글이다
export function shippedText(order, shop) {
  return [
    `${shop.name && `[${shop.name}] `}택배를 보냈습니다.`,
    order.name && `받는 분: ${order.name} 님`,
    order.items.length > 0 && `보낸 것: ${itemsText(order.items)}`,
    shop.courier && `택배사: ${shop.courier}`,
    order.track && `송장번호: ${trackText(order.track)}`,
    shop.phone && `문의: ${shop.phone}`,
  ].filter(Boolean).join('\n');
}
export const callOf = ({ from, phone }) => from.phone || phone; // 알릴 번호. 보내는 분이 따로 있으면 그분이 주문하신 분이다

// 손님에게 보낼 주문 양식. 손님이 이대로 적어 보내면 그대로 읽힌다
export function askText({ name, products }) {
  return [
    `${name && `[${name}] `}주문서입니다. 아래에 적어서 보내 주세요.`,
    ...products.length ? ['', '고르실 것', ...products.map(x => `- ${x.name}`)] : [],
    '',
    '상품과 개수: ',
    '받는 분: ',
    '받는 분 전화번호: ',
    '주소(동, 호수까지): ',
    '배송 메시지: ',
    '',
    '선물이면 아래도 적어 주세요.',
    '보내는 분: ',
    '보내는 분 전화번호: ',
  ].join('\n');
}

// 손님이 그 양식을 통째로 돌려보냈으면 안내하는 글은 읽지 않는다. 고르실 것의 목록이 주문한 상품으로 읽히면 안 된다
export function withoutForm(text) {
  return text
    .replace(/(?:\[(?!오전|오후)[^\]\n]*\] )?(?:선물 )?주문서입니다\. (?:아래에 적어서 보내 주세요|받는 분이 여럿이면 한 분에 한 번씩 적어 주세요)\.[ \t]*/g, '')
    .replace(/^고르실 것[ \t]*\n(?:- .*(?:\n|$))+/gm, '')
    .replace(/^선물이면 아래도 적어 주세요\.[ \t]*$/gm, '');
}

// ---- 택배 엑셀에 넣을 줄. 상품 하나에 한 줄이고, 같은 분에게 가는 것은 뒤에서 한 상자로 묶는다
export function linesOf(orders) {
  return orders.flatMap(x => (x.items.length ? x.items : [{ name: '', qty: 1 }]).map(({ name, qty }) => ({
    id: x.id,
    file: 0,
    at: 0,
    no: x.no,
    order: x.no,
    name: x.name,
    phone: x.phone,
    phone2: x.phone2,
    zip: x.zip,
    address: x.address,
    base: '',
    detail: '',
    note: x.note,
    item: name,
    option: '',
    extra: '',
    qty,
    code: '',
    buyer: x.from.name || x.payer || x.name,
    from: x.from.name || x.from.phone ? x.from : undefined,
    status: '',
    pay: '',
    track: '',
    courier: '',
    way: '',
    claim: false,
    day: x.day,
  })));
}
export const toPack = orders => packing(linesOf(orders).filter(x => goods(x)));

// ---- 보낸 주문을 보낸 날로 모은다. 새날이 앞이다
// 보낸 주문을 판 기록으로 남기는 표. 받은 글은 넣지 않는다
const RECORD = [
  ['보낸 날', x => x.sent],
  ['주문 번호', x => x.no],
  ['받는 분', x => x.name],
  ['전화', x => x.phone],
  ['둘째 전화', x => x.phone2],
  ['우편번호', x => x.zip],
  ['주소', x => x.address],
  ['상품', x => itemsText(x.items)],
  ['배송 메시지', x => x.note],
  ['보내는 분', x => x.from.name],
  ['보내는 분 전화', x => x.from.phone],
  ['입금한 분', x => x.payer],
  ['송장번호', x => x.track],
];
export function recordOf(orders) {
  const list = orders.filter(x => x.sent).sort((a, b) => a.sent === b.sent ? (a.no < b.no ? -1 : 1) : a.sent < b.sent ? -1 : 1);
  return [RECORD.map(([name]) => name), ...list.map(x => RECORD.map(([, pick]) => pick(x)))];
}

export function byDay(orders) {
  const days = new Map();
  orders.filter(x => x.sent).forEach(x => days.set(x.sent, [...days.get(x.sent) ?? [], x]));
  return [...days].sort(([a], [b]) => (a < b ? 1 : -1));
}
// 이름, 전화, 주소, 상품, 송장번호에서 찾는다. 새것이 앞이다
export function search(orders, words) {
  const [word, number] = [flat(words).toLowerCase(), words.replace(/\D/g, '')];
  const byNumber = /^[\d\s-]+$/.test(words.trim()) && number.length > 2;
  return !word
    ? []
    : orders.filter(x => (byNumber && [x.phone, x.phone2, x.from.phone, x.track].some(y => y.replace(/\D/g, '').includes(number)))
      || [x.name, x.who, x.from.name, x.payer, x.address, ...x.items.map(y => y.name)].some(y => flat(y).toLowerCase().includes(word))).reverse();
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채운다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const day = x => (isDay(x) ? x : '');
  const list = x => (Array.isArray(x) ? x : []);
  const objects = x => list(x).filter(y => y && typeof y === 'object');
  const whole = (x, least, most) => (Number.isFinite(x) ? Math.min(most, Math.max(least, Math.round(x))) : least);
  const [shop, made] = [Object(raw.shop), Object(raw.made)];
  return {
    shop: {
      name: text(shop.name, MAX.name),
      phone: text(shop.phone, MAX.phone),
      zip: text(shop.zip, MAX.zip),
      address: text(shop.address, MAX.address),
      me: text(shop.me, MAX.name),
      courier: text(shop.courier, MAX.courier),
      products: objects(shop.products).filter(x => text(x.name, MAX.item).trim()).slice(0, MANY.products).map(({ name, also }) => ({ name: text(name, MAX.item).trim(), also: text(also, MAX.also) })),
    },
    made: { day: day(made.day), count: whole(made.count, 0, 1e6) },
    orders: objects(raw.orders).map((x) => {
      const [from, was] = [Object(x.from), Object(x.was)];
      return {
        id: typeof x.id === 'string' && x.id ? x.id : newId(),
        no: text(x.no, 20),
        wrote: day(x.wrote),
        day: day(x.day),
        who: text(x.who, MAX.name),
        name: text(x.name, MAX.name),
        phone: text(x.phone, MAX.phone),
        phone2: text(x.phone2, MAX.phone),
        zip: text(x.zip, MAX.zip),
        address: text(x.address, MAX.address),
        items: objects(x.items).slice(0, MANY.items).map(({ name, qty, doubt, many }) => ({
          name: text(name, MAX.item),
          qty: whole(qty, 1, 9999),
          doubt: ITEM.includes(doubt) ? doubt : '',
          many: list(many).filter(y => typeof y === 'string').slice(0, 10),
        })),
        note: text(x.note, MAX.note),
        from: { name: text(from.name, MAX.name), phone: text(from.phone, MAX.phone) },
        payer: text(x.payer, MAX.name),
        pictures: whole(x.pictures, 0, 999),
        raw: text(x.raw, MAX.raw),
        left: list(x.left).filter(y => typeof y === 'string').slice(0, 50),
        was: Object.fromEntries(['address', 'zip', 'phone', 'items'].filter(key => text(was[key], MAX.address)).map(key => [key, text(was[key], MAX.address)])),
        doubts: list(x.doubts).filter(y => KEPT.includes(y)),
        checked: x.checked === true,
        sent: day(x.sent),
        track: tidy(text(x.track, MAX.track)),
        told: day(x.told),
      };
    }),
  };
}
