// 적는 화면 셋: 납품, 지난번과 똑같이, 받은 돈
import { isDay, parts, today, weekday } from '../core/day.js';
import { comma, read } from '../core/money.js';
import { back, button, check, choice, dayField, field, form, go, h, numberInput, replace, textInput } from '../core/ui.js';
import { draftOf, leftNote } from './draft.js';
import { BIG, MAX, already, amounts, isPaid, knownItems, lastTime, monthOf, newId } from './model.js';
import { doing, gone, mine, screen, tell, won } from './parts.js';
import { dropRow, month, putRow, setMonth, store, sumOf, thisMonth } from './state.js';

const MANY = 8; // 전에 쓴 품목을 한 번에 몇 개까지 보일지
const tooBig = (...numbers) => numbers.some(n => Math.abs(n) >= BIG);
const nameOf = who => store.data.customers.find(c => c.id === who)?.name;

// ---- 세 화면이 함께 쓰는 것
// 적는 사이에 다른 창에서 그 거래처를 지웠으면, 저장하지 않고 지워졌다는 화면을 보인다. 적던 것은 남아 있다
function lost(who) {
  if (nameOf(who)) {
    return false;
  }
  replace('customer', { who });
  return true;
}

// 새로 적을 때는 늘 오늘이다. 지난달을 보다가 오늘 받은 돈을 적는 일이 많아서, 보고 있는 달에 맞추지 않고 알려만 준다
function dayRow(day, old) {
  const other = !old && month() !== thisMonth();
  return dayField('날짜', day, { ask: !old, hint: other ? `${parts(month())[1]}월 것을 적으려면 날짜를 바꾸세요.` : '' });
}

// 다른 거래처에 잘못 적었을 때 옮기는 칸. 고칠 때만 있다
function moveRow(f, old) {
  const { customers } = store.data;
  const pick = (event) => {
    f.who = event.target.value;
  };
  return old && customers.length > 1 // oninput 이라야 화면의 update() 보다 먼저 불려서, 거래처만 바꾸고 떠나도 남는다
    && h('div.block', field('거래처', h('select', { oninput: pick }, customers.map(c => h('option', { value: c.id, selected: c.id === f.who }, c.name)))));
}

// 줄 하나를 저장하고 알린다. '바다횟집에 대파 적었습니다.' from 은 새로 적을 때 거래처 이름 뒤에 붙는 말
function putAndTell(row, old, what, from = '에') {
  const undo = putRow(row);
  setMonth(monthOf(row.day, store.data.me.close)); // 저장한 줄이 보이게
  const name = nameOf(row.who);
  tell(!old ? `${name}${from} ${what} 적었습니다.` : old.who === row.who ? `${what} 고쳤습니다.` : `${name}에 ${what} 옮겨 적었습니다.`, undo);
}

function removeButton(row, draft) {
  return button('button.btn.line.del', '지우기', () => {
    draft.clear();
    tell('지웠습니다.', dropRow(row));
    back();
  });
}

