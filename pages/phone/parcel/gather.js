// 붙여 넣은 글을 주문으로 나눈다. 받는 분이 여럿이면 한 분씩 떼고, 헷갈리는 것은 doubts 에 까닭을 적는다
import { addressKey, farAway, hasNumber, nameKey, toDoor } from '../../ship/people.js';
import { moveDay } from '../core/day.js';
import { itemsIn, polite } from './items.js';
import { SPEAKS, linesOf, read, settle } from './lines.js';
import { mend } from './mend.js';
import { nameIn } from './pieces.js';
import { split } from './split.js';
import { speeches, talkOf } from './talk.js';
import { AGAIN, FIX, MORE, SORRY, TURN, isName, isWord } from './words.js';

export const UNCLEAR = /^(?:중|동|서|남|북|강서)구[\s,]|^고성군|^광주시/; // 여러 시도에 있는 이름
const KIND = { name: 'N', phone: 'P', addr: 'A', item: 'I' };
const PERSON = ['N', 'P', 'A'];
const unique = list => Array.from(new Set(list));
const isBreak = x => ['blank', 'bubble', 'rule'].includes(x.gap) || x.numbered;
const isApart = gap => !['next', 'same'].includes(gap);

// 나누는 데 쓰는 조각만 추린다 → [{ kind, at: [자리들], text, gap, numbered }]
function coreOf(list) {
  const labelled = list.some(x => x.who === 'from' && x.what === 'name');
  const others = list.some(x => x.what === 'name' && !x.intro && !x.who);
  const kindOf = (x) => {
    if (x.intro) { // '홍길동입니다'는 받는 분이 따로 있으면 보내는 분이다
      return labelled ? (others ? '' : 'N') : 'S';
    }
    return x.who === 'payer' ? '' : x.who === 'from' ? (['name', 'phone'].includes(x.what) ? 'S' : '') : KIND[x.what] ?? '';
  };
  const core = [];
  list.forEach((x, at) => {
    const kind = kindOf(x);
    const last = core[core.length - 1];
    if (kind === 'S' && last?.kind === 'S' && last.at.every(k => list[k].what !== x.what)) { // 보내는 분의 이름과 전화는 한 덩어리
      last.at.push(at);
      last.text += x.text;
    }
    else if (kind) {
      core.push({ kind, at: [at], text: x.text, sure: Boolean(x.sure) });
    }
  });
  return core;
}

// 한 분이 적은 글은 받는 분마다 모양이 같다. 적은 차례, 이름표, 줄 수가 서로 다르면 여러 분의 글을 함께 붙여 넣은 것일 수 있다
function isOneHand(rows, groups) {
  const orders = groups.map(([a, b]) => unique(rows.slice(a, b).map(x => x.kind)).join('')).sort((a, b) => b.length - a.length);
  const inside = (short, long) => Array.from(short).reduce((at, x) => at < 0 ? at : long.indexOf(x, at) + 1 || -1, 0) >= 0;
  const looks = groups.map(([a, b]) => `${rows.slice(a, b).some(x => x.sure)} ${rows.slice(a + 1, b).every(x => x.gap === 'same')}`);
  return orders.every(x => inside(x, orders[0])) && unique(looks).length === 1;
}

// 빈 줄 없이 이어 적은 글에서 누구는 상품이 있고 누구는 없으면, 상품이 한 분씩 밀려 읽혔을 수 있다 → 그런 묶음의 번호
function shifted(rows, groups) {
  const has = groups.map(([a, b]) => rows.slice(a, b).some(x => x.kind === 'I'));
  const runs = [];
  groups.forEach(([a], g) => g && !rows[a].numbered && ['next', 'same', 'bubble'].includes(rows[a].gap) ? runs[runs.length - 1].push(g) : runs.push([g]));
  return has.filter(Boolean).length > 1 ? runs.filter(run => run.some(g => has[g]) && run.some(g => !has[g])).flat() : [];
}

