// 한 분이 나중에 고쳐 보낸 것을 앞에 적은 자리에 넣는다: '주소 잘못 보냈어요 세종 …', '번호 바뀌었어요 010-…', '3박스로 바꿔 주세요', '101동 1203호요'
// 앞에 적었던 것은 was 에 남긴다. 받는 분이 여럿이면 누구의 것인지 알 수 없어서 건드리지 않는다
import { addressKey, splitAddress } from '../../ship/people.js';
import { productOf } from './items.js';
import { moreAddress } from './pieces.js';
import { FIX, MORE, SORRY } from './words.js';

const PLACED = ['name', 'phone', 'addr', 'item'];
const OLD = /(?:예전|옛|기존|이전|원래|지난|(?:^|\s)전)\s?(?:에\s?)?(?:주소|집|번호)|마시고|마세요|지\s?말/; // 뒤에 적은 것이 옛것일 때 쓰는 말
const INSTEAD = /말고|아니라|아니고|아니구/;
const TO = /(?:으로|로)\s?(?:바꿔|바꿀|바꾸|변경|수정|할게|할께|하겠|해\s?주|해\s?줘|부탁|요(?=[\s.!~]|$))/; // '3박스로 바꿔 주세요', '3박스로요'
const NO = /(?:^|\s)(?:아니다|아니요|아니|아\s?참)[\s,.!~]/; // '아니다 3박스요'
const PLUS = /추가|더/;
const CANCEL = /취소|빼\s?(?:주|줘|고\s?(?:보내|부탁))/;
const isNew = (x, i, list) => list.findIndex(y => y.text === x.text) === i;

// 조각 하나를 빼고, 그 앞의 사이를 같은 줄의 다음 조각에 넘긴다
function without(list, x) {
  const at = list.indexOf(x);
  return list.filter(y => y !== x).map((y, i) => i === at && y.gap === 'same' ? { ...y, gap: x.gap } : y);
}

// '한 박스 취소해 주세요', '한라봉은 빼 주세요': 빼 달라는 것을 더 시킨 것으로 세지 않고, 적힌 그대로 보인다
function cancelled(list, lines) {
  const isOff = at => CANCEL.test(lines[at].whole) && !list.some(x => x.lines[0] === at && (x.gone || ['phone', 'addr'].includes(x.what)));
  const off = new Set(list.filter(x => x.what === 'item' && isOff(x.lines[0])).map(x => x.lines[0]));
  if (!off.size || !list.some(x => x.what === 'item' && x.items.length && !off.has(x.lines[0]))) {
    return list;
  }
  const said = new Set();
  return list.flatMap((x) => {
    const [at] = x.lines;
    if (!off.has(at) || !['item', 'words'].includes(x.what)) {
      return [x];
    }
    const first = !said.has(at);
    said.add(at);
    return first ? [{ what: 'words', text: lines[at].whole, lines: x.lines, gap: x.gap, numbered: x.numbered }] : [];
  });
}