// ---- 납품 적기와 고치기. 이어 적을 때는 day 가 그 날짜(오늘이면 없다)이고, wrote 가 이어 적은 줄들의 id 다
export function sale({ who, id, day, wrote = [] }) {
  const { data } = store;
  const { me } = data;
  const name = nameOf(who);
  const old = data.rows.find(row => row.id === id);
  if (!name || (id && !old)) {
    return gone();
  }
  const more = data.rows.filter(row => wrote.includes(row.id)).length; // 되돌린 줄은 세지 않는다
  const draft = draftOf(id ?? `sale ${who}`, old
    ? { ...old, qty: comma(Math.abs(old.qty)), price: comma(old.price), back: old.qty < 0 }
    // 과세인지 면세인지는 미리 고르지 않는다. 잘못 골라진 채로 저장하면 세액이 틀린 줄도 모른다
    : { day: day ?? today(), item: '', spec: '', qty: '', price: '', memo: '', back: false, free: null });
  const f = draft.values;

  const date = dayRow(f.day, old);
  const known = knownItems(data, who);
  const names = h('div.known');
  const item = field('품목', textInput(f.item, { 'maxLength': MAX.item, 'data-focus': !known.length || more ? '' : undefined }));
  const qty = field('수량', numberInput(f.qty), {
    side: check('반품', f.back, (on) => {
      f.back = on;
      update();
    }),
  });
  const price = field('단가', numberInput(f.price, { enterkeyhint: 'done' }));
  const spec = field('규격', textInput(f.spec, { maxLength: MAX.spec, placeholder: '예: 1kg' }));
  const memo = field('비고', textInput(f.memo, { maxLength: MAX.memo }), { hint: '명세서에도 작게 나옵니다.' });
  const free = me.vat !== 'none' && choice('부가세', [[false, '과세'], [true, '면세']], f.free, (on) => {
    f.free = on;
    update();
  });
  const extra = h('details', { open: Boolean(f.spec || f.memo) }, h('summary', '규격이나 비고도 적기'), h('div.block', spec, memo));
  const result = h('dl.result');
  const vat = h('p.small');
  const how = [
    { out: '단가에 부가세 10%를 더합니다. ', in: '단가에 부가세가 들어 있습니다. ', none: '세액을 적지 않습니다. ' }[me.vat],
    button('button', '모든 거래처의 부가세 셈법 바꾸기', () => go('me', { at: 'vat' })),
  ];
  const sameDay = h('p.small');
  const done = h('button.btn', { type: 'submit' }, '저장');

  // 전에 쓴 품목을 단추로 보여 준다. 적기 시작하면 그 말이 든 것만 남긴다
  let chosen = f.item || null;
  function suggest() {
    const typed = item.input.value.trim().toLowerCase();
    const found = typed === chosen?.toLowerCase() ? [] : known.filter(row => row.item.toLowerCase().includes(typed)).slice(0, MANY);
    names.replaceChildren(...found.length ? [h('p', '전에 쓴 품목입니다. 누르면 채워집니다.')] : [], ...found.map(row => button('button', [mine(row.item), ' ', row.spec && h('small', mine(row.spec))], () => {
      item.input.value = row.item;
      fill(row);
      suggest();
      qty.input.focus();
    })));
  }
  // 전에 적은 줄에서 규격과 단가와 면세 여부를 채운다. 단가는 거래처마다 다를 수 있어서, 다른 거래처의 것은 알려 주기만 한다
  function fill(row) {
    chosen = row.item;
    spec.input.value = row.spec;
    price.input.value = row.who === who ? comma(row.price) : '';
    const use = button('button', '이 단가 쓰기', () => {
      price.input.value = comma(row.price);
      price.say('');
      update();
    });
    price.say(row.who === who ? '' : [`다른 거래처에는 ${won(row.price)}에 냈습니다. `, use]);
    f.free = row.free;
    if (free) {
      free.querySelectorAll('input')[Number(row.free)].click();
    }
    update();
  }
  // 전에 쓴 품목의 이름을 손으로 다 적고 수량으로 넘어가면, 나머지 칸이 아직 비어 있을 때 채워 준다
  qty.input.addEventListener('focus', () => {
    const typed = item.input.value.trim();
    const same = known.filter(row => row.item === typed);
    if (same.length === 1 && chosen !== typed && !f.spec && !f.price && f.free === null) {
      fill(same[0]);
    }
  });

  const signed = () => (f.back ? -Math.abs(read(f.qty)) : read(f.qty));
  const blank = () => ['item', 'spec', 'qty', 'price', 'memo'].every(key => !f[key].trim());
  function update() {
    Object.assign(f, { day: date.input.value, item: item.input.value, spec: spec.input.value, qty: qty.input.value, price: price.input.value, memo: memo.input.value });
    draft.keep();
    if (!item.classList.contains('wrong')) {
      item.say(f.spec && !extra.open ? `규격 ${f.spec}` : ''); // 규격 칸이 접혀 있어도 무엇인지 보이게
    }
    const picked = !free || f.free !== null;
    const a = amounts({ qty: signed() || 0, price: read(f.price) || 0, free: f.free ?? true }, me);
    const cells = free && picked ? [['공급가액', a.supply], ['세액', a.tax], ['합계', a.total]] : [['금액', a.total]]; // 과세인지 고르기 전에는 세액을 모른다
    result.replaceChildren(...cells.map(([label, n]) => h('div', h('dt', label), h(n < 0 ? 'dd.minus' : 'dd', comma(n)))));
    vat.replaceChildren(...!picked ? [] : free && f.free ? ['면세 품목이라 부가세가 없습니다.'] : how);
    const same = old ? [] : store.data.rows.filter(row => row.who === who && row.day === f.day && !isPaid(row));
    sameDay.textContent = same.length ? `이날 적은 것이 ${same.length}줄 있습니다. 합계 ${won(same.reduce((sum, row) => sum + amounts(row, me).total, 0))}` : '';
    done.textContent = more && blank() ? '끝내기' : '저장';
  }

  function save(again) {
    update();
    if (more && blank() && !again) {
      draft.clear(); // 과세인지만 골라 둔 것은 적다 만 것이 아니다
      tell(`${name}에 모두 ${more}줄 적었습니다.`);
      back();
      return;
    }
    const [n, each] = [signed(), read(f.price)];
    if (!isDay(f.day)) {
      return date.say('날짜를 고르세요.', true);
    }
    if (!f.item.trim()) {
      return item.say('품목을 적으세요. 예: 우유', true);
    }
    if (!n) {
      return qty.say('수량을 숫자로 적으세요. 예: 3 또는 0.5', true);
    }
    if (each === null || Number.isNaN(each)) {
      return price.say('단가를 숫자로 적으세요. 값을 받지 않았으면 0을 적으세요.', true);
    }
    if (tooBig(n, each, n * each)) {
      return price.say('금액이 너무 큽니다. 수량과 단가를 다시 보세요.', true);
    }
    if (free && f.free === null) {
      return free.say('과세인지 면세인지 고르세요.', true);
    }
    if (lost(f.who ?? who)) {
      return;
    }
    const row = { id: id ?? newId(), who: f.who ?? who, day: f.day, item: f.item.trim(), spec: f.spec.trim(), qty: n, price: each, free: Boolean(f.free), memo: f.memo.trim() };
    draft.clear();
    putAndTell(row, old, row.item);
    if (again) {
      replace('sale', { who, day: row.day === today() ? undefined : row.day, wrote: [...wrote, row.id] });
    }
    else {
      back();
    }
  }

  const view = screen(doing(name, old ? '납품 고치기' : '납품 적기'), '',
    leftNote(draft, 'sale', { who, id, day, wrote }),
    form(() => save(false),
      h('div.block', date, item, names, qty, price, free, result),
      vat,
      extra,
      moveRow(f, old),
      sameDay,
      h('div.acts',
        !old && button('button.btn.line', '저장하고 하나 더', () => save(true)),
        done),
      old && removeButton(old, draft)));
  view.addEventListener('input', update);
  item.input.addEventListener('input', suggest);
  suggest();
  update();
  view.leave = draft.leave;
  return view;
}

