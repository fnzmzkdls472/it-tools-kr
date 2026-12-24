// 주문 하나: 읽은 것을 받은 글과 견주어 고치고, 보낸 다음에는 송장번호를 적고 알린다
import { korean } from '../core/day.js';
import { comma } from '../core/money.js';
import { doubt } from '../core/phone.js';
import { back, button, field, go, h, longInput, replace, textInput } from '../core/ui.js';
import { MANY, MAX, earlier, fromText, isBlank, isFar, isUnsure, itemsText, joined, mates, nameOf, others, phoneText, reasons, settled } from './model.js';
import { autoSaved, link, mine, redraw, screen, tell } from './parts.js';
import { dropOrders, edit, joinOrders, orderOf, putShop, store, waiting } from './state.js';
import { byText, copyTold } from './tell.js';
import { long } from './why.js';
import { isFixing, isName } from './words.js';

const FEW = 6; // 고를 상품은 이만큼만 보인다
const keyOf = ({ key, at = '' }) => `${key}${at}`;
const oneLine = text => text.replace(/\s*\n\s*/g, ' ').trim();

// typed: 글 없이 직접 적는 중. 다 적기 전에는 빠진 것을 알리지 않는다
export function order({ id, typed }) {
  const one = orderOf(id);
  if (!one) {
    return screen('지워진 주문입니다', '', h('p.say', '이 주문은 지워졌습니다. 목록에서 다시 골라 주세요.'), button('button.btn', '목록으로', () => back(Number.POSITIVE_INFINITY)));
  }
  const { shop, orders } = store.data;
  const unsure = isUnsure(one);
  const blank = typed || isBlank(one);
  let counted = 0;

  // ---- 적는 대로 저장한다. keys: 고친 칸. 그 칸에 걸린 까닭은 풀린다
  const why = [];
  function save(values, keys = []) {
    const now = orderOf(id);
    if (!now) {
      return;
    }
    edit(id, { ...values, doubts: settled(now.doubts, keys) }, counted ? 0 : 1);
    counted = 1;
    const left = new Set(reasons(orderOf(id)).map(keyOf));
    why.forEach(({ x, li }) => li.classList.toggle('p-solved', !left.has(keyOf(x)))); // 줄을 없애면 적던 칸이 밀려 올라간다
  }
  // change(지금 주문) → 바꿀 칸. 화면을 그린 다음에 고친 것이 있을 수 있어서, 누를 때 다시 읽는다
  const set = (change, keys) => () => {
    const now = orderOf(id);
    now && save(change(now), keys);
    redraw();
  };
  const setItem = (at, values) => set(({ items }) => ({ items: items.map((x, i) => i === at ? { ...x, ...values } : x) }), ['items']);
  const dropItem = at => set(({ items }) => ({ items: items.filter((_, i) => i !== at) }), ['items']);

  // ---- 살펴볼 까닭과, 눌러서 고치는 단추
  const before = earlier(one, orders);
  let offered = false; // 전에 받은 곳은 한 번만 보인다
  function cures({ key, at }) {
    const { from, left, who, payer } = one;
    const item = one.items[at];
    const name = text => button('button', mine(text), set(now => ({ name: text, left: [...now.left.filter(x => x !== text), now.name].filter(Boolean) }), ['name']));
    const product = text => button('button', mine(text), setItem(at, { name: text, doubt: item.doubt === 'qty' ? 'qty' : '', many: [] }));
    const products = () => shop.products.map(x => x.name).filter(x => x !== item.name).slice(0, FEW).map(product);
    if (['noaddress', 'again', 'nophone', 'name'].includes(key)) {
      const list = offered ? [] : before;
      offered = true;
      return list.map(x => button('button.p-wide', [h('b', mine([x.name, x.phone].filter(Boolean).join(' '))), h('small', mine(x.address))], set(now => ({ address: x.address, zip: x.zip, name: now.name || x.name, phone: now.phone || x.phone }), ['address'])));
    }
    return {
      'names': () => [...new Set([...left, who, payer, from.name])].filter(x => x && x !== one.name && isName(x)).slice(0, 4).map(name),
      'lent': () => [button('button', '보내는 분의 번호로 옮기기', set(now => ({ phone: '', from: { ...now.from, phone: now.phone } }), ['phone']))],
      'sender': () => fromText(from)
        ? [button('button', '보내는 분 지우기', set(() => ({ from: { name: '', phone: '' } }), ['from']))]
        : [...new Map(orders.filter(x => x.who === who && x.wrote === one.wrote && fromText(x.from)).map(x => [fromText(x.from), x.from]))].slice(0, 2).map(([text, x]) => button('button', ['보내는 분: ', mine(text)], set(() => ({ from: x }), ['from']))),
      'newaddr': () => [button('button', '앞의 주소로 되돌리기', set(now => ({ address: now.was.address, zip: now.was.zip ?? '' }), ['address']))],
      'newphone': () => [button('button', '앞의 번호로 되돌리기', set(now => ({ phone: now.was.phone }), ['phone']))],
      'item-blank': products,
      'item-size': products,
      'item-many': () => item.many.map(product),
      'item-new': () => [button('button', '상품 목록에 더하기', () => {
        putShop({ products: [...shop.products, { name: item.name, also: '' }].slice(-MANY.products) });
        setItem(at, { doubt: '' })();
      }), ...products()],
      'item-maybe': () => [button('button', '상품이 아닙니다', set(now => ({ items: now.items.filter((_, i) => i !== at), left: [...now.left, item.name] }), ['items']))],
    }[key]?.() ?? [];
  }
  function whyPart() {
    const list = unsure ? reasons(one) : [];
    list.forEach((x) => {
      const some = cures(x);
      why.push({ x, li: h('li', long(x, one), some.length > 0 && h('div.p-cures', ...some)) });
    });
    return list.length > 0 && !blank && h('div.notice.p-why-list', h('ul', ...why.map(x => x.li)));
  }

  // ---- 칸
  function text(label, key, input, { keys, hint, shape = oneLine } = {}) {
    const row = field(label, input, { hint });
    row.input.addEventListener('input', () => save({ [key]: shape(row.input.value) }, keys));
    return row;
  }
  function phoneField(label, value, put) {
    const row = field(label, textInput(value, { inputmode: 'tel', maxLength: MAX.phone }));
    row.input.addEventListener('input', () => put(phoneText(row.input.value)));
    row.input.addEventListener('blur', () => {
      row.input.value = phoneText(row.input.value);
      row.say(doubt(row.input.value));
    });
    return row;
  }

  // ---- 상품
  function itemRow(item, at) {
    const name = textInput(item.name, { 'aria-label': '상품', 'placeholder': '상품', 'maxLength': MAX.item, 'data-item': String(at) });
    const qty = textInput(String(item.qty), { 'aria-label': `${item.name || '상품'} 개수`, 'inputmode': 'numeric', 'maxLength': MAX.qty });
    const known = h('div.known');
    const put = values => save({ items: orderOf(id).items.map((x, i) => i === at ? { ...x, ...values } : x) }, ['items']);
    const offer = () => known.replaceChildren(...shop.products.map(x => x.name).filter(x => x !== name.value).slice(0, FEW).map(x => button('button', mine(x), () => {
      name.value = x;
      put({ name: x, doubt: '', many: [] });
      known.replaceChildren();
    })));
    const count = (n) => {
      qty.value = String(n);
      put({ qty: n, ...orderOf(id).items[at].doubt === 'qty' ? { doubt: '' } : {} });
    };
    const read = () => Math.min(9999, Math.max(1, Number(qty.value.replace(/\D/g, '')) || 1));
    name.addEventListener('focus', offer);
    name.addEventListener('input', () => put({ name: oneLine(name.value), doubt: '', many: [] }));
    qty.addEventListener('focus', () => qty.select());
    qty.addEventListener('input', () => qty.value && count(read()));
    qty.addEventListener('blur', () => (qty.value = String(read())));
    return h('div.item',
      h('div.in', name),
      button('button.drop', '빼기', dropItem(at), { 'aria-label': `${item.name || '상품'} 빼기` }),
      h('div.in.qty',
        button('button', '−', () => count(Math.max(1, read() - 1)), { 'aria-label': '하나 줄이기' }), qty,
        button('button', '＋', () => count(read() + 1), { 'aria-label': '하나 늘리기' })),
      known);
  }
  const itemsPart = () => h('div.block.p-items', ...one.items.map(itemRow),
    one.items.length < MANY.items && button('button.add', '＋ 상품 더하기', () => {
      save({ items: [...orderOf(id).items, { name: '', qty: 1, doubt: '', many: [] }] });
      redraw();
      document.querySelector(`[data-item="${one.items.length}"]`)?.focus();
    }));

  // ---- 보낸 다음
  function sentPart() {
    const track = field('송장번호', textInput(one.track, { inputmode: 'numeric', maxLength: MAX.track, placeholder: '숫자만 적어도 됩니다' }));
    const tellHim = h('div');
    const draw = () => {
      const now = orderOf(id);
      tellHim.replaceChildren(...now.track
        ? [
            now.told ? h('p.small', `${korean(now.told)}에 알렸습니다. `, button('button', '안 알린 것으로 하기', set(() => ({ told: '' })))) : '',
            copyTold(now, now.told ? 'button.btn.line' : 'button.btn', draw),
            byText(now, 'a.btn.line', () => setTimeout(draw, 800)) || '',
          ].filter(Boolean)
        : []);
    };
    track.input.addEventListener('input', () => {
      save({ track: track.input.value.trim(), told: '' });
      draw();
    });
    draw();
    return [
      h('p.say', `${korean(one.sent)}에 보냈습니다. `),
      h('div.block', track), tellHim,
      button('button.plain', '아직 안 보낸 것으로 하기', () => {
        const undo = edit(id, { sent: '' });
        redraw();
        tell('보낼 주문으로 옮겼습니다.', undo);
      }),
    ];
  }

  // ---- 다 보았을 때
  const rest = waiting().reverse().filter(x => x.id !== id && isUnsure(x));
  function confirm() {
    edit(id, { checked: true });
    rest.length ? replace('order', { id: rest[0].id }) : back();
  }
  const words = blank ? '다 적었습니다' : rest.length ? `확인하고 다음 (${comma(rest.length)}건 남음)` : '확인했습니다';

  const phoneRow = phoneField('전화', one.phone, x => save({ phone: x }, ['phone']));
  const from = one.from;
  const putFrom = values => save({ from: { ...orderOf(id).from, ...values } }, ['from']);
  const sender = field('보내는 분', textInput(from.name, { maxLength: MAX.name }));
  sender.input.addEventListener('input', () => putFrom({ name: oneLine(sender.input.value) }));
  const note = text('배송 메시지', 'note', longInput(one.note, { maxLength: MAX.note }));
  const facts = [
    one.who && ['카톡 이름', mine(one.who)],
    one.payer && ['입금하신 분', mine(one.payer)],
    one.day && ['글을 받은 날', korean(one.day)],
    one.pictures > 0 && ['함께 온 사진', `${one.pictures}장. 사진 속의 글은 읽지 못합니다.`],
    isFar(one) && ['받는 곳', '제주나 울릉도입니다. 운임이 더 붙는지 보세요.'],
    ['주문 번호', one.no],
  ].filter(Boolean);
  const pairs = blank ? [] : mates(one, orders);
  const join = x => () => {
    const undo = joinOrders(id, x.id, joined(one, x));
    redraw();
    tell('합쳤습니다.', undo);
  };
  const someone = blank || pairs.length || !unsure ? [] : others(one, orders);
  const extra = one.left.filter(x => !isFixing(x)).slice(0, FEW);
  return screen(blank ? '주문 직접 적기' : [mine(nameOf(one)), h('small', '주문')], '',
    one.sent && sentPart(),
    whyPart(),
    pairs.map(x => h('div.notice.tip', h('p', '같은 분의 다른 주문이 있습니다: ', mine([x.name, x.phone, x.address, x.items.length && itemsText(x.items)].filter(Boolean).join(', '))), button('button.btn.line', '한 주문으로 합치기', join(x)))),
    someone.length > 0 && h('div.block.p-join', field('다른 주문과 합치기', h('select', {
      onchange: event => event.target.value && join(orderOf(event.target.value))(),
    }, h('option', { value: '' }, '어느 분의 주문인가요'), ...someone.slice(0, 100).map(x => h('option', { value: x.id }, [nameOf(x), itemsText(x.items) || x.address].filter(Boolean).join(', ').slice(0, 40)))), { hint: '주소나 전화번호만 따로 온 글이면 그분의 주문에 합칩니다.' })),
    one.raw && h('details.careful.p-letter', { open: unsure }, h('summary', '받은 글'), h('p.p-raw', mine(one.raw))),
    h('div.block',
      text('받는 분', 'name', textInput(one.name, { maxLength: MAX.name }), { keys: ['name'] }),
      phoneRow,
      text('주소', 'address', longInput(one.address, { maxLength: MAX.address }), { keys: ['address'] }),
      text('우편번호', 'zip', textInput(one.zip, { inputmode: 'numeric', maxLength: MAX.zip, placeholder: '몰라도 됩니다' })),
      note,
      extra.length > 0 && h('div.known', h('p', '옮기지 않은 글입니다. 누르면 메시지에 넣습니다.'), ...extra.map(x => button('button', mine(x), (event) => {
        note.input.value = [note.input.value.trim(), x].filter(Boolean).join(' / ').slice(0, MAX.note);
        note.input.dispatchEvent(new Event('input', { bubbles: true }));
        event.currentTarget.remove();
      })))),
    h('h2', '상품'),
    itemsPart(),
    h('details.careful', { open: Boolean(fromText(from) || one.phone2) }, h('summary', '보내는 분이 따로 있거나 전화가 둘이면'),
      h('div.block',
        sender,
        phoneField('보내는 분 전화', from.phone, x => putFrom({ phone: x })),
        phoneField('받는 분 둘째 전화', one.phone2, x => save({ phone2: x })))),
    !blank && h('dl.facts.p-about', facts.flatMap(([label, value]) => [h('dt', label), h('dd', value)])),
    autoSaved(),
    !blank && h('div.more',
      !one.sent && link('이 주문에 글 더 붙이기', '전화번호나 주소가 나중에 왔을 때 이어서 읽습니다', () => go('paste', { to: id }))),
    !blank && button('button.btn.line.del', '이 주문 지우기', () => {
      const undo = dropOrders([id]);
      back();
      tell(`${nameOf(one)} 주문을 지웠습니다.`, undo);
    }),
    (unsure || blank) && h('div.dock', button('button.btn', words, blank ? () => back() : confirm)));
}
