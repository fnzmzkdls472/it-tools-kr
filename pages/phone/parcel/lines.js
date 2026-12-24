// 붙여 넣은 글을 줄로, 줄을 조각으로 나누고, 조각마다 무엇인지 둘레를 보고 정한다
import { hasNumber, tidy, toDoor } from '../../ship/people.js';
import { itemsIn, polite, productOf, shape, swapped } from './items.js';
import { WHOLE, free, isPlace, kindOf, labelled, moreAddress, nameIn, under } from './pieces.js';
import { ASK, EACH, NOTE, isName, isWord } from './words.js';

const NUMBERED = /^\s*(?:\(?\d{1,2}\s?[).](?!\d)(?=\s*\D)|[①-⑳]|(?:\d{1,2}|첫|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s?번째[\s.:)]|(?:첫|둘|셋|넷)째[\s.:)]|\d{1,2}번\s?[:.)]|\d{1,2}번(?=\s))\s*/u;
const DOT = /^\s*[-–•·*■●○◆◇◎□▷►※☞]+\s*/u;
const RULE = /^\s*[-=_*~─━]{3,}\s*$/;
export const SPEAKS = /(?:요|다|까|죠|네|세요|니다|는데|지만|해서|인데)[\s.!?~^ㅎㅋ]*$/;
const NOISE = /^(?:답글\s?쓰기|답글|좋아요|표정\s?짓기|댓글|신고|\d+\s?(?:초|분|시간|일)\s?전|방금(?:\s?전)?)$/; // 밴드 같은 곳의 댓글을 함께 복사했을 때 딸려 오는 줄
const WHEN = /^(?:오늘|내일|모레|어제|지금|나중에?|다음에?|이번에?|저번에?|덤|덤으로|서비스로?|따로|여기|거기|제가?|집에|회사에)$/; // 상품의 이름이 될 수 없는 말
const BANK = /(?:은행|뱅크|금고|예금주|계좌)|(?:농협|신협|수협|국민|신한|우리|기업|하나|토스)\s?\d/;

// 온각 글자와 그림 글자를 걷어낸다. '1️⃣'은 번호다
function plain(text) {
  return text.normalize('NFC').replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/(\d)\uFE0F?\u20E3/g, '$1. ').replace(/[\u00A0\u3000]/g, ' ').replace(/\u200B|\u200C|\u200D|\u2060|\uFEFF|\uFE0F/g, '')
    .replace(/https?:\/\/\S+/g, ' ').replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}/gu, ' ');
}

// ---- 줄마다 앞줄과의 사이(gap)를 적어 둔다: first next blank rule bubble
export function linesOf(texts) {
  const lines = [];
  texts.forEach((text, k) => {
    let gap = k ? 'bubble' : 'first';
    text.split('\n').forEach((whole) => {
      const line = plain(whole);
      if (!whole.trim()) {
        gap = gap === 'next' ? 'blank' : gap;
      }
      else if (RULE.test(line)) {
        gap = 'rule';
      }
      else if (line.trim() && !NOISE.test(line.trim())) {
        lines.push({ text: line.replace(NUMBERED, '').replace(DOT, ''), whole: tidy(whole), gap, numbered: NUMBERED.test(line) });
        gap = 'next';
      }
    });
  });
  return lines;
}

// 이름표만 적힌 제목 줄: '성함 / 연락처 / 주소'
const isTitle = parts => parts.length > 1 && parts.every(x => x.label && !x.text);

