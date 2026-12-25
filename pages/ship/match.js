// 택배사에서 받은 송장번호를 주문에 되붙인다. 한 분에게만 맞을 때만 붙이고, 헷갈리는 것은 사람에게 묻는다
import { digits } from '../phone/core/phone.js';
import { personKey } from './orders.js';
import { alike, isMasked, nameKey, phoneKey, phonesOf, sameAddress, sameKey, sameTown, tidy, toDoor } from './people.js';

const numberKey = text => tidy(text).replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const bareKey = key => (/^\d+$/.test(key) ? key.replace(/^0+(?=\d)/, '') : key); // 엑셀 화면의 001001 과 다른 파일의 1001 은 같은 번호다
const wordKey = text => tidy(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const trackOf = value => tidy(value).replace(/[\s-]/g, '');
export const isTrack = text => /^[a-z]{0,3}\d{8,14}[a-z]{0,2}$/i.test(text);

// 송장번호가 든 표 → 송장 줄들
export function tracksOf({ columns, rows }, file = 0) {
  const some = (what, test = () => true) => columns.filter(x => x.what === what && test(x)).sort((a, b) => b.rank - a.rank || a.i - b.i).map(x => x.i);
  const mine = x => x.who === 'to' || x.who === '';
  const [tracks, orders, items, couriers, days] = [some('track'), [...some('order'), ...some('line')], some('item'), some('courier'), some('when')];
  const [names, phones] = [some('name', mine), some('phone', mine)];
  const [whole, detail] = [some('addr', x => mine(x) && x.part !== 'detail'), some('addr', x => mine(x) && x.part === 'detail')];
  return rows.map(({ at, cells }) => {
    const text = i => tidy(cells[i]);
    const first = list => list.map(text).find(Boolean) ?? '';
    return {
      file,
      at,
      track: trackOf(tracks.map(text).find(x => isTrack(trackOf(x))) ?? first(tracks)),
      ids: orders.flatMap(i => text(i).split(/[,/;|\s]+/)).map(numberKey).filter(x => x.length > 3),
      name: first(names),
      phones: phonesOf(...phones.map(text)),
      address: [first(whole), first(detail)].filter(Boolean).join(' '),
      item: first(items),
      courier: first(couriers),
      day: first(days),
    };
  }).filter(x => x.track);
}

// x, y 는 phoneKey 가 준 것
const samePhone = (x, y) => x.length > 7 && y.length > 7 && (alike(x, y) || (!isMasked(x) && !isMasked(y) && digits(x).slice(-8) === digits(y).slice(-8)));

// 주문을 받는 분끼리 모은다
function peopleOf(lines) {
  const all = new Map();
  lines.forEach((x, i) => {
    const key = personKey(x);
    all.has(key) || all.set(key, { p: all.size, id: key, name: x.name, key: nameKey(x.name), address: x.address, phones: new Set(), at: [] });
    const one = all.get(key);
    [x.phone, x.phone2].filter(Boolean).forEach(y => one.phones.add(y));
    one.at.push(i);
  });
  return Array.from(all.values(), one => ({ ...one, phones: Array.from(one.phones), calls: Array.from(one.phones, phoneKey) }));
}

// 모두와 하나씩 견주면 주문이 많을 때 느리다. 전화는 끝 네 자리, 이름은 첫 글자로 먼저 추린다. 그 자리가 가려진 분은 늘 견준다
function pages(people, keysOf, sign) {
  const [all, hidden] = [new Map(), []];
  people.forEach(one => keysOf(one).filter(Boolean).forEach((key) => {
    const at = sign(key);
    if (isMasked(at)) {
      hidden.push(one);
      return;
    }
    all.has(at) || all.set(at, []);
    all.get(at).push(one);
  }));
  return keys => Array.from(new Set(keys.filter(Boolean).flatMap(key => isMasked(sign(key)) ? people : [...all.get(sign(key)) ?? [], ...hidden]))).sort((a, b) => a.p - b.p);
}

// 송장 하나가 어느 분 것인지 이름, 전화, 주소로 찾는다. { who: [후보], sure: 묻지 않고 붙여도 되는지 }
// once(이름): 송장 파일에 그 이름이 한 번만 나오는지
function find({ name, phones, address }, { byTail, byFirst }, once) {
  const [key, calls] = [nameKey(name), phones.map(phoneKey)];
  const named = one => sameKey(key, one.key);
  const called = one => calls.some(x => one.calls.some(y => samePhone(x, y)));
  const placed = one => address && sameAddress(address, one.address);
  const near = list => list.length > 1 ? (some => some.length ? some : list)(list.filter(placed)) : list; // 여럿이면 주소가 맞는 쪽

  if (phones.length) {
    const byPhone = byTail(calls).filter(called);
    const both = near(name ? byPhone.filter(named) : byPhone);
    if (both.length) {
      return { who: both, sure: both.length === 1 };
    }
    return { who: byPhone.length ? byPhone : byFirst([key]).filter(x => named(x) && placed(x)), sure: false }; // 이름이나 전화 한쪽만 같다
  }
  const byName = byFirst([key]).filter(named);
  const both = byName.filter(placed);
  if (both.length) {
    return { who: both, sure: both.length === 1 };
  }
  // 주소가 시군구까지만 맞으면, 가리지 않은 이름이 양쪽에 하나씩뿐일 때만 믿는다
  const [one] = byName;
  return { who: byName, sure: byName.length === 1 && !isMasked(name) && !isMasked(one.name) && once(name) && sameTown(address, one.address) };
}

// 송장이 둘 이상인 분의 것 가운데 한 줄에 적을 번호를 고른다. list: 그분께 온 송장, i: 주문 줄, alone: 그분의 주문이 한 줄뿐인지
// → { track, guessed: 사람이 보아야 하는지 }
const numbersOf = list => Array.from(new Set(list.map(x => x.track)));
function choose(list, i, item, alone) {
  const own = list.filter(x => x.lines?.has(i));
  // 주문번호도 전화도 없이 동까지만 적힌 송장은 이름이 같은 다른 분의 것일 수 있다
  const pool = own.length ? own : list.filter(x => x.lines || x.phones.length || toDoor(x.address));
  const key = wordKey(item);
  const named = key.length < 2 ? [] : pool.filter(x => (some => some.length > 1 && (some.includes(key) || key.includes(some)))(wordKey(x.item)));
  const best = numbersOf(named.length ? named : pool);
  if (best.length === 1 || (own.length && alone)) { // 한 주문을 여러 상자로 보냈으면 어느 번호든 그 주문의 것이다
    return { track: best[0], guessed: false };
  }
  const days = pool.map(x => x.day.replace(/\D/g, ''));
  const last = days.every(x => x.length > 7) ? days.slice().sort().pop() : undefined; // 날짜가 있으면 늦게 보낸 것부터
  return { track: (pool.find((_, n) => last === undefined || days[n] === last) ?? { track: '' }).track, guessed: true };
}

// lines: 주문 줄, tracks: 송장 줄, chosen: 사람이 정한 것(송장 자리 → 받는 분의 id, 빈 글이면 아무도 아님)
// → { numbers: 주문 줄마다 송장번호(없으면 ''), asks: 물어볼 송장, lonely: 주문에 없는 송장, left: 번호를 못 붙인 주문 줄, many: 송장이 둘 이상인 분(tracks: 송장 자리들, guessed: 사람이 보아야 하는지. 누구 것인지도 모르면 번호를 비워 둔다), shared: 두 분에게 붙은 번호 }
export function attach(lines, tracks, chosen = {}) {
  const people = peopleOf(lines);
  const owner = [];
  people.forEach(({ at }, p) => at.forEach((i) => {
    owner[i] = p;
  }));
  const index = { byTail: pages(people, x => x.calls, x => x.slice(-4)), byFirst: pages(people, x => [x.key], x => x[0]) };
  const [byId, byBare] = [new Map(), new Map()]; // 적힌 그대로 먼저 찾고, 없으면 앞의 0 을 떼고 찾는다
  lines.forEach((x, i) => [x.no, x.order].map(numberKey).filter(y => y.length > 3).forEach(id => [[byId, id], [byBare, bareKey(id)]].forEach(([map, y]) => {
    map.has(y) || map.set(y, []);
    map.get(y).push(i);
  })));
  const names = new Map();
  tracks.forEach(({ name }) => names.set(nameKey(name), (names.get(nameKey(name)) ?? 0) + 1));
  const once = name => names.get(nameKey(name)) === 1;
  const byPerson = new Map(people.map(x => [x.id, x.p]));
  const got = people.map(() => []); // 받는 분마다 { track, item, lines }
  const [asks, lonely, rest] = [[], [], []];
  // 주문번호가 맞는 것부터 붙인다
  tracks.forEach((track, t) => {
    const pick = chosen[t];
    if (pick === '' || byPerson.has(pick)) {
      pick ? got[byPerson.get(pick)].push({ t, ...track }) : lonely.push(t);
      return;
    }
    const lines = new Set(track.ids.flatMap(id => byId.get(id) ?? byBare.get(bareKey(id)) ?? []));
    const who = Array.from(new Set(Array.from(lines, i => owner[i]))).sort((a, b) => a - b);
    if (!who.length) {
      rest.push(t);
      return;
    }
    // 번호는 같은데 이름도 전화도 다르면 다른 가게의 번호가 우연히 같은 것일 수 있다
    const sure = who.filter(p => !track.name || sameKey(nameKey(track.name), people[p].key) || track.phones.some(x => people[p].calls.some(y => samePhone(phoneKey(x), y))));
    sure.length ? sure.forEach(p => got[p].push({ t, ...track, lines })) : asks.push({ t, who });
  });
  const already = got.map(list => list.length > 0);
  rest.forEach((t) => {
    const { who, sure } = find(tracks[t], index, once);
    const list = who.map(one => one.p);
    // 송장에 다른 주문번호가 적혀 있고 그분께는 이미 번호가 붙었으면, 예전에 보낸 것이다
    const others = tracks[t].ids.length ? list.filter(p => !already[p]) : list;
    if (!others.length) {
      lonely.push(t);
    }
    else if (sure) {
      got[others[0]].push({ t, ...tracks[t] });
    }
    else {
      asks.push({ t, who: others });
    }
  });
  asks.sort((a, b) => a.t - b.t);
  lonely.sort((a, b) => a - b);
  const numbers = lines.map(() => '');
  const [many, owners] = [[], new Map()];
  people.forEach(({ at }, p) => {
    const list = got[p];
    const all = numbersOf(list);
    all.forEach(x => owners.set(x, [...owners.get(x) ?? [], p]));
    if (all.length < 2) {
      at.forEach((i) => {
        numbers[i] = all[0] ?? '';
      });
      return;
    }
    // 송장이 둘 이상인 분. 나눠 보냈거나 어제도 보낸 분이다
    const picked = at.map(i => choose(list, i, lines[i].item, at.length === 1));
    at.forEach((i, n) => {
      numbers[i] = picked[n].track;
    });
    many.push({ who: p, tracks: all.map(track => list.find(x => x.track === track).t), guessed: picked.some(x => x.guessed) });
  });
  return {
    people,
    numbers,
    asks,
    lonely,
    left: lines.map((_, i) => i).filter(i => !numbers[i]),
    many,
    shared: Array.from(owners).filter(([, list]) => list.length > 1).map(([track, who]) => ({ track, who })),
  };
}
