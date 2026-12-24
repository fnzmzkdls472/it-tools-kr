// 주문 파일의 표를 주문 줄로 바꾸고, 같은 분에게 갈 것을 한 상자로 묶는다
import { addressKey, addressOf, farAway, hasNumber, isMasked, isPhone, nameKey, phoneKey, phonesOf, tidy, zipOf } from './people.js';

const CANCEL = /취소|반품|환불|교환|미결제|미입금|입금\s*(?:대기|전|확인\s*중)|결제\s*(?:대기|전|실패)/;
const SENT = /배송\s*(?:중|완료|시작)|발송\s*(?:완료|처리)|구매\s*(?:확정|결정)|수취\s*확인|거래\s*완료/;
const NONE = /^(?:단일\s?(?:상품|옵션|품목)|옵션\s?없음|없음|선택\s?안\s?함|기본|default|none|n\/a|[-./]|0)$/i;
const PICTURES = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200D|\uFE0F/gu;
const PLAIN = /[©®™‼⁉↔-↪▪▫▶◀●○■□◆◇★☆♠♣♥♦♨☎☏☜☞♂♀♩♪♬✓✔✖〒㈜㉿]/u; // 옛 한글 글자표에도 있거나 흔히 쓰는 기호
export const SHRUNK = /^\d(?:\.\d+)?E\+\d+$/i; // 엑셀이 줄여 버린 번호. 뒷자리는 되찾을 수 없다

const TOTAL = /^(?:합\s*계|총\s*계|소\s*계|계|total)$/i;

