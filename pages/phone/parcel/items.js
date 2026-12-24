// 상품과 개수를 읽는다. 가게가 적어 둔 상품(products)이 있으면 그 이름으로 맞춘다
import { tidy } from '../../ship/people.js';
import { AGO, COUNT, KOREAN, PLACES, SIZE } from './words.js';

const NUMBER = Object.keys(KOREAN).sort((a, b) => b.length - a.length).join('|');
// 개수를 적은 자리들. '20개입', '10개들이', '5kg짜리'는 상품 이름의 일부다
const MARKS = [
  new RegExp(`()[xX×*]\\s?(\\d{1,4})(?:\\s?(?:${COUNT}))?(?!\\d|\\s?(?:${SIZE})(?![가-힣]))`, 'g'),
  new RegExp(`(^|[^\\d.,~-])(\\d{1,4})\\s?(?:${COUNT})(?:씩)?(?!\\s?(?:들이|입(?!니|금)|짜리)|[a-zA-Z])`, 'g'),
  new RegExp(`(^|[^가-힣\\d.,~-]|키로|킬로|그램|리터)(${NUMBER})\\s?(?:${COUNT})(?:씩)?(?!\\s?(?:들이|입(?!니|금)|짜리)|[a-zA-Z])`, 'g'),
  /([가-힣])(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s?(?:박스|빡스|상자|세트)(?:씩)?/g, // '감귤한박스'
  /(^|[^가-힣\d.,~-])(하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열)(?:씩)?(?=요|이요|이에요|입니다|만|[\s,./)]|$)/g,
  new RegExp(`(\\d\\s?(?:${SIZE})(?:짜리)?[\\s:=()\\-–]+)(\\d{1,3})(?=씩|\\s*(?:$|[,/)]|\\s[가-힣]))(?:씩)?`, 'g'), // '감귤 5kg 2'
];
const EACH = /(?:각각|각|하나씩|한\s?개씩)\s*$/;
const TOTAL = /(?:총|합계|합쳐서|합해서|다\s?해서|모두\s?합쳐)\s*$/;
const POLITE = /(?:으로|로|를|을|만|도|은|는|이랑|랑|하고|그리고|이요|요)?\s*(?:(?:바꿔|변경해|수정해|변경|수정)\s?(?:주세요|주시면\s?(?:됩니다|돼요)|부탁(?:드려요|드립니다)|할게요|할께요|해요|합니다|이요|요)?|주문(?:이요|요|할게요|할께요|합니다|해요|하려고요?|하고\s?싶어요|부탁드(?:려요|립니다)|드려요|드립니다|드릴게요|신청합니다)?|부탁(?:드려요|드립니다|드릴게요|해요|합니다)|보내\s?(?:주세요|주시면\s?(?:됩니다|돼요|감사하겠습니다)|주십시오)|신청(?:합니다|이요|할게요|해요)|예약(?:합니다|할게요|이요)?|주세요|할게요|할께요|살게요|살께요|이요|입니다|이에요|예요|요)[\s.!~^ㅎㅋ]*$/;
const LEAD = new RegExp(`^(?:앞으로|에게|한테|안녕하세요|안녕하십니까|사장님|저는|저희는|저희|저|그럼|네|넵|예|이번에|그리고|총|모두|합쳐서|합계|주문은|주문|추가로|또|혹시|아니다|아니요|아니|아참|참|앗|아|(?:주문\\s?)?(?:수량|개수|갯수)[은는을를]?|똑같이|동일하게|${AGO})(?:[\\s,.!~]+|$)`);
const AFTER = /^\s*(?:(?:에서|이랑|랑|하고|과|와|및|그리고|씩|요|이요|만|만요)(?=[\s,.~!^]|$)|[,.)/·&+~!^])+\s*/; // 개수 뒤에 붙은 말
const JOIN = /\s*(?:[,/&+·]|\s그리고\s|이랑\s|하고\s)\s*/;

const PRICE = /\d[\d,]*\s?(?:[만천]\s?)*원(?![가-힣])|(^|[^\d])\d{1,3}(?:,\d{3})+(?!\d)/g; // '50,000원'은 개수가 아니다

const numberOf = text => KOREAN[text] ?? Number(text);
// 부탁하는 말을 떼고 남은 상품 이름
export function polite(text) {
  let [now, before] = [tidy(text), ''];
  while (now !== before) {
    before = now;
    now = now.replace(LEAD, '').replace(POLITE, '').replace(/[\s,.!~:=(]+$/, '').replace(/^[\s,.!~:=)\]-]+/, '');
  }
  const inside = /^\(([^()]*)\)$/.exec(now);
  return inside ? inside[1] : now;
}