// 하나뿐인 '보내는 분'이 누구의 것인지 → { owner: 붙어 있는 주문의 번호(없으면 모두의 것), alone: 그 주문에만 넣을지, doubt: 다른 주문도 같은지 물어야 하는지 }
// 여러 분의 글을 함께 넣었으면 한 분의 '보내는 분'이 다른 분들의 주문에 들어가면 안 된다. 한 분이 여러 곳에 보내는 글이면 끝이나 처음에 한 번만 적는다
// touches(a, b): 두 조각이 같은 줄에 있는지, one: 한 분이 쓴 글인지
function reachOf(common, rows, groups, { breaks, touches, gaps, one, others, full }) {
  const people = rows.flatMap((x, k) => PERSON.includes(x.kind) ? [{ at: x.at[0], g: groups.findIndex(([a, b]) => k >= a && k < b) }] : []);
  const [before, after] = [[...people].reverse().find(x => x.at < common.at[0]), people.find(x => x.at > common.at[0])];
  const [up, down] = [before && breaks(before.at, common.at[0]) === 0, after && breaks(common.at[common.at.length - 1], after.at) === 0];
  if (before && after) { // 받는 분들 사이에 적었으면 붙어 있는 주문의 것이다
    const owner = before.g === after.g || (up && !down) ? before.g : down && !up ? after.g : -1;
    return { owner, alone: owner >= 0, doubt: owner < 0 || !(others && full) };
  }
  const near = before ?? after;
  const beside = near && (before ? touches(before.at, common.at[0]) : touches(common.at[common.at.length - 1], after.at));
  if (others && (up || down) && (beside || full)) {
    return { owner: near.g, alone: true, doubt: false };
  }
  return (up || down) && (gaps.every(isApart) || gaps.includes('turn') || !one) ? { owner: near.g, alone: false, doubt: true } : { owner: undefined, alone: false, doubt: false };
}

// 조각 → [{ core: 주문의 조각, more: 부탁과 읽지 못한 글, unsure }] 와 모두의 보내는 분
function group(list, isOne) {
  const count = [];
  list.forEach((x, k) => count.push((count[k - 1] ?? 0) + (isBreak(x) ? 1 : 0)));
  const breaks = (a, b) => count[b] - count[a];
  const core = coreOf(list);
  const senders = core.filter(x => x.kind === 'S');
  const common = senders.length === 1 ? senders[0] : undefined;
  const rows = core.filter(x => x !== common);
  rows.forEach((x, k) => { // 사이에 낀 다른 조각의 빈 줄도 센다
    const between = list.slice((rows[k - 1]?.at[0] ?? -1) + 1, x.at[0] + 1);
    const turned = k > 0 && between.some(y => ['hello', 'money', 'words'].includes(y.what) && TURN.test(y.text));
    x.gap = between.some(y => y.gap === 'rule') ? 'rule' : turned ? 'turn' : ['blank', 'bubble', 'next'].find(gap => between.some(y => y.gap === gap)) ?? 'same';
    x.numbered = between.some(y => y.numbered);
  });
  const { groups, unsure } = split(rows);
  shifted(rows, groups).forEach(g => unsure.add(g));
  const owner = list.map(() => -1);
  groups.forEach(([a, b], g) => rows.slice(a, b).forEach(x => x.at.forEach(k => (owner[k] = g))));
  const picked = groups.map((_, g) => ({ core: [], more: [], unsure: unsure.has(g) }));
  const next = list.map(() => -1);
  for (let k = list.length - 2; k >= 0; k--) {
    next[k] = owner[k + 1] >= 0 ? k + 1 : next[k + 1];
  }
  let last = -1;
  list.forEach((x, k) => {
    if (owner[k] >= 0) {
      picked[owner[k]].core.push(x);
      last = k;
    }
    else if (!common?.at.includes(k) && groups.length) { // 부탁과 읽지 못한 글은 가까운 주문에 붙인다
      const back = last >= 0 && (next[k] < 0 || breaks(last, k) <= breaks(k, next[k]));
      picked[owner[back ? last : next[k]]].more.push(x);
    }
  });
  const gaps = groups.slice(1).map(([a]) => rows[a].numbered ? 'number' : rows[a].gap);
  const one = isOne || groups.length < 2 || isOneHand(rows, groups);
  const others = gaps.every(isApart) && !one; // 빈 줄로 떨어져 있고 적은 모양도 다르다: 여러 분의 글이다
  const full = groups.every(([a, b]) => rows.slice(a, b).some(x => x.kind === 'I')); // 저마다 상품을 적었는지. 한 분이 여러 곳에 보낼 때는 상품을 한 번만 적기도 한다
  const touches = (a, b) => list[a].lines.some(x => list[b].lines.includes(x));
  const reach = common && groups.length > 1 ? reachOf(common, rows, groups, { breaks, touches, gaps, one, others, full }) : { owner: undefined, alone: false, doubt: false };
  return { groups: picked, common: common ? common.at.map(k => list[k]) : [], apart: others && full, ...reach };
}

