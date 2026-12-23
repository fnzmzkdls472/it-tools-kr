// 주문 적기와 고치기. 전화를 받으며 적을 수 있게, 전에 판 품목과 전에 온 손님은 눌러서 넣는다
import { korean, moveDay, today, weekday } from '../core/day.js';
import { HOLIDAYS } from '../core/holidays.js';
import { beforeWriting } from '../core/local.js';
import { comma, read } from '../core/money.js';
import { back, button, choice, field, form, h, longInput, numberInput, replace, textInput } from '../core/ui.js';
import { BIG, MANY, MAX, UNITS, amount, bill, dayWord, isShort, itemsText, knownItems, knownPeople, newOrder, onDay, phoneText, weeksFrom, whenText } from './model.js';
import { calendar, gone, mine, moveOut, screen, tell, timeField, won } from './parts.js';
import { orderOf, putOrder, store } from './state.js';

const CHIPS = 8; // 전에 판 품목을 한 번에 몇 개까지 보일지
const WEEKS = 5; // 날을 고르는 달력에 보일 주
const blank = unit => ({ name: '', qty: '1', unit, price: '' });
const number = n => (n ? comma(n) : '');
const priceText = price => (price === null ? '' : comma(price));

// 저장된 주문을 적는 칸의 글로 바꾼다
const itemTexts = items => items.map(({ name, qty, unit, price }) => ({ name, qty: comma(qty), unit, price: priceText(price) }));
const texts = ({ day, time, send, place, name, phone, items, fee, got, memo }) => ({ day, time, send, place, name, phone, items: itemTexts(items), fee: number(fee), got: number(got), memo });

// 적다 만 것. 적을 때마다 name 이라는 이름으로 남겨 두고, 다시 열면 채워 준다
function draftOf(name, plain) {
  const left = store.drafts[name];
  const bare = JSON.stringify(plain);
  const f = { ...JSON.parse(bare), ...left };
  return {
    f,
    left: Boolean(left),
    keep: () => store.setDraft(name, JSON.stringify(f) === bare ? null : f),
    clear: () => store.setDraft(name, null),
    leave: () => store.drafts[name] && tell('저장하지 않았습니다. 적던 것은 남겨 두었습니다.'),
  };
}