// ---- 가게가 적어 둔 상품과 견준다
const plain = text => tidy(text).normalize('NFKC').toLowerCase().replace(/킬로그램|키로그램|키로|킬로/g, 'kg').replace(/(\d)\s*k(?![a-z])/g, '$1kg').replace(/그램/g, 'g').replace(/리터/g, 'l').replace(/셋트/g, '세트').replace(/빡스/g, '박스').replace(/짜리/g, ' ');
const SIZES = /\d+(?:\.\d+)?\s*(?:kg|g|l|ml|구|과|호|수|미|인치|cm|근|되|말|p|개입|개|박스)/g;
export function shape(text) {
  const now = plain(text);
  return {
    whole: now.replace(/[^\p{L}\p{N}]/gu, ''),
    sizes: (now.match(SIZES) ?? []).map(x => x.replace(/\s/g, '')),
    words: now.replace(SIZES, ' ').split(/[^\p{L}]+/u).filter(Boolean),
    loose: now.replace(SIZES, ' ').match(/\d+(?:\.\d+)?/g) ?? [], // '감귤5 두 박스'의 5
  };
}
const FILL = '한두세네이그저더또꼭좀잘안못수것거걸건데때분곳집번중후전내제큰새첫몇각총다만도은는을를가로요넘참막딱왜뭐음아예앗헉오와'; // 한 글자로 쓰이지만 상품이 아닌 말. '한 번에'의 '한'은 한라봉이 아니다
const near = (a, b) => a === b || ((a.length > 1 || !FILL.includes(a)) && (a.includes(b) || b.includes(a)));
function score(text, product) {
  if (text.whole === product.whole) {
    return 100;
  }
  if (!text.whole || text.sizes.some(x => !product.sizes.includes(x))) {
    return 0;
  }
  const hit = text.words.filter(x => product.words.some(y => near(x, y)));
  if (text.words.length && !hit.length) {
    return 0;
  }
  const bare = text.loose.filter(x => product.sizes.some(y => Number.parseFloat(y) === Number(x)));
  return 10 + hit.length * 10 + (text.sizes.length + bare.length) * 10 - (text.words.length - hit.length) * 3 - product.words.filter(y => !text.words.some(x => near(x, y))).length - (product.sizes.length - text.sizes.length) * 2;
}