// ---- 지난번과 똑같이 적기: 마지막으로 납품한 날의 줄을 불러와 달라진 수량과 단가만 고친다
export function again({ who }) {
  const { data } = store;
  const last = lastTime(data, who, today());
  if (!last.length) { // 그사이에 지워졌다
    return sale({ who });
  }
  const plain = { day: today() };
  const done = last.filter(row => already(data, row, plain.day)); // 오늘 이미 적은 품목은 수량을 비워 둔다
  last.forEach((row) => {
    plain[row.id] = done.includes(row) ? '' : comma(row.qty);
    plain[`${row.id} price`] = comma(row.price);
  });
  const draft = draftOf(`again ${who}`, plain);
  const f = draft.values;
  const date = dayRow(f.day);
  const lines = last.map((row) => {
    const each = numberInput(f[`${row.id} price`], { 'data-side': '', 'aria-label': `${row.item} 단가` });
    return Object.assign(field([mine(row.item), row.spec && h('small', mine(row.spec))], numberInput(f[row.id]), { side: each }), { each });
  });
  const total = h('dd');
  const block = h('div.block.again', date, h('p.head', { 'aria-hidden': 'true' }, h('span', '품목'), h('span', h('span', '수량'), h('span', '단가'))), lines, h('dl.total', h('dt', '합계'), total));
  // 글자를 크게 해 둔 휴대폰이나 큰 금액에서 숫자가 칸을 넘치면, 품목을 윗줄로 올려 칸을 넓힌다
  const fit = () => lines.some(({ input, each }) => [input, each].some(el => el.scrollWidth > el.clientWidth)) && block.classList.add('tight');
  requestAnimationFrame(fit); // 화면에 붙은 다음에야 너비를 잴 수 있다

  // 수량이 비었거나 0 이면 이번에는 안 가져간 것이다
  const filled = () => last.map(row => ({ ...row, day: f.day, qty: read(f[row.id]) ?? 0, price: read(f[`${row.id} price`]) ?? Number.NaN, memo: '' })).filter(row => row.qty !== 0);
  function update() {
    f.day = date.input.value;
    last.forEach((row, i) => {
      f[row.id] = lines[i].input.value;
      f[`${row.id} price`] = lines[i].each.value;
    });
    draft.keep();
    fit();
    total.textContent = won(filled().reduce((sum, row) => sum + (amounts(row, data.me).total || 0), 0));
  }
  function save() {
    update();
    const made = filled();
    for (const { id, qty, price } of made) {
      const row = lines[last.findIndex(x => x.id === id)];
      if (Number.isNaN(qty)) {
        return row.say('수량을 숫자로 적으세요. 안 가져갔으면 비워 두세요.', true);
      }
      if (Number.isNaN(price)) {
        return row.say('단가를 숫자로 적으세요.', true);
      }
      if (tooBig(qty, price, qty * price)) {
        return row.say('금액이 너무 큽니다. 다시 보세요.', true);
      }
    }
    if (!isDay(f.day)) {
      return date.say('날짜를 고르세요.', true);
    }
    if (!made.length) {
      return lines[0].say('수량을 하나라도 적으세요.', true);
    }
    if (lost(who)) {
      return;
    }
    const undos = made.map(row => putRow({ ...row, id: newId() }));
    draft.clear();
    setMonth(monthOf(f.day, data.me.close));
    tell(`${nameOf(who)}에 ${made.length}줄 적었습니다.`, () => undos.reverse().forEach(undo => undo()));
    back();
  }

  const view = screen(doing(nameOf(who), '지난번과 똑같이 적기'), '',
    leftNote(draft, 'again', { who }),
    form(save,
      h('p.say', `${last[0].day.slice(5)} ${weekday(last[0].day)}요일에 납품한 것입니다. 달라진 것만 고치세요. 안 가져간 것은 수량을 비우면 됩니다.${done.length ? ' 오늘 이미 적은 것은 비워 두었습니다.' : ''}`),
      block,
      h('button.btn', { type: 'submit' }, '저장')));
  view.addEventListener('input', update);
  update();
  view.leave = draft.leave;
  return view;
}