const NOBODY = { name: '', phone: '' };
const field = (list, what) => list.filter(x => x.what === what);
function fromOf(list) {
  const mine = list.filter(x => x.who === 'from' || x.intro);
  const names = field(mine, 'name');
  const name = names.find(x => !x.intro) ?? names[0];
  const [phone] = field(mine, 'phone');
  return { name: name?.text ?? '', phone: phone?.text ?? '', intro: Boolean(name?.intro), orderer: Boolean(name?.orderer ?? phone?.orderer), lent: Boolean(phone?.lent) };
}
const isSome = from => Boolean(from.name || from.phone);

// '지난번 귤 맛있어서 또 시켜요 / 5키로 세 박스요': 크기도 개수도 없이 나온 이름은 따로 시킨 것이 아니라, 개수를 적은 그 상품 이야기다
function gist(items) {
  const about = (x, y) => x.loose && !y.loose && y.known && (x.many ?? [x.known ? x.name : '']).includes(y.name);
  return {
    items: items.filter(x => !items.some(y => about(x, y))).map(x => x.doubt === 'size' && items.some(y => about(y, x)) ? { ...x, doubt: '' } : x),
    said: items.filter(x => items.some(y => about(x, y)) && /\s/.test(x.loose)).map(x => x.loose),
  };
}

// 한 묶음의 조각에서 받는 분 한 분의 주문을 만든다
function orderOf({ core, more, unsure }, lent) {
  const doubts = new Set(unsure ? ['mix'] : []);
  const to = core.filter(x => x.who !== 'from' && !x.intro);
  const names = field(to, 'name');
  const sure = names.filter(x => !x.maybe);
  const spots = to.filter(x => ['phone', 'addr'].includes(x.what)).flatMap(x => x.lines);
  const near = sure.find(x => spots.includes(x.lines[0]) || x.who === 'to') ?? sure[sure.length - 1] ?? names[0]; // 전화나 주소와 같은 줄에 적은 이름을 먼저 본다
  unique(sure.map(x => x.text)).length > 1 && doubts.add('names');
  near?.maybe && doubts.add('maybe');
  const phones = field(to, 'phone');
  phones.some(x => x.wrong) && doubts.add('phone');
  const [phone = '', phone2 = ''] = unique(phones.map(x => x.text));
  const [addr] = field(to, 'addr');
  const all = [...core, ...more].sort((a, b) => a.lines[0] - b.lines[0]);
  const lots = field(core, 'item');
  const goods = gist(lots.flatMap(x => x.items));
  const mine = fromOf(core);
  const own = isSome(mine);
  const order = {
    name: near?.text ?? '',
    phone,
    phone2,
    zip: addr?.zip || field(all, 'zip')[0]?.text || '',
    address: addr?.text ?? '',
    items: goods.items,
    each: lots.some(x => x.each),
    total: Math.max(0, ...lots.map(x => x.total)),
    places: Math.max(0, ...lots.map(x => x.places)),
    notes: unique(field(all, 'note').map(x => x.text)),
    left: unique([...field(all, 'words').map(x => x.text).filter(x => polite(x) && !/^(?:번호|전화|연락|주소)[은는이가]?$/.test(x)), ...sure.filter(x => x.text !== near.text).map(x => x.text), ...goods.said]),
    from: own ? mine : lent,
    own,
    titled: near?.who === 'to',
    was: Object.assign({}, ...core.map(x => x.was)),
    lines: unique(all.flatMap(x => x.lines)).sort((a, b) => a - b),
    doubts,
  };
  const { from } = order;
  if (!order.name && from.intro) { // '홍길동입니다'라고만 적은 글
    Object.assign(order, { name: from.name, from: { ...from, name: '' } });
  }
  else if (!order.name && !order.phone && isSome(from) && order.address) { // 받는 분이 따로 없으면 주문하신 분이 받는 분이다
    Object.assign(order, { name: from.name, phone: from.phone, from: NOBODY });
    from.orderer || core.some(x => x.what === 'same') || doubts.add('self');
  }
  return order;
}