// → { name, many: 헷갈리는 상품들, sized: 크기만 보고 고름 }. 못 찾으면 undefined
export function productOf(text, products = []) {
  const now = shape(text);
  // 다르게 부르는 말에 크기가 없으면 그 상품의 크기를 붙여서 본다: '밀감' → '밀감 5kg'
  const calls = ({ name, also = '' }) => [shape(name), ...also.split(',').filter(x => x.trim()).map(shape).map(x => x.sizes.length ? x : { ...x, sizes: shape(name).sizes })];
  const list = products.map(x => ({ name: x.name, score: Math.max(...calls(x).map(y => score(now, y))) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
  if (!list.length) {
    return undefined;
  }
  const best = list.filter(x => x.score === list[0].score);
  return best.length === 1 ? { name: best[0].name, sized: now.words.length === 0 } : { name: '', many: best.map(x => x.name) };
}

const hasSize = new RegExp(`\\d\\s?(?:${SIZE})(?:짜리)?(?![가-힣a-zA-Z])`);

function marksIn(text) {
  const list = [];
  MARKS.forEach((mark) => {
    for (const found of text.matchAll(mark)) {
      const [start, end] = [found.index + found[1].length, found.index + found[0].length];
      if (!list.some(x => start < x.end && end > x.start)) {
        list.push({ start, end, qty: numberOf(found[2]), each: found[0].endsWith('씩'), unsure: false });
      }
    }
  });
  list.sort((a, b) => a.start - b.start);
  // '배즙 30포 2박스': 붙어 있는 둘 가운데 앞의 것은 상품 이름의 일부다
  return list.filter((x, i) => {
    const next = list[i + 1];
    const inner = next && !x.each && !text.slice(x.end, next.start).trim();
    inner && (next.unsure = true);
    return !inner;
  });
}

// 글 → { items: [{ name, qty, said: 적힌 말, known, doubt, loose: 크기도 개수도 없이 이름만 나온 글 }], rest: 상품이 아닌 글들, places: 받는 곳의 수, total: 모두 합친 개수 }
// sure: 상품 이름표가 붙은 글
// doubt: 'qty' 개수를 못 읽어 1로 적음, 'name' 상품을 모름, 'many' 여러 상품과 비슷함(many), 'new' 적어 둔 상품에 없음, 'size' 크기만 보고 고름
// '감귤 5kg 말고 한라봉 3kg으로' → [감귤 5kg, 한라봉 3kg으로]. 둘 다 상품일 때만
export function swapped(text, products) {
  const [, gone, instead] = /^(.*\S)\s?(?:말고|대신에?|빼고)[\s,]+(.+)$/.exec(text) ?? [];
  return gone && [gone, instead].every(x => itemsIn(x, { products }).items.length) ? [gone, instead] : [];
}

export function itemsIn(whole, { products = [], sure = false } = {}) {
  const spot = PLACES.exec(whole);
  const text = (spot ? `${whole.slice(0, spot.index)} ${whole.slice(spot.index + spot[0].length)}` : whole).replace(PRICE, ' ').replace(/([a-zA-Z\d)]|키로|킬로|박스|세트|개)랑\s/g, '$1, ');
  const [items, rest] = [[], []];
  let total = 0;
  const put = (raw, qty, noQty = false, unsure = false) => {
    let name = polite(raw);
    const now = shape(name);
    const before = items[items.length - 1];
    if (name && !now.words.length && before && shape(before.name).words.length) { // '감귤 5kg 2박스 10kg 1박스': 뒤의 것도 감귤이다
      name = `${before.said.replace(/\s*\d+(?:\.\d+)?\s?(?:키로|킬로|kg|KG|Kg|㎏|k|K|g|그램|구|과|호|수|미)(?:짜리)?/g, '').trim()} ${name}`;
    }
    const found = name ? productOf(name, products) : products.length === 1 ? { name: products[0].name } : undefined;
    const doubt = found?.many ? 'many' : !name && !found ? 'name' : products.length && !found ? 'new' : found?.sized && products.length > 1 ? 'size' : noQty || (unsure && !found) ? 'qty' : '';
    items.push({ name: found?.name || name, said: name, qty, known: Boolean(found?.name), doubt, loose: noQty && !now.sizes.length ? tidy(raw) : '', ...found?.many ? { many: found.many } : {} });
  };
  const looksItem = x => sure || hasSize.test(x) || Boolean(products.length && productOf(polite(x), products));
  const marks = marksIn(text);
  let from = 0;
  marks.forEach(({ start, end, qty, each, unsure }, k) => {
    let raw = text.slice(from, start).replace(AFTER, '');
    from = end;
    if (!(qty > 0)) {
      return;
    }
    const all = TOTAL.test(raw);
    const share = each || EACH.test(raw);
    raw = raw.replace(EACH, '').replace(TOTAL, '').replace(/\s*[xX×*:=(\-–]+\s*$/, '');
    if (all && (marks.length > 1 || !polite(raw))) { // '총 3박스'는 상품이 아니라 합계다
      total = qty;
      raw.split(JOIN).map(tidy).filter(Boolean).forEach(x => looksItem(x) ? put(x, 1, true) : rest.push(x));
      return;
    }
    const names = products.some(x => shape(x.name).whole === shape(polite(raw)).whole) ? [polite(raw)] : raw.split(JOIN).map(tidy).filter(x => polite(x)); // '감귤+한라봉 세트'처럼 이어 적은 상품 이름은 자르지 않는다
    const list = names.filter((x, i) => i === names.length - 1 || looksItem(x));
    rest.push(...names.filter(x => !list.includes(x)));
    if (!list.length) {
      const last = items[items.length - 1];
      const behind = text.slice(end).replace(AFTER, '');
      if (last?.doubt === 'qty') { // '(2박스)'처럼 앞의 상품에 붙는 개수
        Object.assign(last, { qty, doubt: '' });
      }
      else if (k === marks.length - 1 && !items.length && hasSize.test(behind)) { // '2박스 감귤 5kg'
        put(behind, qty);
        from = text.length;
      }
      else {
        put('', qty);
      }
    }
    list.forEach((x, i) => put(x, share || i === list.length - 1 ? qty : 1, !share && i < list.length - 1, unsure));
  });
  text.slice(from).replace(AFTER, '').split(JOIN).map(tidy).filter(Boolean).forEach((some) => {
    const bare = /^(.*\S)[\s:=(\-–]+(\d{1,3})\)?$/.exec(polite(some));
    const last = items[items.length - 1];
    if (bare && looksItem(bare[1])) {
      put(bare[1], Number(bare[2]));
    }
    else if (last && !shape(last.said).sizes.length && hasSize.test(some) && !shape(polite(some)).words.length) { // '감귤 2박스 (5kg)'
      const { qty } = items.pop();
      put(`${last.said} ${polite(some)}`, qty);
    }
    else if (polite(some) && looksItem(some) && /[\p{L}\p{N}]/u.test(some)) {
      put(some, 1, true);
    }
    else {
      rest.push(some);
    }
  });
  return { items, rest: rest.filter(x => polite(x)), places: spot ? numberOf(spot[1]) : 0, total };
}