// ---- 받은 돈 적기와 고치기
export function paid({ who, id }) {
  const old = store.data.rows.find(row => row.id === id);
  const s = sumOf(who, thisMonth());
  if (!s || (id && !old)) {
    return gone();
  }
  const { name } = s.customer;
  const draft = draftOf(id ?? `paid ${who}`, old ? { ...old, got: comma(old.got) } : { day: today(), got: '', memo: '' });
  const f = draft.values;
  // 고치는 중이면 이 돈을 받기 전으로 셈한다
  const due = s.due + (old?.got ?? 0);
  const before = s.before - s.paid + (old?.got ?? 0);
  const date = dayRow(f.day, old);
  const got = field('받은 돈', numberInput(f.got, { 'data-focus': !old && due <= 0 ? '' : undefined, 'enterkeyhint': 'done' }));
  const memo = field('비고', textInput(f.memo, { maxLength: MAX.memo, placeholder: '예: 통장, 현금' }), { hint: '명세서에도 나옵니다.' });
  const rest = h('p.small');

  function update() {
    Object.assign(f, { day: date.input.value, got: got.input.value, memo: memo.input.value });
    draft.keep();
    const left = due - (read(f.got) || 0);
    rest.textContent = read(f.got) ? `적고 나면 ${left < 0 ? '더 받은 돈이' : '받을 돈이'} ${won(Math.abs(left))}입니다.` : '';
  }
  const fill = (n, label) => button('button', [h('b', won(n)), ' ', label], () => {
    got.input.value = comma(n);
    got.say('');
    update();
  });
  function save() {
    update();
    const n = read(f.got);
    if (!isDay(f.day)) {
      return date.say('날짜를 고르세요.', true);
    }
    if (!n) {
      return got.say('받은 돈을 숫자로 적으세요. 예: 200000', true);
    }
    if (tooBig(n)) {
      return got.say('금액이 너무 큽니다. 다시 보세요.', true);
    }
    if (lost(f.who ?? who)) {
      return;
    }
    const row = { id: id ?? newId(), who: f.who ?? who, day: f.day, got: Math.round(n), memo: f.memo.trim() };
    draft.clear();
    putAndTell(row, old, `받은 돈 ${won(row.got)}`, '에서');
    back();
  }

  const view = screen(doing(name, old ? '받은 돈 고치기' : '받은 돈 적기'), '',
    leftNote(draft, 'paid', { who, id }),
    form(save,
      h('div.block', date, got,
        h('div.known', due > 0 && fill(due, '모두 받음'), before > 0 && before !== due && fill(before, '전에 못 받은 돈만')),
        memo),
      rest,
      moveRow(f, old),
      h('button.btn', { type: 'submit' }, '저장'),
      old && removeButton(old, draft)));
  view.addEventListener('input', update);
  update();
  view.leave = draft.leave;
  return view;
}