// '감귤 5kg 3박스요 / 2박스는 홍길동 … / 1박스는 이영희 …'처럼 상품은 한 번만 적고 개수를 사람마다 적은 글
function shareOut(orders) {
  const names = unique(orders.flatMap(x => x.items.filter(y => y.name && y.doubt !== 'name').map(y => y.name)));
  const counts = orders.map(x => x.items.filter(y => !y.name));
  if (orders.length > 1 && names.length === 1 && counts.every(x => x.length === 1)) {
    const one = orders.flatMap(x => x.items).find(y => y.name === names[0]);
    orders.forEach((x, i) => (x.items = [{ ...one, qty: counts[i][0].qty, doubt: ['name', 'qty'].includes(one.doubt) ? '' : one.doubt }]));
  }
}

const same = (a, b) => a.name === b.name && a.phone === b.phone;
// 주문들을 서로 견주어 빠진 것을 채운다. apart: 여러 분이 저마다 다 적은 글이라 서로 채워 줄 것이 없는지
function compare(orders, apart) {
  const lists = orders.filter(x => x.items.length);
  if (orders.length > 1 && lists.length === 1) { // 상품을 한 번만 적은 글. 모두에게 같은 것으로 넣고 보시게 한다
    const [first] = lists;
    const each = first.each || first.places === orders.length;
    orders.forEach((x) => {
      x.items = x === first ? x.items : first.items.map(y => ({ ...y }));
      each || x.doubts.add('shared');
    });
  }
  shareOut(orders);
  const senders = orders.filter(x => x.own && isSome(x.from));
  if (senders.length > 1 && !apart) {
    const one = senders.every(x => same(x.from, senders[0].from));
    orders.filter(x => !x.own).forEach(x => one ? (x.from = senders[0].from) : x.doubts.add('sender'));
  }
  // '보내는 분: 김철수 / 010-… / 홍길동 / 서울 …'의 전화는 받는 분의 것일 수도 있다
  const short = orders.filter(x => !x.phone && x.from.lent);
  const moved = short.length === 1 && !short[0].titled;
  if (moved) {
    short[0].phone = short[0].from.phone;
  }
  short.length && orders.filter(x => x.from.lent).forEach((x) => {
    x.from = moved ? { ...x.from, phone: '' } : x.from;
    x.doubts.add('lent');
  });
  const total = Math.max(0, ...orders.map(x => x.total));
  const sum = orders.reduce((n, x) => n + x.items.reduce((m, y) => m + y.qty, 0), 0);
  total && total !== sum && orders.forEach(x => x.doubts.add('total'));
}

const EXTRA = /(?:가격표?|영수증|명세서|거래명세표|금액|전단지?|스티커|상호|로고|쇼핑백|보냉백|아이스팩|포장지?)(?:은|는|을|를|도|이|가)?\s?(?:꼭\s?|좀\s?)?(?:빼\s?(?:고|주|줘)|추가|취소)/g; // '가격표는 빼 주세요'는 주문을 고치는 말이 아니다
// 빠지거나 덜 적힌 것을 적는다
// said: 그 주문의 글, open: 거기서 나중에 고친 줄을 뺀 것, told: 고친 줄
function look(x, { who, said, open, told }) {
  const { doubts } = x;
  if (!x.items.length && x.left.length === 1 && !SPEAKS.test(x.left[0]) && !isWord(x.left[0])) { // '천혜향 선물세트 1'처럼 상품인지 알 수 없는 한 줄
    x.items = itemsIn(x.left[0], { sure: true }).items.map(y => ({ ...y, doubt: 'maybe' }));
    x.left = x.items.length ? [] : x.left;
  }
  const inside = !x.name && /^(.*\d.*)\s\(([가-힣]{2,4})\)$/.exec(x.address); // '서울 … 110 (김길동)'
  if (inside && isName(inside[2]) === 'yes' && !/(?:[^길]동|[리읍면가])$/.test(inside[2])) { // '(어진동)'은 주소다
    [, x.address, x.name] = inside;
    doubts.add('maybe');
  }
  if (!x.name) {
    x.name = nameIn(who);
    doubts.add(x.name ? 'who' : 'name');
  }
  x.phone || doubts.add('nophone');
  if (!x.address) {
    doubts.add('noaddress');
    AGAIN.test(said) && doubts.add('again');
  }
  else if (!hasNumber(x.address) || !toDoor(x.address)) {
    doubts.add('door');
  }
  else if (UNCLEAR.test(x.address)) {
    doubts.add('province');
  }
  x.items.length || doubts.add('noitem');
  x.was.address && doubts.add('newaddr');
  x.was.phone && doubts.add('newphone');
  x.was.items && doubts.add('newitem');
  const asks = open.replace(EXTRA, ' ');
  (FIX.test(asks) || MORE.test(asks) || MORE.test(told.replace(/말고|아니라/g, ' '))) && doubts.add('change');
}