// ---- 줄을 조각으로. 이름표만 있는 줄의 다음 줄, 주소의 다음 줄, '보내는 분' 아래에 적은 이름과 전화를 이어 읽는다
export function read(lines) {
  const list = [];
  let [waits, owner, given] = [undefined, undefined, new Set()]; // owner: 마지막으로 적힌 '보내는 분'·'받는 분'과 그 줄
  const isTo = x => x.what === 'addr' || (x.what === 'name' && x.who !== 'from');
  // '보내는 분' 바로 아래에 이어 적은 이름과 전화는 보내는 분의 것이다. 받는 분의 이름이나 주소와 한 줄에 있으면 아니다
  const own = (piece, at, rest) => {
    if (piece.who || owner?.who !== 'from') {
      return piece;
    }
    if (!['name', 'phone'].includes(piece.what) || given.has(piece.what) || (owner.at !== at && rest.some(isTo))) {
      owner = undefined;
      return piece;
    }
    return { ...piece, who: 'from', lent: true };
  };
  const piecesOf = (part, i, at) => {
    if (part.label) {
      if (part.who) {
        [owner, given] = [{ who: part.who, at }, new Set()];
      }
      waits = part.text ? undefined : part;
      const pieces = under(part, part.text);
      return part.what === 'when' ? pieces.map(x => ({ ...x, what: 'note', text: `${part.word} ${x.text}` })) : /주문|구매|구입|신청/.test(part.word) ? pieces.map(x => ({ ...x, orderer: x.who === 'from' })) : pieces;
    }
    const before = i === 0 ? waits : undefined;
    waits = undefined;
    return before ? under(before, part.text) : free(part.text);
  };
  lines.forEach((line, at) => {
    if (line.gap !== 'next' || line.numbered) {
      [waits, owner] = [undefined, undefined];
    }
    const parts = labelled(line.text);
    if (isTitle(parts)) {
      return;
    }
    if (BANK.test(line.text) && /\d[\d-]{8,}\d/.test(line.text) && !isPlace(line.text)) { // 계좌를 적은 줄
      list.push({ what: 'money', text: line.whole, lines: [at], gap: line.gap, numbered: false });
      return;
    }
    let first = true;
    parts.forEach((part, i) => {
      const last = list[list.length - 1];
      const more = !part.label && !waits && last?.what === 'addr' && line.gap === 'next' && !line.numbered && i === 0 && moreAddress(part.text); // 앞줄의 주소에 이어지는 동호수
      if (more && !nameIn(part.text) && !(toDoor(last.text) && WHOLE.test(part.text))) {
        last.text += ` ${more}`;
        last.lines.push(at);
        return;
      }
      piecesOf(part, i, at).forEach((found, k, all) => {
        const piece = own(found, at, [...all.slice(k + 1), ...parts.slice(i + 1).filter(x => x.label)]);
        const before = list[list.length - 1];
        const place = piece.what === 'more' && [...list].reverse().find(x => x.what === 'addr'); // '상세주소: 3층'
        if (piece.what === 'more') {
          place ? (place.text += ` ${moreAddress(piece.text) || piece.text}`) && place.lines.push(at) : list.push({ ...piece, what: 'words', lines: [at], gap: line.gap, numbered: false });
          return;
        }
        if (piece.what === 'addr' && before?.what === 'addr' && before.who === piece.who && !piece.sure && line.gap === 'next' && !toDoor(before.text) && !WHOLE.test(piece.text)) { // 두 줄에 나누어 적은 주소
          Object.assign(before, { text: `${before.text} ${piece.text}`, zip: before.zip || piece.zip });
          before.lines.push(at);
          return;
        }
        piece.who === 'from' && given.add(piece.what);
        list.push({ ...piece, lines: [at], gap: first ? line.gap : 'same', numbered: first && line.numbered });
        first = false;
      });
      owner = part.who === 'payer' ? undefined : owner;
    });
  });
  return numbers(list);
}

// 줄 앞의 번호는 번호마다 사람이 적혀 있을 때만 주문을 나눈다. '1. 감귤 2박스 / 2. 한라봉 1박스'는 상품의 번호다
function numbers(list) {
  const starts = list.flatMap((x, k) => x.numbered ? [k] : []);
  const person = x => x.what === 'addr' || (['name', 'phone'].includes(x.what) && !x.who) || Boolean(x.head) || x.who === 'to';
  const good = starts.every((from, k) => list.slice(from, starts[k + 1] ?? list.length).some(person));
  return good ? list : list.map(x => ({ ...x, numbered: false }));
}

const quiet = text => text.replace(/[\s~^ㅎㅋㅠㅜ!.]+$/, '');