// id: 고칠 주문, like: 이것과 똑같이 새로 적을 주문, day: 미리 고른 날
export function write({ id, like, day = '' }) {
  const { data } = store;
  const [old, from] = [id, like].map(orderOf);
  if ((id && !old) || (like && !from)) {
    return gone();
  }
  const known = knownItems(data);
  const units = [...new Set([...known.map(({ unit }) => unit), ...UNITS])].filter(Boolean);
  const plain = texts(old ?? {
    ...newOrder(),
    day,
    ...from && { name: from.name, phone: from.phone, send: from.send, place: from.place, items: from.items, fee: from.fee, memo: from.memo },
  });
  if (!plain.items.length && !known.length) {
    plain.items = [blank(units[0])];
  }
  const draft = draftOf(id ?? (like ? `like ${like}` : 'new'), plain);
  const { f } = draft;
  if (day && !f.day) {
    f.day = day;
  }
  const now = today();
  if (!old && f.day < now) {
    f.day = ''; // 적다 만 사이에 날이 지났다. 다시 고른다
  }

  // ---- 찾는 날. 다섯 주를 펼쳐 놓고 고른다. 고르면 접힌다
  let open = !f.day;
  let shift = Math.max(0, Math.floor((Date.parse(f.day || now) - Date.parse(weeksFrom(now, 1)[0])) / 6048e5 / WEEKS)); // 고른 날이 보이는 데서 시작한다
  const shownDay = h('b');
  const opener = button('button.opener', shownDay, () => {
    open = !open;
    paintDay();
  });
  const dayRow = h('div.field', h('span.label', '찾는 날'), h('div.in', opener), h('p.hint', { role: 'status' }));
  const days = h('div.days');
  const sayDay = (text, wrong = false) => {
    dayRow.querySelector('.hint').textContent = text;
    dayRow.classList.toggle('wrong', wrong);
  };
  function paintDay() {
    shownDay.replaceChildren(...f.day ? [`${korean(f.day)}\u00A0(${weekday(f.day)}) `, h('small', dayWord(f.day, now))] : ['날짜 고르기']);
    opener.setAttribute('aria-expanded', String(open));
    const others = f.day ? onDay(store.data, f.day).filter(order => order.id !== id).length : 0;
    sayDay([HOLIDAYS[f.day] && `${HOLIDAYS[f.day]}입니다.`, others && `이날 주문이 ${others}건 더 있습니다.`].filter(Boolean).join(' '));
    days.hidden = !open;
    if (!open) {
      return;
    }
    const list = weeksFrom(moveDay(now, shift * WEEKS * 7), WEEKS);
    const [first, last] = [list[0], list[list.length - 1]].map(day => Number(day.slice(5, 7)));
    const move = n => () => {
      shift += n;
      paintDay();
    };
    days.replaceChildren(
      h('div.month',
        button('button', '‹', move(-1), { 'disabled': shift === 0, 'aria-label': '앞의 다섯 주' }),
        h('p', h('b', first === last ? `${first}월` : `${first}월~${last}월`)),
        button('button', '›', move(1), { 'aria-label': '뒤의 다섯 주' })),
      calendar(list, {
        picked: f.day,
        off: day => day < now,
        choose(day) {
          f.day = day;
          open = false;
          paintDay();
          update();
          opener.focus({ preventScroll: true });
        },
      }));
  }
  const time = timeField('시각', f.time, (value) => {
    f.time = value;
    update();
  });
  const place = field('배달할 곳', longInput(f.place, { maxLength: MAX.place, autocomplete: 'off', placeholder: '주소, 받는 분' }));
  const send = choice('받는 방법', [[false, '찾아가심'], [true, '배달']], f.send, (value) => {
    f.send = value;
    update();
  });

  // ---- 품목. 전에 판 것은 눌러서 더하고, 값과 단위는 마지막에 적은 것으로 채운다
  let typing = null; // 이름을 적고 있는 품목
  const [rows, chips] = [h('div.items'), h('div.known')];
  const itemNote = h('p.hint.wrongs', { role: 'alert' });
  const sayItem = (text, input) => {
    itemNote.textContent = text;
    input?.focus();
  };

  function unitBox(item) {
    const own = item.unit === '' || !units.includes(item.unit);
    const put = (event) => {
      item.unit = event.target.value.trim();
      if (!own && !item.unit) { // '직접' 을 골랐다
        const input = unitBox(item);
        event.target.replaceWith(input);
        input.focus();
      }
      update();
    };
    return own
      ? textInput(item.unit, { 'maxLength': MAX.unit, 'placeholder': '단위', 'aria-label': '단위', 'data-side': '', 'oninput': put })
      : h('select', { 'aria-label': '단위', 'onchange': put }, units.map(unit => h('option', { value: unit, selected: unit === item.unit }, unit)), h('option', { value: '' }, '직접'));
  }
  function itemRow(item) {
    const listen = (key, input) => {
      input.addEventListener('input', () => {
        item[key] = input.value;
        if (key === 'name') {
          typing = item;
          suggest();
        }
        itemNote.textContent = '';
        update();
      });
      input.addEventListener('blur', () => (item[key] = input.value)); // 숫자 칸은 떠날 때 쉼표를 찍는다
      return input;
    };
    const name = listen('name', textInput(item.name, { 'maxLength': MAX.item, 'placeholder': '예: 백설기', 'aria-label': '품목' }));
    const qty = listen('qty', numberInput(item.qty, { 'aria-label': '수량', 'data-side': '' }));
    const price = listen('price', numberInput(item.price, { 'placeholder': '하나 값', 'aria-label': '하나 값' }));
    price.addEventListener('focus', () => { // 이름은 다 적었다. 다시 모두 보이고, 누르면 새로 더한다
      typing = null;
      suggest();
    });
    const bump = n => () => {
      const next = (read(qty.value) || 0) + n;
      if (next > 0) {
        qty.value = item.qty = comma(Number(next.toFixed(3)));
        update();
      }
    };
    const total = h('p.times');
    return Object.assign(h('div.item',
      h('div.in', name),
      button('button.drop', '빼기', () => {
        f.items.splice(f.items.indexOf(item), 1);
        typing = null;
        paintItems();
        update();
      }, { 'aria-label': `${item.name || '이 품목'} 빼기` }),
      h('div.in.qty', button('button', '−', bump(-1), { 'aria-label': '하나 빼기' }), qty, button('button', '＋', bump(1), { 'aria-label': '하나 더하기' }), unitBox(item)),
      h('div.in.each', price),
      total), {
      inputs: { name, qty, price },
      show() {
        const [n, each] = [read(item.qty), read(item.price)];
        total.textContent = n && each && n !== 1 ? `${comma(n)}${item.unit} × ${comma(each)} = ${won(amount({ qty: n, price: each }))}` : '';
      },
    });
  }
  function paintItems() {
    rows.replaceChildren(...f.items.map(itemRow));
    suggest();
  }
  function suggest() {
    const typed = typing?.name.trim().toLowerCase() ?? '';
    const done = ({ name, unit, price }) => typed && name === typing.name.trim() && unit === typing.unit && priceText(price) === typing.price; // 눌러도 채울 것이 없다
    const found = known.filter(one => one.name.toLowerCase().includes(typed) && !done(one)).slice(0, CHIPS);
    chips.replaceChildren(...found.length ? [h('p', typed ? '전에 판 품목입니다. 누르면 채워집니다.' : '전에 판 품목입니다. 누를 때마다 하나씩 더해집니다.')] : [], ...found.map(one =>
      button('button', [mine(one.name), ' ', h('small', [one.unit, one.price !== null && comma(one.price)].filter(Boolean).join(' '))], () => take(one))));
  }
  function take({ name, unit, price }) {
    const others = f.items.filter(item => item !== typing && item.name.trim() === name);
    const bare = !typing && price !== null && others.find(item => !item.price.trim()); // 이름만 적어 둔 줄이면 단위와 값을 채운다
    const same = !bare && others.find(item => item.unit === unit);
    if (same) {
      same.qty = comma(Number(((read(same.qty) || 0) + 1).toFixed(3)));
      typing && f.items.splice(f.items.indexOf(typing), 1);
    }
    else {
      const into = bare || typing || f.items.find(item => !item.name.trim() && !item.price);
      const next = { name, qty: into?.qty || '1', unit, price: priceText(price) };
      into ? Object.assign(into, next) : f.items.push(next);
    }
    typing = null;
    itemNote.textContent = '';
    paintItems();
    update();
  }
  const add = button('button.add', '＋ 품목 더하기', () => {
    if (f.items.length >= MANY.items) {
      return sayItem(`품목은 ${MANY.items}줄까지 적습니다.`);
    }
    typing = null;
    f.items.push(blank(f.items[f.items.length - 1]?.unit || units[0]));
    paintItems();
    update();
    rows.lastChild.inputs.name.focus();
  });

  // ---- 손님
  const people = h('div.known');
  const last = h('p.small');
  const name = field('손님 이름', textInput(f.name, { maxLength: MAX.name }));
  const phone = field('전화번호', textInput(f.phone, { inputmode: 'tel', maxLength: MAX.phone }));
  function meet() {
    const found = knownPeople(store.data, f.name, f.phone).filter(({ last }) => last.id !== id && !(last.name === f.name.trim() && last.phone === f.phone.trim())).slice(0, 4);
    people.replaceChildren(...found.length ? [h('p', '전에 온 손님입니다. 누르면 채워집니다.')] : [], ...found.map(({ last: one, place: where }) =>
      button('button', [mine(one.name || one.phone), ' ', one.name && one.phone && h('small', one.phone)], () => {
        people.replaceChildren();
        name.input.value = one.name;
        phone.input.value = one.phone;
        place.input.value ||= where;
        offerSame(one);
        update();
      })));
  }
  // 아직 품목을 적지 않았으면 지난번 것을 그대로 넣을 수 있게 한다
  function offerSame({ day, items }) {
    last.replaceChildren(...f.items.some(item => item.name.trim())
      ? []
      : [`${korean(day)}에는 `, mine(itemsText(items)), ' 주문하셨습니다. ', button('button', '똑같이 넣기', () => {
          f.items = itemTexts(items);
          last.replaceChildren();
          paintItems();
          update();
        })]);
  }

  // ---- 돈과 부탁한 말
  const fee = field('배달비', numberInput(f.fee));
  const got = field('받은 돈', numberInput(f.got, { enterkeyhint: 'done' }));
  const full = h('div.known');
  const sums = h('dl.result');
  const memo = field('부탁한 말', h('textarea', { rows: 2, maxLength: MAX.memo, autocomplete: 'off', placeholder: '예: 케이크에 \'생일 축하해\', 초 3개', value: f.memo }));
  const grow = () => {
    memo.input.style.height = 'auto';
    memo.input.style.height = `${memo.input.scrollHeight}px`;
  };
  requestAnimationFrame(grow);

  const fields = { place, name, phone, fee, got, memo };

  // 적은 것을 셈할 수 있는 주문으로 바꾼다
  const made = () => ({
    items: f.items.filter(item => item.name.trim() || item.price.trim()).map(item => ({ name: item.name.trim().replace(/\s+/g, ' '), qty: read(item.qty) || 0, unit: item.unit, price: read(item.price) || (read(item.price) === 0 ? 0 : null) })),
    fee: f.send ? read(f.fee) || 0 : 0,
    got: read(f.got) || 0,
  });
  const line = h('p.small');
  function update() {
    for (const [key, row] of Object.entries(fields)) {
      f[key] = row.input.value;
    }
    draft.keep();
    place.hidden = fee.hidden = !f.send;
    f.phone.trim() && name.classList.contains('wrong') && name.say(''); // 번호만 적어도 된다
    [...rows.children].forEach(row => row.show());
    const { total, left, priced } = bill(made());
    sums.replaceChildren(...priced ? [['합계', total], [left < 0 ? '더 받은 돈' : '남은 돈', Math.abs(left)]].map(([label, n]) => h('div', h('dt', label), h(label === '더 받은 돈' ? 'dd.minus' : 'dd', comma(n)))) : []);
    full.replaceChildren(...priced && left > 0
      ? [button('button', `${won(total)} 다 받음`, () => {
          got.input.value = comma(total);
          update();
        })]
      : []);
    line.replaceChildren(...[f.day && whenText(f), priced && `합계 ${won(total)}`].filter(Boolean).join(', '));
  }

  function save() {
    update();
    const { items, ...money } = made();
    if (!f.day) {
      open = true;
      paintDay();
      sayDay('찾는 날을 고르세요.', true);
      dayRow.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (!items.length) {
      if (!f.items.length) {
        f.items.push(blank(units[0]));
        paintItems();
      }
      return sayItem('품목을 하나는 적으세요.', rows.firstChild.inputs.name);
    }
    for (const row of [...rows.children]) {
      const { name, qty, price } = row.inputs;
      const [n, each] = [read(qty.value), read(price.value)];
      if (!name.value.trim() && !price.value.trim()) {
        continue; // 비워 둔 줄은 넣지 않는다
      }
      if (!name.value.trim()) {
        return sayItem('품목 이름을 적으세요.', name);
      }
      if (!(n > 0)) {
        return sayItem(`${name.value.trim()}: 수량을 숫자로 적으세요. 예: 3 또는 0.5`, qty);
      }
      if (Number.isNaN(each) || each < 0) {
        return sayItem(`${name.value.trim()}: 값을 숫자로 적으세요. 아직 모르면 비워 두세요.`, price);
      }
      if (n * (each || 1) >= BIG) {
        return sayItem(`${name.value.trim()}: 숫자가 너무 큽니다. 다시 보세요.`, price);
      }
    }
    if (!f.name.trim() && !f.phone.trim()) {
      return name.say('손님 이름이나 전화번호를 적으세요.', true);
    }
    for (const row of f.send ? [fee, got] : [got]) {
      const n = read(row.input.value);
      if (Number.isNaN(n) || n < 0 || n >= BIG) {
        return row.say('숫자로 적으세요. 없으면 비워 두세요.', true);
      }
    }
    if (id && !orderOf(id)) { // 적는 사이에 다른 창에서 지웠다
      return replace('order', { id });
    }
    const next = {
      ...old ?? newOrder(),
      day: f.day,
      time: f.time,
      send: f.send,
      place: f.send ? f.place.trim() : '',
      name: f.name.trim(),
      phone: phoneText(f.phone),
      items,
      ...money,
      memo: f.memo.trim(),
      wrote: old?.wrote || now,
    };
    const told = old?.told && JSON.stringify(next) !== JSON.stringify(old); // 확인을 보낸 뒤에 고쳤다
    if (told) {
      next.told = '';
    }
    draft.clear();
    const undo = putOrder(next);
    if (old) {
      back();
      tell(told ? '고쳤습니다. 손님에게 확인을 다시 보내세요.' : '고쳤습니다.', undo);
    }
    else {
      replace('order', { id: next.id });
      tell(`${whenText(next)} 주문을 적었습니다.`, undo);
    }
  }

  const first = !data.orders.length;
  const view = screen(old ? '주문 고치기' : '주문 적기', '', first && [moveOut(), beforeWriting()],
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', id ? '처음 것으로' : '비우기', () => {
      draft.clear();
      replace('write', { id, like, day });
    })),
    form(save,
      h('div.block', dayRow, days, time, send, place),
      h('h2', '무엇을'),
      h('div.block', rows, chips, itemNote, add),
      h('h2', '누가'),
      h('div.block', name, phone, people),
      last,
      h('h2', '돈과 부탁한 말'),
      h('div.block', fee, got, full, sums, memo),
      h('div.dock', line, h('button.btn', { type: 'submit' }, '저장'))));
  view.addEventListener('input', update);
  [name, phone].forEach(row => row.input.addEventListener('input', () => {
    last.replaceChildren();
    update();
    meet();
  }));
  phone.input.addEventListener('blur', () => {
    phone.input.value = phoneText(phone.input.value);
    phone.say(isShort(phone.input.value) ? '010 번호는 숫자가 모두 11개입니다. 다시 보세요.' : '');
    update();
  });
  memo.input.addEventListener('input', grow);
  paintDay();
  paintItems();
  update();
  view.leave = draft.leave;
  return view;
}