// 여러 분의 주문 뒤에 '김보기 주소 바뀌었어요 세종 …'이라고 적은 것은 그 이름의 주문을 고친 것이다
function absorb(orders, lines, told) {
  return orders.filter((x, i) => {
    const by = x.lines.filter(at => FIX.test(lines[at].whole));
    const same = orders.slice(0, i).filter(y => x.name && nameKey(y.name) === nameKey(x.name));
    const [old] = same;
    if (same.length !== 1 || x.items.length || !by.length || !(x.phone || x.address)) {
      return true;
    }
    if (x.address && addressKey(x.address) !== addressKey(old.address)) {
      Object.assign(old, { was: { ...old.was, address: old.address, zip: old.zip }, address: x.address, zip: x.zip });
    }
    if (x.phone && x.phone !== old.phone) {
      Object.assign(old, { was: { ...old.was, phone: old.phone }, phone: x.phone });
    }
    old.lines = unique([...old.lines, ...x.lines]).sort((a, b) => a - b);
    by.forEach(at => told.add(at));
    return false;
  });
}

// 한 사람이 이어서 쓴 글 → { orders, rest, alone: 보내는 분을 그 주문에만 넣었으면 그 번호 }
function ordersIn(speech, products) {
  const lines = linesOf(speech.texts);
  const { list, told } = mend(settle(read(lines), lines, products), lines);
  const { groups, common, apart, owner, alone, doubt } = group(list, Boolean(speech.who));
  const lent = fromOf(common);
  const bare = groups.flatMap((x, g) => x.core.some(y => ['name', 'phone'].includes(y.what)) ? [] : [g]);
  const only = groups.length < 2 || !isSome(lent) ? undefined : alone ? owner : !lent.intro && bare.length === 1 ? bare[0] : undefined; // 받는 분이 없는 주문이 하나뿐이면 보내는 분은 그 주문의 것이다
  const first = groups.map((x, g) => {
    const order = orderOf(x, only === undefined || only === g ? lent : NOBODY);
    isSome(lent) && doubt && owner !== g && order.doubts.add('sender');
    isSome(lent) && !doubt && owner === undefined && only !== undefined && only !== g && order.doubts.add('sender');
    return order;
  });
  const orders = absorb(first, lines, told);
  compare(orders, apart);
  const payer = list.find(x => x.who === 'payer' && x.what === 'name')?.text ?? '';
  orders.forEach((x) => {
    x.raw = x.lines.map(at => lines[at].whole).join('\n');
    const mine = orders.length > 1 ? x.lines : lines.map((_, at) => at);
    const textOf = list => list.map(at => lines[at].whole).join('\n');
    look(x, { who: speech.who, said: textOf(mine), open: textOf(mine.filter(at => !told.has(at))), told: textOf(mine.filter(at => told.has(at))) });
  });
  const isTalk = x => ['hello', 'money'].includes(x.what); // 인사와 입금했다는 말
  const plain = new Set(list.filter(isTalk).flatMap(x => x.lines));
  return {
    orders: orders.map(({ name, phone, phone2, zip, address, items, notes, from, left, raw, doubts, was }) => ({
      name,
      phone,
      phone2,
      zip,
      address,
      items: items.map(({ name, qty, known, doubt, many }) => ({ name, qty, known, doubt, ...many ? { many } : {} })),
      note: notes.join(' / '),
      from: { name: from.name, phone: from.phone },
      payer,
      who: speech.who,
      day: speech.day,
      pictures: speech.pictures,
      left,
      raw,
      far: farAway(address, zip),
      was,
      doubts: Array.from(doubts),
    })),
    alone: isSome(lent) && alone && !doubt ? orders.indexOf(first[owner]) : undefined,
    idle: list.every(isTalk),
    rest: groups.length ? [] : lines.filter((_, at) => !plain.has(at)).map(x => x.whole),
  };
}

