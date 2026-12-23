// 맡은 물건 접수증의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { amount, bill } from '../core/bill.js';
import { isDay, korean, moveDay, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { comma, read } from '../core/money.js';
import { digits } from '../core/phone.js';

export { amount, bill, newId };
export { dayWord } from '../core/day.js';
export { doubt, isMobile, phoneText } from '../core/phone.js';

export const MAX = { no: 8, name: 20, phone: 20, place: 60, hours: 60, rules: 300, item: 40, work: 40, flaw: 200, worth: 80, spot: 20, memo: 200 };
export const MANY = { items: 20, photos: 4 };
export const BIG = 1e9; // 한 줄의 금액은 10억 원보다 작아야 한다

// 가게마다 다른 것
// paper: 손님에게 주는 것의 이름, item, work, flaw: 칸에 흐리게 보일 보기, works: 눌러서 넣는 할 일
// worth: 산 값을 묻는지, rules: 맨 아래에 넣을 말(고칠 수 있다)
export const TRADES = {
  wash: {
    name: '세탁소',
    paper: '세탁물 인수증',
    item: '코트',
    work: '드라이',
    works: ['드라이', '물세탁', '다림질', '얼룩 빼기', '기장 줄임'],
    flaw: '예: 오른쪽 소매에 얼룩, 단추 하나 없음',
    worth: true,
    rules: '세탁업 표준약관에 따릅니다. 옷이 상하거나 없어지면 그 약관의 기준대로 물어 드립니다. 다 됐다고 알려 드린 날부터 30일이 지나도록 찾아가지 않으시면 흠이나 늦어진 것을 책임지지 않습니다.',
  },
  mend: {
    name: '수선집',
    paper: '수선 접수증',
    item: '청바지',
    work: '기장 줄임',
    works: ['기장 줄임', '허리 줄임', '지퍼 교체', '굽 갈이', '밑창 갈이'],
    flaw: '예: 왼쪽 무릎이 해짐',
    worth: false,
    rules: '다 됐다고 알려 드리면 한 달 안에 찾아가 주세요.',
  },
  fix: {
    name: '수리점',
    paper: '수리 접수증',
    item: '노트북',
    work: '화면 교체',
    works: ['점검', '부품 교체', '배터리 교체', '화면 교체', '청소'],
    flaw: '예: 모서리 찍힘, 전원은 켜짐, 충전기도 함께',
    worth: false,
    rules: '안에 든 사진과 연락처는 맡기시기 전에 옮겨 두세요. 다 됐다고 알려 드리면 한 달 안에 찾아가 주세요.',
  },
  other: {
    name: '그 밖',
    paper: '물건 접수증',
    item: '반지',
    work: '크기 줄임',
    works: [],
    flaw: '예: 옆면에 긁힌 자국',
    worth: false,
    rules: '다 됐다고 알려 드리면 한 달 안에 찾아가 주세요.',
  },
};
const isTrade = key => Object.keys(TRADES).includes(key);
export const tradeOf = ({ trade }) => TRADES[trade || 'other'];
export const slipName = shop => tradeOf(shop).paper.split(' ')[1]; // '인수증' 이나 '접수증'
export const rulesOf = shop => shop.rules ?? tradeOf(shop).rules; // 고치지 않았으면(null) 가게에 맞는 말이 나온다

// shop: 가게 이름, 전화, 주소, 여는 시간, 무슨 가게인지('' 이면 아직 고르지 않았다), 맨 아래에 넣을 말, 작은 글씨
// tickets: { id, no 접수 번호, day 맡은 날, due 찾는 날('' 이면 정하지 않았다), name, phone,
//            items: [{ name, work 할 일, qty, price(null 이면 아직 모른다) }], got 미리 받은 돈,
//            clear 살펴보니 흠이 없었다, flaw 흠, photos 사진의 번호들, worth 산 값과 산 때, memo 부탁한 말, spot 둔 자리,
//            sent 접수증을 보낸 날, ready 다 된 날, told 다 됐다고 알린 날, warned 마지막으로 알린 날, out 찾아간 날, wrote 적은 날 }
export function empty() {
  return { shop: { name: '', phone: '', place: '', hours: '', trade: '', rules: null, foot: true }, tickets: [] };
}
export const newTicket = () => ({ id: newId(), no: '', day: '', due: '', name: '', phone: '', items: [], got: 0, clear: false, flaw: '', photos: [], worth: '', memo: '', spot: '', sent: '', ready: '', told: '', warned: '', out: '', wrote: '' });

// ---- 접수 번호. 마지막 것보다 하나 큰 수를 준다. 'A-009' 다음은 'A-010' 이다
export function nextNo({ tickets }) {
  const last = tickets.map(({ no }) => no.match(/^(.*?)(\d+)$/)).filter(Boolean).pop();
  return last ? `${last[1]}${String(Number(last[2]) + 1).padStart(last[2].length, '0')}`.slice(-MAX.no) : '1';
}
// 아직 맡고 있는 것 가운데 번호가 같은 것
export const sameNo = ({ tickets }, no, id) => tickets.find(ticket => ticket.no === no && !ticket.out && ticket.id !== id);

// ---- 어디까지 왔는지
export const RESPITE = 30; // 다 됐다고 알린 날부터 이만큼 지나도록 찾아가지 않으면 세탁소는 흠과 지체의 책임을 지지 않는다(세탁업 표준약관 제10조)
export const GRACE = 14; // 마지막으로 알릴 때 더 드리는 날. 2주일 이상이어야 한다(제11조)
const DEAR = 200000; // 이만큼 주고 산 것은 2주 안내만으로 처분할 수 없다(제11조)

// 'out' 찾아감, 'told' 알렸음, 'ready' 다 됐는데 알리지 않음, 'doing' 하는 중
export const stateOf = ({ out, told, ready }) => (out ? 'out' : told ? 'told' : ready ? 'ready' : 'doing');
export const daysFrom = (day, today) => Math.round((Date.parse(today) - Date.parse(day)) / 864e5);
export const isLong = ({ told, out }, today) => Boolean(told) && !out && daysFrom(told, today) > RESPITE;
export const graceEnd = ({ warned }) => moveDay(warned, GRACE);

// 산 값으로 적은 글에서 가장 큰 금액. '코트 35만원, 2025년 11월' → 350000. 금액이 없으면 0
export function worthOf(text) {
  const sums = (text.match(/\d[\d,.]*\s*(?:[만천백]\s*(?:\d[\d,.]*\s*)?)*원?/g) ?? []).filter(part => /[만천백원,]/.test(part)).map(read); // 산 해와 달은 금액이 아니다
  return Math.max(0, ...sums.filter(n => n > 0));
}
// 세탁소가 2주 안내를 할 수 있는 것인지. 접수증에 표준약관을 따른다고 적어 두었고, 산 값이 비싸지 않아야 한다
export function canWarn({ worth }, shop) {
  const cheap = !worth || (worthOf(worth) > 0 && worthOf(worth) < DEAR); // 산 값을 적었는데 얼마인지 읽지 못하면 비싼 것으로 본다
  return shop.trade === 'wash' && rulesOf(shop).includes('표준약관') && cheap;
}

// ---- 글
export const itemText = ({ name, qty }) => (qty === 1 ? name : `${name}\u00A0${comma(qty)}개`);
export const itemsText = items => items.map(itemText).join(', ');
export const nameOf = ({ name, phone }) => name || phone || '이름 없음';
export const dayText = day => `${korean(day)} ${weekday(day)}요일`;
export const dueText = ({ due }) => (due ? dayText(due) : '다 되면 연락드리겠습니다');
export const flawText = ({ flaw, clear }) => flaw || (clear ? '흠이 없는 것을 확인했습니다' : '');
// 값에 대해 할 말. 값을 하나라도 적지 않았으면 합계를 말하지 않는다
export function sumsOf(ticket) {
  const { total, left, priced, missing } = bill(ticket);
  return priced && !missing
    ? [['합계', total], ...ticket.got > 0 ? [['내신 돈', ticket.got], left > 0 ? ['찾으실 때 내실 돈', left] : ['모두 내셨습니다']] : []]
    : [...ticket.got > 0 ? [['내신 돈', ticket.got]] : [], ['값은 살펴보고 알려 드리겠습니다']];
}

const head = (shop, what) => `${shop.name && `[${shop.name}] `}${what}`;
const tail = shop => [shop.hours, shop.phone && `문의 ${shop.phone}`];
const join = lines => lines.flat().filter(Boolean).join('\n').replace(/\u00A0/g, ' ');

// 맡았다는 글. 그림을 못 받는 분에게 문자로 보낸다
export function receiptText(ticket, shop) {
  const { no, name, day, items, worth, memo } = ticket;
  return join([
    head(shop, `${tradeOf(shop).paper} ${no}번`),
    name && `${name} 님`,
    `맡은 날: ${dayText(day)}`,
    `찾으실 날: ${dueText(ticket)}`,
    items.map(item => [itemText(item), item.work && `(${item.work})`, item.price !== null && `${comma(amount(item))}원`].filter(Boolean).join(' ')),
    sumsOf(ticket).map(([label, money]) => (money === undefined ? label : `${label} ${comma(money)}원`)),
    flawText(ticket) && `맡기실 때 살펴본 것: ${flawText(ticket)}`,
    worth && `산 값과 산 때: ${worth}`,
    memo && `부탁하신 말: ${memo}`,
    rulesOf(shop),
    shop.place,
    tail(shop),
  ]);
}

// 다 됐다는 글
export function readyText(ticket, shop) {
  const { left, priced, missing } = bill(ticket);
  return join([
    head(shop, `맡기신 ${itemsText(ticket.items)}, 다 됐습니다. 찾으러 오세요.`),
    `접수 번호 ${ticket.no}`,
    priced && !missing && left > 0 && `내실 돈 ${comma(left)}원`,
    tail(shop),
  ]);
}

// 세탁소가 마지막으로 알리는 글. 2주일 이상의 날을 정하고, 그 안에 찾아가지 않으면 돌려 드릴 책임을 지지 않는다고 적어야 한다
export function lastText(ticket, shop, today) {
  return join([
    head(shop, `${korean(ticket.told)}에 다 됐다고 알려 드린 ${itemsText(ticket.items)}, 아직 맡고 있습니다.`),
    `${dayText(moveDay(today, GRACE))}까지 찾아가지 않으시면 돌려 드릴 책임을 지지 않으며, 처분할 수 있습니다(세탁업 표준약관 제11조).`,
    `접수 번호 ${ticket.no}`,
    tail(shop),
  ]);
}

// ---- 목록
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const by = key => (a, b) => compare(a[key] || '9', b[key] || '9') || compare(a.day, b.day); // 정하지 않은 것은 맨 뒤에 둔다
// now 오늘까지 할 것(지난 것도), tell 알릴 것, wait 찾으러 오실 분, later 앞으로 할 것
export function groups({ tickets }, today) {
  const at = state => tickets.filter(ticket => stateOf(ticket) === state);
  const soon = ({ due }) => due && due <= today;
  return {
    now: at('doing').filter(soon).sort(by('due')),
    tell: at('ready').sort(by('ready')),
    wait: at('told').sort(by('told')),
    later: at('doing').filter(ticket => !soon(ticket)).sort(by('due')),
  };
}

// 번호, 이름, 전화번호 숫자, 둔 자리, 맡은 것에서 찾는다. 아직 맡고 있는 것이 먼저이고, 그 가운데 번호가 똑같은 것이 맨 앞이다
// 번호가 'A-07' 이면 7 만 적어도 찾는다
export function search({ tickets }, words) {
  const word = words.trim().toLowerCase();
  const number = /^[\d\s-]+$/.test(word) ? digits(word) : '';
  const exact = ({ no }) => no.toLowerCase() === word || (number && Number(no.match(/\d+$/)?.[0]) === Number(number));
  const rank = ticket => Number(Boolean(ticket.out)) * 2 + Number(!exact(ticket));
  return !word
    ? []
    : tickets.filter(ticket => exact(ticket) || (number.length > 2 && digits(ticket.phone).includes(number))
      || (!number && [ticket.name, ticket.no, ticket.spot, ...ticket.items.map(({ name }) => name)].some(text => text.toLowerCase().includes(word))))
      .sort((a, b) => rank(a) - rank(b) || compare(b.day, a.day));
}

// ---- 전에 적은 것 다시 쓰기
const RECENT = 300;
const newest = ({ tickets }) => tickets.slice(-RECENT).reverse(); // 나중에 적은 것이 뒤에 있다

// 전에 맡은 것과 할 일. 자주 나온 것부터이고, 값은 마지막에 적은 것이다
export function knownItems(data) {
  const seen = new Map();
  for (const { name, work, price } of newest(data).flatMap(({ items }) => items)) {
    const key = `${name}\n${work}`;
    const old = seen.get(key);
    seen.set(key, { name, work, price: old?.price ?? price, count: (old?.count ?? 0) + 1 });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count);
}

// 전에 온 손님 가운데 적고 있는 이름이나 번호가 맞는 사람의 마지막 접수증
export function knownPeople(data, name, phone) {
  const [word, number] = [name.trim(), digits(phone)];
  const seen = new Map();
  for (const ticket of newest(data)) {
    const key = digits(ticket.phone) || ticket.name;
    if (key && !seen.has(key)) {
      seen.set(key, ticket);
    }
  }
  return [...seen.values()].filter(last => (word && last.name.includes(word)) || (number.length > 2 && digits(last.phone).includes(number)));
}

// 맡은 날부터 며칠 뒤로 잡는지. 자주 잡은 것부터 넷
export function usualGaps(data) {
  const seen = new Map([1, 2, 3, 7].map((n, i) => [n, -i / 10]));
  for (const { day, due } of newest(data).slice(0, 50)) {
    const n = due && daysFrom(day, due);
    n > 0 && seen.set(n, (seen.get(n) ?? 0) + 1);
  }
  return [...seen].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n).sort((a, b) => a - b);
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 맡은 날을 못 읽는 것은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const won = x => (Number.isFinite(x) && x >= 0 && x < BIG ? x : 0);
  const day = x => (isDay(x) ? x : '');
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const shop = Object(raw.shop);
  return {
    shop: {
      name: text(shop.name, MAX.name),
      phone: text(shop.phone, MAX.phone),
      place: text(shop.place, MAX.place),
      hours: text(shop.hours, MAX.hours),
      trade: isTrade(shop.trade) ? shop.trade : '',
      rules: typeof shop.rules === 'string' ? text(shop.rules, MAX.rules) : null,
      foot: shop.foot !== false,
    },
    tickets: list(raw.tickets).filter(ticket => isDay(ticket.day)).map(ticket => ({
      id: typeof ticket.id === 'string' ? ticket.id : newId(),
      no: text(ticket.no, MAX.no),
      day: ticket.day,
      due: day(ticket.due),
      name: text(ticket.name, MAX.name),
      phone: text(ticket.phone, MAX.phone),
      items: list(ticket.items).filter(({ name, qty }) => text(name, MAX.item).trim() && won(qty)).slice(0, MANY.items).map(({ name, work, qty, price }) => ({
        name: text(name, MAX.item).trim(),
        work: text(work, MAX.work).trim(),
        qty,
        price: price === null || price === undefined ? null : won(price),
      })),
      got: won(ticket.got),
      clear: ticket.clear === true,
      flaw: text(ticket.flaw, MAX.flaw),
      photos: (Array.isArray(ticket.photos) ? ticket.photos : []).filter(id => typeof id === 'string').slice(0, MANY.photos),
      worth: text(ticket.worth, MAX.worth),
      memo: text(ticket.memo, MAX.memo),
      spot: text(ticket.spot, MAX.spot),
      sent: day(ticket.sent),
      ready: day(ticket.ready),
      told: day(ticket.told),
      warned: day(ticket.warned),
      out: day(ticket.out),
      wrote: day(ticket.wrote),
    })),
  };
}