// list: settle 이 준 조각들, lines: 글의 줄들 → { list, told: 고친다는 말이 적힌 줄의 번호들 }
export function mend(given, lines) {
  let list = cancelled(given, lines);
  const told = new Set(given.filter(x => x.was).flatMap(x => x.lines));
  const all = what => list.filter(x => x.what === what && !['from', 'payer'].includes(x.who) && !x.intro);
  const said = x => x.lines.map(at => lines[at].whole).join(' ');
  const isAfter = (x, y) => Math.min(...x.lines) > Math.max(...y.lines);
  // 그 조각의 줄과, 다른 것이 적히지 않은 바로 앞뒤 줄 가운데 고친다는 말이 있는 줄들
  const fixedBy = x => [Math.min(...x.lines) - 1, ...x.lines, Math.max(...x.lines) + 1]
    .filter(at => lines[at] && (FIX.test(lines[at].whole) || SORRY.test(lines[at].whole)) && (x.lines.includes(at) || !list.some(y => PLACED.includes(y.what) && y.lines.includes(at))));
  // now 를 old 의 자리에 넣는다
  const replace = (old, now, was, by) => {
    by.forEach(at => told.add(at));
    list = without(list, now).map(x => x === old ? { ...old, ...now, who: old.who, sure: old.sure, gap: old.gap, numbered: old.numbered, lines: [...old.lines, ...now.lines, ...by.filter(at => !now.lines.includes(at))], was } : x);
  };
  if (all('name').filter(isNew).length > 1) {
    return { list, told };
  }

  // 주소: 뒤에 적은 것이 모두 앞의 것을 고친 것일 때만
  const isSplit = x => list.some(y => y.what === 'item' && y.lines.some(at => x.lines.includes(at))); // '한 박스는 세종 …으로'는 고친 것이 아니라 나누어 보내는 것이다
  const fixes = all('addr').slice(1).map((x, i) => [x, isAfter(x, all('addr')[i]) ? fixedBy(x) : INSTEAD.test(said(x)) ? x.lines : []]); // '서울 … 말고 세종 …으로'
  if (all('phone').filter(isNew).length < 3 && fixes.every(([x, by]) => by.length && !OLD.test(said(x)) && (!isSplit(x) || INSTEAD.test(said(x))))) {
    fixes.forEach(([x, by]) => {
      const [place] = all('addr');
      addressKey(place.text) !== addressKey(x.text) && replace(place, x, { address: place.text, zip: place.zip ?? '' }, by);
    });
  }

  const [phone, other, third] = all('phone').filter(isNew);
  if (other && !third && all('addr').length < 2 && isAfter(other, phone) && !OLD.test(said(other))) {
    const by = fixedBy(other);
    if (by.length) {
      list = list.filter(x => x === phone || x === other || x.what !== 'phone' || x.who || ![phone.text, other.text].includes(x.text)); // '010-…1 말고 010-…9로'처럼 앞의 번호를 또 적은 것
      replace(phone, other, { phone: phone.text }, by);
    }
  }

  // 상품: '3박스로 바꿔 주세요', '한라봉 3kg 1박스로 바꿔 주세요', '한 박스 더 추가요'
  const lots = all('item').filter(x => x.items.length);
  const last = lots[lots.length - 1];
  const item = last?.items[last.items.length - 1];
  const before = lots.flatMap(x => x.items).filter(x => x !== item);
  if (item && before.length && all('addr').length < 2) {
    const text = said(last);
    const names = before.map(({ name }) => ({ name }));
    const same = !item.name ? (before.length === 1 ? before[0] : undefined) : before.find(x => x.name === productOf(last.gone?.[0] ?? item.name, names)?.name);
    const old = same ?? (before.length === 1 && FIX.test(text) ? before[0] : undefined);
    const isSame = same && !last.gone;
    if (old && (last.gone || ((TO.test(text) || NO.test(text)) && (lots.length > 1 || NO.test(text) || INSTEAD.test(text) || FIX.test(text))))) {
      last.lines.forEach(at => told.add(at));
      const now = isSame ? { ...old, qty: item.qty, doubt: old.doubt === 'qty' ? '' : old.doubt } : item.doubt === 'qty' ? { ...item, qty: old.qty, doubt: '' } : item;
      const first = lots.find(x => x.items.includes(old));
      const was = { items: `${old.name} ${old.qty}개` };
      list = list.map(x => x.what === 'item' ? { ...x, items: x.items.filter(y => y !== item).map(y => y === old ? now : y), ...x === first ? { was, lines: [...new Set([...x.lines, ...last.lines])] } : {} } : x)
        .filter(x => x.what !== 'item' || x.items.length || x.total);
    }
    else if (same && !item.name && PLUS.test(text)) {
      list = list.map(x => x === last ? { ...x, items: x.items.map(y => y === item ? { ...same, qty: item.qty, doubt: same.doubt === 'qty' ? '' : same.doubt } : y) } : x);
    }
  }

  // 따로 적은 동호수
  const [home, second] = all('addr');
  const rooms = home && !second ? list.filter(x => x.what === 'words' && !x.who && isAfter(x, home) && moreAddress(x.text, true)) : [];
  if (rooms.length === 1 && !/\d\s?(?:호|층)/.test(splitAddress(home.text)[1])) {
    const [room] = rooms;
    list = without(list, room).map(x => x === home ? { ...home, text: `${home.text} ${moreAddress(room.text, true)}`, lines: [...home.lines, ...room.lines] } : x);
  }
  // 고친다는 말뿐인 글은 옮기지 않은 글로 보이지 않는다
  return { list: list.filter(x => x.what !== 'words' || !x.lines.every(at => told.has(at)) || /\d/.test(x.text) || MORE.test(x.text.replace(/말고|아니라/g, ' '))), told };
}