// 그림 문자(이모지)를 뺀다
export const unpicture = text => tidy(text.replace(PICTURES, c => PLAIN.test(c) ? c : ''));
function count(value) {
  const n = typeof value === 'number' ? value : Number(/\d+(?:,\d{3})*/.exec(tidy(value))?.[0].replaceAll(',', ''));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

// table: tableOf 가 준 것 → { lines: 주문 줄들, dropped: 받는 분도 상품도 없어 뺀 줄 수 }
export function ordersOf({ columns, rows }, file = 0) {
  const some = (what, test = () => true) => columns.filter(x => x.what === what && test(x)).sort((a, b) => b.rank - a.rank || a.i - b.i).map(x => x.i);
  const mine = x => x.who === 'to' || x.who === '';
  const names = some('name', mine);
  const buyers = some('name', x => x.who === 'buyer');
  const phones = some('phone', mine);
  const others = some('phone', x => x.who === 'buyer');
  const addr = part => some('addr', x => mine(x) && x.part === part);
  const [full, plain, base, detail, old] = ['full', '', 'base', 'detail', 'old'].map(addr);
  const zips = some('zip', mine);
  const notes = some('note', x => x.who !== 'from');
  const [items, options, extras, qtys, boxes, ids, orders, codes, statuses, tracks, couriers, ways, pays, claims, days] = ['item', 'option', 'extra', 'qty', 'boxes', 'line', 'order', 'code', 'status', 'track', 'courier', 'way', 'pay', 'claim', 'when'].map(x => some(x));

  const all = rows.filter(({ cells }) => !cells.some(x => TOTAL.test(tidy(x)))).map(({ at, cells }) => {
    const text = i => tidy(cells[i]);
    const first = list => list.map(text).find(Boolean) ?? '';
    const [street, more] = [first(base) || (detail.length ? first(plain) : ''), first(detail)];
    const whole = first(full) || (street ? (more && !street.endsWith(more) ? `${street} ${more}` : street) : first(plain)) || first(old);
    const { text: address, zip } = addressOf(whole);
    const [phone = '', phone2 = ''] = phonesOf(...phones.map(text));
    const [ordered = ''] = phonesOf(...others.map(text));
    const [item, option] = [first(items), first(options)];
    return {
      file,
      at,
      no: first(ids),
      order: first(orders),
      name: first(names) || first(buyers),
      phone: phone || ordered,
      phone2,
      zip: zipOf(first(zips)) || zip,
      address,
      base: street && addressOf(street).text,
      detail: street && more,
      note: first(notes.slice(0, 1)) || first(notes),
      item: item || option,
      option: !item || !option || NONE.test(option) || option === item || item.endsWith(option) ? '' : option,
      extra: extras.map(text).filter(x => x && !NONE.test(x)).join(', '),
      qty: count([...qtys, ...boxes].slice(0, 1).map(i => cells[i])[0] ?? 1), // 수량 칸 없이 박스수량만 적은 명단은 그것이 몇 개인지다
      code: first(codes),
      buyer: first(buyers),
      status: statuses.map(text).filter(Boolean).join(' '),
      pay: pays.map(text).filter(Boolean).join(' '),
      track: first(tracks),
      courier: first(couriers.slice(0, 1)),
      way: first(ways.slice(0, 1)),
      claim: /^(?:y|yes|예|네|o|있음|true)$/i.test(first(claims)),
      day: first(days.slice(0, 1)),
    };
  });
  // 상품이 여럿인 주문을 셀 병합으로 적은 파일은 둘째 상품부터 받는 분 칸이 비어 있다. 윗줄의 것을 이어 쓴다
  const lines = [];
  let last;
  all.forEach((x) => {
    if (x.name || x.phone || x.address) {
      last = x;
      lines.push(x);
    }
    else if (last && x.item && (!x.order || x.order === last.order)) {
      lines.push({ ...last, at: x.at, no: x.no, item: x.item, option: x.option, extra: x.extra, qty: x.qty, code: x.code, status: x.status || last.status, track: x.track, claim: x.claim });
    }
  });
  return { lines, dropped: all.length - lines.length };
}

// 보내지 않을 줄을 가린다: 'cancel' 취소나 입금 전, 'sent' 이미 보낸 것, 'twice' 다른 파일에도 있는 같은 주문
export function sort(lines) {
  const seen = new Map();
  return lines.map((x) => {
    const id = x.no || (x.order && [x.order, x.item, x.option, nameKey(x.name)].join('|'));
    const twice = id && seen.has(id) && (x.no || seen.get(id) !== x.file);
    id && !seen.has(id) && seen.set(id, x.file);
    return { ...x, aside: twice ? 'twice' : CANCEL.test(x.status) ? 'cancel' : x.track || SENT.test(x.status) ? 'sent' : '' };
  });
}

export const personKey = x => [nameKey(x.name), phoneKey(x.phone).slice(-8), addressKey(x.address)].join('|');

const itemKey = x => `${x.item}|${x.option}|${x.extra}`;
// shorts: 줄여 적은 이름('상품|옵션' → 짧은 이름)
export const shortKey = x => [x.item, x.option].filter(Boolean).join(' / ');
export function goods(x, shorts = {}) {
  const short = shorts[shortKey(x)];
  return [short || (x.option ? `${x.item} (${x.option})` : x.item), x.extra].filter(Boolean).join(' + ');
}

// 보내는 분이 주문마다 따로 있으면(from) 보내는 분까지 같아야 한 상자다
const boxKey = ({ from, ...x }) => from ? [personKey(x), nameKey(from.name), phoneKey(from.phone)].join('|') : personKey(x);
// 같은 분, 같은 전화, 같은 주소로 갈 것을 한 상자로 묶는다. together 가 아니면 주문 한 줄이 한 상자다
export function parcels(lines, { together = true } = {}) {
  const boxes = new Map();
  lines.forEach((x, i) => {
    const key = together && x.name && x.address ? boxKey(x) : `${i}`;
    boxes.has(key) || boxes.set(key, []);
    boxes.get(key).push(x);
  });
  return Array.from(boxes.values(), (list) => {
    const [one] = list;
    const items = new Map();
    list.forEach((x) => {
      const key = itemKey(x);
      const same = items.get(key);
      same ? same.qty += x.qty : items.set(key, { ...x });
    });
    const pick = name => list.map(x => x[name]).find(Boolean) ?? '';
    return {
      lines: list,
      from: one.from,
      name: one.name,
      phone: pick('phone'),
      phone2: list.flatMap(x => [x.phone2, x.phone]).find(x => x && x !== pick('phone')) ?? '',
      zip: pick('zip'),
      address: one.address,
      base: pick('base'),
      detail: pick('detail'),
      note: Array.from(new Set(list.map(x => unpicture(x.note)).filter(Boolean))).join(' / '),
      items: Array.from(items.values()),
      qty: list.reduce((n, x) => n + x.qty, 0),
      buyer: pick('buyer'),
      order: pick('order'),
      no: pick('no'),
      code: Array.from(new Set(list.map(x => x.code).filter(Boolean))).join(', '),
    };
  });
}

// 보내기 전에 사람이 볼 것. { kind, list: [이름, 까닭] }
export function doubts(boxes) {
  const found = { phone: [], address: [], shrunk: [], pay: [], claim: [], near: [], far: [], picture: [] };
  const [people, places] = [new Map(), new Map()];
  boxes.forEach((x, i) => {
    isPhone(x.phone) || found.phone.push([x.name || `${i + 1}번째 줄`, x.phone]);
    (!x.address || !hasNumber(x.address) || isMasked(x.address)) && found.address.push([x.name || `${i + 1}번째 줄`, x.address]);
    x.lines.some(y => SHRUNK.test(y.no) || SHRUNK.test(y.order)) && found.shrunk.push([x.name, x.lines.map(y => y.no || y.order).find(y => SHRUNK.test(y))]);
    x.lines.some(y => /착불|후불/.test(y.pay)) && found.pay.push([x.name, x.lines.map(y => y.pay).find(y => /착불|후불/.test(y))]);
    x.lines.some(y => y.claim) && found.claim.push([x.name, '']);
    x.lines.some(y => unpicture(y.note) !== tidy(y.note)) && found.picture.push([x.name, '']);
    farAway(x.address, x.zip) && found.far.push([x.name, x.address.split(' ').slice(0, 2).join(' ')]);
    const who = `${nameKey(x.name)}|${phoneKey(x.phone)}`;
    const where = addressKey(x.address);
    if (people.has(who) && people.get(who) !== where) {
      found.near.push([x.name, '이름과 전화는 같은데 주소가 다릅니다']);
    }
    else if (where && places.has(where) && places.get(where) !== who) {
      found.near.push([x.name, '주소는 같은데 이름이나 전화가 다릅니다']);
    }
    people.set(who, where);
    where && places.set(where, who);
  });
  return Object.entries(found).filter(([, list]) => list.length).map(([kind, list]) => ({ kind, list }));
}

// 무엇을 몇 개 싸야 하는지
export function packing(lines, shorts) {
  const all = new Map();
  lines.forEach((x) => {
    const key = goods(x, shorts);
    all.set(key, (all.get(key) ?? 0) + x.qty);
  });
  return Array.from(all, ([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'ko'));
}