const isHis = x => x.name && !x.doubts.includes('who'); // 이름을 글에 적었다
export const isWhole = x => Boolean(isHis(x) && x.phone && x.address && x.items.some(y => y.name)); // 이 글만으로 다 적힌 주문
// 누구의 무엇인지 적히지 않은 글: '두 박스로 해주세요'
const isBare = x => !x.phone && !x.address && !isHis(x) && x.items.every(y => !y.name);
// 같은 분의 앞 주문(old)에 이어지는 글로 볼 만한지: 상품이 없거나, 상품 이름 없이 개수만 있거나, 바꾼다는 말이 있고 다 적히지 않았거나, 앞의 주문에 빠진 것만 있다
export function isNext(x, old) {
  const isWhole = isHis(x) && x.phone && x.address;
  const isOther = isHis(x) && isHis(old) && nameKey(x.name) !== nameKey(old.name);
  return !x.items.length
    || (x.items.every(y => !y.name) && !(isWhole && old.phone))
    || (x.doubts.includes('change') && !(x.phone && x.address))
    || !((x.phone && old.phone) || (x.address && old.address) || old.items.length || isOther);
}
const isAsk = text => FIX.test(text) || MORE.test(text.replace(EXTRA, ' '));
const FEW = 40; // 한 사람이 이보다 많이 이어 쓴 글은 고치는 말에서 나누지 않는다
const isFull = orders => orders.length > 0 && orders.every(isWhole);
const hasPhone = text => (text.match(/\p{Nd}/gu)?.length ?? 0) > 8; // 전화번호가 들 만큼 숫자가 있다. 없으면 다 적힌 주문일 수 없다

// 한 사람이 이어서 쓴 글을 말풍선에서 나눈다. 그것만으로 다 적힌 주문이 든 말풍선은 따로 떼고, 그 밖의 말풍선은 앞의 주문에 붙인다
function bubbles(speech, products) {
  const { texts } = speech;
  const ordersOf = list => ordersIn({ ...speech, texts: list }, products).orders;
  const each = texts.length > 1 ? texts.map(x => hasPhone(x) ? ordersOf([x]) : []) : [];
  const full = each.filter(isFull);
  if (!full.length) {
    return [speech];
  }
  // 보내는 분을 한 번만 적었으면 다른 주문에도 맞는지 함께 읽어야 안다
  const sent = full.flat().filter(x => isSome(x.from)).length;
  const isShared = (sent > 0 && sent < full.flat().length) || texts.some((x, i) => !isFull(each[i] ?? []) && read(linesOf([x])).some(y => y.who === 'from'));
  if (isShared) {
    return [speech];
  }
  const list = [];
  let open = [];
  const cut = (texts, more = {}) => list.push({ ...speech, texts, pictures: list.length ? 0 : speech.pictures, ...more });
  const close = () => {
    open.length && (list.length && !isFull(ordersOf(open)) ? list[list.length - 1].texts.push(...open) : cut(open));
    open = [];
  };
  texts.forEach((text, i) => {
    if (!isFull(each[i])) {
      open.push(text);
      return;
    }
    const isFirst = open.length > 0 && !list.length && !isFull(ordersOf(open));
    const before = isFirst ? open : [];
    isFirst ? (open = []) : close();
    const items = orders => JSON.stringify(orders.map(x => x.items));
    cut([...before, text], { mixed: isFirst && items(ordersOf([...before, text])) !== items(each[i]) }); // 앞에 따로 적은 상품은 다른 분의 것일 수 있다
  });
  close();
  return list;
}