// ---- 상품, 부탁, 이름일지도 모르는 말을 둘레를 보고 정한다
export function settle(list, lines, products) {
  const spots = new Set(list.filter(x => ['phone', 'addr'].includes(x.what) && !x.who).map(x => x.lines[0]));
  const beside = at => [at - 1, at, at + 1].some(x => spots.has(x)); // 전화나 주소 곁의 줄
  const names = list.filter(x => x.what === 'name' && !x.who);
  const named = (at, self, far = 1) => names.some(x => x !== self && Math.abs(x.lines[0] - at) <= far);
  const isProduct = text => products.length > 0 && Boolean(productOf(text, products));
  const out = [];
  const push = (piece, more) => {
    const chained = out[out.length - 1]?.lines[0] === piece.lines[0];
    out.push({ ...piece, ...more, gap: chained ? 'same' : piece.gap });
  };
  // 상품일 수 있는 글 한 토막
  const goods = (piece, text) => {
    const [at] = piece.lines;
    const [gone, instead] = swapped(text, products);
    if (gone) {
      goods({ ...piece, gone: itemsIn(gone, { products }).items.map(x => x.name) }, instead);
      return;
    }
    const [, front, back] = !piece.sure && !named(at, piece, 0) ? /^(.*\S)\s+(\S+)$/.exec(text) ?? [] : [];
    const tail = back && nameIn(back);
    if (tail && (isName(tail) !== 'maybe' || beside(at)) && !isProduct(back) && itemsIn(front, { products }).items.length) { // '감귤 5kg 홍길동 010-…'
      goods(piece, front);
      push(piece, { what: 'name', text: tail, numbered: false });
      return;
    }
    const found = itemsIn(text, { products, sure: Boolean(piece.sure) });
    const line = lines[at].whole;
    found.items = found.items.filter(x => piece.sure || x.known || !WHEN.test(x.name)); // '오늘 하나 내일 하나 보내 주세요'
    const talk = !piece.sure && ASK.test(line) && found.items.every(x => x.doubt === 'qty' || !x.name); // '감귤 5kg 얼마예요?'
    if ((found.items.length && !talk) || found.total) {
      push(piece, { what: 'item', text, items: talk ? [] : found.items, each: EACH.test(line), places: found.places, total: found.total });
      found.rest.forEach((x) => { // '감귤 5kg 두 박스 홍길동 010-…'
        const name = !NOTE.test(x) && !piece.sure && nameIn(x);
        push(piece, name && (isName(name) !== 'maybe' || beside(at)) ? { what: 'name', text: name } : kindOf(x)[0]);
      });
      return;
    }
    const short = text.length > 1 && text.length < 13 && !hasNumber(text) && !text.split(/\s/).some(x => SPEAKS.test(x)) && !ASK.test(text) && !isWord(text) && polite(text) === text;
    push(piece, short && beside(at) && !named(at, piece) ? { what: 'name', text, maybe: true } : { text }); // 전화나 주소 곁의 짧은 말은 가게 이름이나 외국 이름일 수 있다
  };
  // '수량: 2', '옵션: 5kg', 표의 '2' 한 칸. 바로 앞의 상품에 붙인다
  const amount = (piece) => {
    const before = [...out].reverse().find(x => x.what === 'item');
    const one = before?.items[before.items.length - 1];
    const n = Number(/\d+/.exec(piece.text)?.[0]);
    if (piece.what === 'qty' && !piece.sure && one?.doubt !== 'qty') {
      goods(piece, piece.text);
      return;
    }
    if (one && piece.what === 'qty' && n && (one.doubt === 'qty' || one.qty === 1)) {
      Object.assign(one, { qty: n, doubt: one.doubt === 'qty' ? '' : one.doubt });
    }
    else if (one && piece.what === 'size') {
      before.items.pop();
      before.items.push(...itemsIn(`${one.said} ${piece.text} ${one.qty}개`, { products, sure: true }).items.map(x => ({ ...x, doubt: x.doubt || (one.doubt === 'qty' ? 'qty' : '') })));
    }
    else {
      push(piece, { what: 'words' });
    }
    before?.lines.push(piece.lines[0]);
  };
  // '안녕하세요 감귤 주문하려고요 홍길동 010-…'처럼 한 줄에 이어 쓴 글은 전화나 주소의 바로 앞말이 이름이다
  const ahead = (piece, next) => {
    const near = next?.gap === 'same' && ['phone', 'addr'].includes(next.what) && !next.who;
    const [, front, back] = near && !piece.sure && ['words', 'hello', 'note', 'money'].includes(piece.what) ? /^(.*\S)[\s,]+(\S+)$/.exec(piece.text) ?? [] : [];
    const name = back && nameIn(back);
    return name && isName(name) === 'yes' && !isProduct(back) && !named(piece.lines[0], piece, 0) ? [{ ...kindOf(front.replace(/,$/, ''))[0], lines: piece.lines, gap: piece.gap, numbered: piece.numbered }, { what: 'name', text: name, lines: piece.lines, gap: 'same', numbered: false }] : [piece];
  };
  list.flatMap((x, i) => ahead(x, list[i + 1])).forEach((piece) => {
    const [at] = piece.lines;
    if (piece.what === 'qty' || piece.what === 'size') {
      amount(piece);
    }
    else if (piece.what === 'words' && piece.head) { // '홍길동 감귤 5kg 2박스'의 첫 낱말
      const sure = isName(piece.head) === 'yes' || /^\S+님/.test(piece.text);
      const { words } = shape(piece.tail);
      if (!isProduct(piece.head) && !named(at, piece, sure ? 0 : 1) && ((beside(at) && (sure || itemsIn(piece.tail, { products }).items.length)) || (sure && words.length))) {
        push(piece, { what: 'name', text: piece.head, maybe: !words.length || !sure });
        goods({ ...piece, gap: 'same', numbered: false }, piece.tail);
      }
      else {
        goods(piece, piece.text);
      }
    }
    else if (piece.what === 'words' || piece.what === 'item') {
      goods(piece, piece.text);
    }
    else if (piece.what === 'name' && piece.weak && !beside(at)) {
      push(piece, { what: 'words' });
    }
    else {
      push(piece, piece.what === 'note' ? { text: quiet(piece.text) } : {});
    }
  });
  return out;
}