// 한 사람이 이어서 쓴 글에서, 고치거나 취소한다는 말 뒤에 다 적힌 새 주문이 오면 거기서 나눈다. 고치는 말은 앞의 주문의 것이다
function parts(speech, products) {
  const { texts } = speech;
  const isAfter = (text) => {
    const { orders } = ordersIn({ ...speech, texts: [text] }, products);
    return orders.length ? orders.every(x => isBare(x) || ((isAsk(text) || SORRY.test(text)) && !isWhole(x))) : isAsk(text);
  };
  for (let i = Math.min(texts.length, FEW) - 2; i >= 0; i -= 1) {
    const after = { ...speech, texts: texts.slice(i + 1), pictures: 0 };
    if (texts.length <= FEW && after.texts.some(hasPhone) && isAfter(texts[i])) {
      const { orders } = ordersIn(after, products);
      if (orders.length && orders.every(isWhole)) {
        return [...parts({ ...speech, texts: texts.slice(0, i + 1) }, products), after];
      }
    }
  }
  return [speech];
}

const LATER = 3; // 앞의 주문에서 이만큼의 날까지

// 한 사람이 한참 뒤에 따로 보낸 '주소 잘못 보냈어요 …', '두 박스로 해주세요', '취소할게요'를 앞의 주문에 이어서 읽는다. 이어 읽어도 달라지는 것이 없으면 없다
const seen = ({ orders }) => JSON.stringify(orders.map(x => ({ ...x, raw: '', left: [] })));
function follow(old, speech, got, products) {
  const [part, ...more] = got.orders;
  const near = !old.speech.day || !speech.day || speech.day <= moveDay(old.speech.day, LATER);
  const his = old.got.orders;
  const one = his.length === 1 ? his[0] : part && isHis(part) && his.find(x => nameKey(x.name) === nameKey(part.name));
  if (!near || !one || more.length || (part ? !isNext(part, one) : got.idle)) {
    return undefined;
  }
  const both = { ...old.speech, texts: [...old.speech.texts, ...speech.texts], pictures: old.speech.pictures + speech.pictures };
  const next = ordersIn(both, products);
  return next.orders.length === his.length && (part || seen(next) !== seen(old.got)) ? { speech: both, got: next } : undefined;
}

// 글(이나 talkOf 가 준 것) → { orders, rest: [주문으로 읽지 않은 줄 { who, day, line }], pictures: [사진만 보낸 분], talk,
//   loose: [누구의 무엇인지 적히지 않은 글 { who, day, raw, ask: 바꾸거나 취소한다는 말이 있는지 }],
//   senders: [보내는 분을 한 주문에만 넣은 것 { owner: 그 주문의 번호, others: 함께 온 다른 주문들의 번호 }] }
// 주문: { name, phone, phone2, zip, address, items: [{ name, qty, doubt, many }], note, from: { name, phone }, payer, who, day, pictures, left: 옮기지 않은 글, raw, far, was: 나중에 고치기 전의 { address, zip, phone, items }, doubts }
// me: 대화에서 가게가 쓰는 이름. since: 이날부터 온 글만 읽는다. products: [{ name, also }]
export function gather(given, { products = [], me = '', since = '' } = {}) {
  const talk = typeof given === 'string' ? talkOf(given) : given;
  const [list, orders, rest, loose, pictures, senders] = [[], [], [], [], [], []];
  const last = new Map(); // 사람마다 마지막 글
  speeches({ messages: talk.messages.filter(x => !x.day || x.day >= since) }, me).flatMap(x => bubbles(x, products)).flatMap(x => parts(x, products)).forEach((speech) => {
    const got = ordersIn(speech, products);
    speech.mixed && got.orders.forEach(x => x.doubts.push('mix'));
    const old = speech.who && last.get(speech.who);
    const both = old && follow(old, speech, got, products);
    if (both) {
      Object.assign(old, both);
      return;
    }
    list.push({ speech, got });
    got.orders.length && last.set(speech.who, list[list.length - 1]);
  });
  list.forEach(({ speech, got }) => {
    const at = orders.length;
    const ask = got.orders.every(isBare) && speech.texts.some(isAsk);
    (ask || !got.orders.length) && speech.texts.length > 0 && loose.push({ who: speech.who, day: speech.day, raw: speech.texts.join('\n'), ask });
    if (ask) {
      return;
    }
    got.alone === undefined || senders.push({ owner: at + got.alone, others: got.orders.map((_, i) => at + i).filter(i => i !== at + got.alone) });
    orders.push(...got.orders);
    rest.push(...got.rest.map(line => ({ who: speech.who, day: speech.day, line })));
    speech.pictures && !got.orders.length && pictures.push({ who: speech.who, day: speech.day, count: speech.pictures });
  });
  return { orders, rest, loose, pictures, senders, talk };
}
