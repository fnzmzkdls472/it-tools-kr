// 메뉴 원가 계산 쪽의 움직임. 적은 것은 이 브라우저에만 남긴다(다음에 와도 이어서 쓰고, '모두 지우기'로 지운다). 어디에도 보내지 않는다
import { UNITS, WAYS, priceFor } from '../menu/cost.js';
import { LIMIT, MOST, blank, doubt, keepGoods, percent, quantity, reckon, useOf } from '../menu/lines.js';
import { LINES } from '../menu/sample.js';
import { PLACE, WAY, askOf, howOf, letterOf, notesOf, rateOf, small, tableOf } from '../menu/words.js';
import { button, h } from '../phone/core/ui.js';
import { $, closeOnEnter, countField, keepChoices, letterButtons, moneyField, openFilled, won } from './shared.js';

const KEY = 'too-liz.menu';
const LINK = 'https://too-liz.com/calc/menu-cost';
const TAXES = {
  plain: '사업자등록증에 일반과세자라고 적힌 가게입니다. 판매가의 11분의 1을 뺍니다.',
  easy: '음식점을 하는 간이과세자는 판매가의 1.5%를 뺍니다. 한 해 매출이 4,800만 원이 안 되면 \'안 냄\'을 고르세요.',
  none: '부가세를 빼지 않습니다. 한 해 매출이 4,800만 원이 안 되는 간이과세자가 고릅니다.',
};
const NEW = { name: '', known: false, paid: '', amount: '', unit: 'kg', use: '', waste: '', taxed: false, out: false };

// lines: 재료 줄. goods: 앞 메뉴에 적었던 재료. named: 메뉴 이름을 손님이 적었는지. chose: 파는 곳을 손님이 골랐는지. touched: 하나라도 고쳤는지
const state = { lines: LINES.map(x => ({ ...x })), goods: [], named: false, chose: false, touched: false };
let at = -1; // 고치는 재료의 차례
let view = 'hall'; // 화면 아래의 답에 보일 방법. 마지막에 고른 곳이나 고치는 곳을 따른다
let ready = false; // 다 만들어지고, 남겨 둔 것을 되살린 뒤. 칸을 채우는 동안에는 잠깐 끈다
let now; // 지금 화면의 셈
let rows = [];

// ---- 적는 칸
const texts = ['name', 'price', 'price-take', 'price-ride', 'card', 'cut', 'pay', 'fee', 'mean', 'share', 'left'].map($);
const ways = WAYS.map($);
const choices = [...ways, ...Object.keys(TAXES).map($), $('by-share'), $('by-left')];
const keep = keepChoices(choices);
const cash = id => moneyField($(id), $(`${id}-say`), LIMIT, run);
const rate = (id, most) => countField($(id), $(`${id}-say`), most, run, percent);
const fields = {
  'price': cash('price'),
  'price-take': cash('price-take'),
  'price-ride': cash('price-ride'),
  'fee': cash('fee'),
  'mean': cash('mean'),
  'left': cash('left'),
  'card': rate('card', 50),
  'cut': rate('cut', 50),
  'pay': rate('pay', 50),
  'share': rate('share', 100),
};

// 재료를 고치는 자리의 칸. 하나를 옮겨 가며 쓴다. '10kg' 처럼 단위를 함께 적으면 단위를 골라 준다
$('g-amount').addEventListener('blur', () => {
  const { n, unit } = quantity($('g-amount').value);
  if (n && unit) {
    $('g-unit').value = unit;
  }
});
const parts = {
  paid: moneyField($('g-paid'), $('g-paid-say'), LIMIT, edited),
  amount: countField($('g-amount'), $('g-amount-say'), MOST, edited, text => quantity(text).n),
  use: countField($('g-use'), $('g-use-say'), MOST, edited, text => useOf(text, $('g-unit').value)),
  waste: countField($('g-waste'), $('g-waste-say'), 100, edited, percent),
};
const typedIn = () => ({ ...Object.fromEntries(['name', 'paid', 'amount', 'unit', 'use', 'waste'].map(key => [key, $(`g-${key}`).value])), ...Object.fromEntries(['taxed', 'out', 'known'].map(key => [key, $(`g-${key}`).checked])) });

function edited() {
  if (!ready || at < 0) {
    return;
  }
  const line = state.lines[at];
  const typed = typedIn();
  if (Object.keys(typed).some(key => typed[key] !== line[key])) {
    Object.assign(line, typed, { sample: false });
  }
  run();
}

// ---- 여러 칸을 한꺼번에 고친다. 칸마다 다시 셈하지 않고 마지막에 한 번만 한다
function quietly(work) {
  ready = false;
  work();
  ready = true;
  run();
}
function fill(input, value) {
  if (input.value !== value) {
    input.value = value;
    input.dispatchEvent(new Event('input')); // 손님이 적은 것으로 알게 한다
  }
}

// ---- 재료 목록
function build() {
  $('shelf').append($('edit'));
  rows = state.lines.map((_, i) => {
    const [name, how, cost] = [h('b'), h('small'), h('em')];
    const top = h('button', { 'type': 'button', 'aria-expanded': String(i === at), 'onclick': () => (i === at ? close() : open(i)) }, h('span', name, how), cost);
    return { li: h('li', top), top, name, how, cost };
  });
  $('goods').replaceChildren(...rows.map(x => x.li));
  rows[at]?.li.append($('edit'));
}

function open(i) {
  const line = state.lines[i];
  const gone = at >= 0 && at !== i && blank(state.lines[at]) ? at : -1; // 열기만 하고 적지 않은 줄은 치운다
  quietly(() => {
    if (gone >= 0) {
      state.lines.splice(gone, 1);
    }
    at = state.lines.indexOf(line);
    for (const key of ['name', 'unit']) {
      $(`g-${key}`).value = line[key];
    }
    for (const key of ['paid', 'amount', 'use', 'waste']) {
      fill($(`g-${key}`), line[key]);
    }
    for (const key of ['taxed', 'out', 'known']) {
      $(`g-${key}`).checked = line[key];
    }
    $('g-more').open = line.taxed || line.out || line.known || Boolean(line.waste);
    build();
  });
  rows[at].top.focus({ preventScroll: true });
  rows[at].li.scrollIntoView?.({ block: 'nearest' });
}

function close() {
  const before = at;
  const empty = blank(state.lines[at]);
  quietly(() => {
    if (empty) {
      state.lines.splice(at, 1);
    }
    at = -1;
    build();
  });
  (empty ? $('add') : rows[before].top).focus({ preventScroll: true });
}

function add() {
  if (at >= 0 && blank(state.lines[at])) { // 빈 줄이 이미 열려 있다
    $('g-name').focus();
    return;
  }
  $('gone').hidden = true;
  state.lines.push({ ...NEW });
  open(state.lines.length - 1);
  $('g-name').focus({ preventScroll: true });
  $('edit').scrollIntoView?.({ block: 'center' });
}

let dropped; // 지운 줄과 그 차례
function drop() {
  const line = state.lines[at];
  dropped = [at, line];
  const empty = blank(line);
  quietly(() => {
    state.lines.splice(at, 1);
    at = -1;
    build();
  });
  $('gone').hidden = empty;
  $('gone-text').textContent = `${line.name.trim() || '이름 없는 재료'}: 지웠습니다.`;
  (empty ? $('add') : $('undo')).focus({ preventScroll: true });
}

// 앞 메뉴에 적었던 재료. 값을 적기 전에만 고르게 한다
function suggest() {
  const word = $('g-name').value.trim();
  const used = state.lines.map(x => x.name.trim());
  const list = at >= 0 && !$('g-paid').value.trim() ? state.goods.filter(x => x.name.includes(word) && (x.name === word || !used.includes(x.name))).slice(0, 8) : [];
  $('knew').hidden = !list.length;
  $('knew').replaceChildren(...list.map(x => button('button', x.name, () => {
    Object.assign(state.lines[at], x, { use: '', sample: false });
    state.touched = true;
    open(at);
    x.known || $('g-use').focus();
  })));
}

// ---- 맨 위의 알림 줄. 예시를 지우거나, 비운 것을 되돌린다
let act;
function say(text, name, work) {
  act = work;
  $('bar').hidden = false;
  $('bar-text').textContent = text;
  $('bar-go').textContent = name;
}
$('bar-go').addEventListener('click', () => act());

// ---- 화면
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => letterOf({ name: $('name').value.trim(), lines: state.lines, now, link: LINK }));
function run() {
  if (!ready) {
    return;
  }
  const typed = Object.fromEntries(Object.entries(fields).map(([key, read]) => [key, read()]));
  const amount = id => (typed[id].own ? typed[id].amount ?? typed[id].n : undefined); // 적지 않았거나 못 읽었으면 없다
  const on = WAYS.filter(way => $(way).checked);
  const [out, ride] = [on.includes('take'), on.includes('ride')];
  const apart = on.length > 1; // 한 곳에서만 팔면 판매가는 하나다
  const tax = Object.keys(TAXES).find(id => $(id).checked);
  const price = typed.price.bad ? undefined : typed.price.amount || undefined; // 고치지 않았으면 예시의 판매가다
  const shop = { tax, ...Object.fromEntries(['card', 'cut', 'pay', 'fee', 'mean'].map(id => [id, amount(id) ?? 0])) };
  const wrong = ['price', 'card', ...(out && apart ? ['price-take'] : []), ...(ride && apart ? ['price-ride'] : []), ...(ride ? ['cut', 'pay', 'fee', 'mean'] : [])].some(id => typed[id].bad);
  const empty = ['card', 'cut', 'pay', 'fee'].filter(id => amount(id) === undefined);
  const unknown = empty.filter(id => id !== 'card').length === 3; // 배달에 드는 돈을 하나도 적지 않았다
  now = { ...reckon({ lines: state.lines, on: on.length ? on : ['hall'], price: { hall: price, take: apart ? amount('price-take') : undefined, ride: apart ? amount('price-ride') : undefined }, shop }), empty, unknown };
  const { seen, some } = now;

  // 재료 줄
  state.lines.forEach((line, i) => {
    const { name, how, cost } = rows[i];
    const lack = seen[i].lack && !blank(line);
    name.textContent = line.name.trim() || '새 재료';
    how.textContent = blank(line) ? '' : howOf(line, seen[i]);
    how.classList.toggle('bad', Boolean(lack));
    cost.textContent = seen[i].won === undefined ? '' : small(seen[i].won);
  });
  if (at >= 0) {
    const x = seen[at];
    const known = $('g-known').checked;
    const base = UNITS[quantity($('g-amount').value).unit ?? $('g-unit').value][0];
    Object.values(parts).forEach(read => read());
    $('g-paid-name').textContent = known ? '드는 돈' : '산 값';
    $('g-buy').hidden = $('g-buy-more').hidden = known;
    $('g-taxed-ask').hidden = tax !== 'plain';
    $('g-base').textContent = base;
    const ask = doubt(x, price);
    $('g-got').textContent = known || x.one === undefined
      ? ''
      : x.won === undefined ? `1${x.unit}에 ${small(x.one)}입니다.` : ask || `1${x.unit}에 ${small(x.one)}이라 메뉴 하나에 ${small(x.won)}이 듭니다.`;
    $('g-got').classList.toggle('bad', Boolean(ask));
    suggest();
  }
  $('add').hidden = state.lines.length >= 60;

  // 예시가 남아 있으면 알린다
  const kinds = [...state.lines.map(x => x.sample), !typed.price.own && Boolean($('price').defaultValue), !state.named && Boolean($('name').value)];
  $('example').hidden = !kinds.some(Boolean);
  if (kinds.some(Boolean)) {
    kinds.every(Boolean) ? say('지어낸 예시입니다.', '지우고 내 메뉴 적기', clearSample) : say('예시가 섞여 있습니다.', '예시만 지우기', clearSample);
  }
  else if (act === clearSample) {
    $('bar').hidden = true;
  }

  // 파는 곳과 부가세
  $('ride-ask').hidden = !ride;
  $('price-take-line').hidden = !out || !apart;
  $('price-ride-line').hidden = !ride || !apart;
  $('same-price').hidden = !apart;
  $('more').hidden = !on.length || (ride && !apart);
  $('more-name').textContent = apart ? `${[out && '포장', ride && '배달'].filter(Boolean).join('·')} 값이 다르거나 카드 수수료를 빼려면` : '카드 수수료를 빼려면';
  $('tax-help').textContent = TAXES[tax];

  // 답
  const first = now.ways.find(x => x.way === view) ?? now.ways[0];
  $('l-cost').textContent = now.ways.length > 1 ? `${WAY[first.way]} 원가` : '원가';
  $('o-cost').textContent = some ? won(first.cost) : '재료를 적어 주세요';
  $('o-cost').classList.toggle('none', !some);
  const [share, left] = wrong
    ? ['붉은 글이 나온 칸을 고쳐 주세요', '']
    : !on.length
        ? ['어디서 파는지 골라 주세요', '']
        : !first.sold
            ? ['판매가를 적으면 원가율이 나옵니다', '']
            : some ? [`원가율 ${rateOf(first.sold.share)}`, first.way === 'ride' && unknown ? '배달 수수료를 적어 주세요' : `${PLACE[first.way]} 남는 돈 ${won(first.sold.left)}`] : ['', ''];
  $('o-share').textContent = share;
  $('o-left').textContent = left;

  const show = some && !wrong && on.length > 0;
  $('made').hidden = !show || !now.ways.some(x => x.sold);
  $('aim').hidden = !show;
  $('wait').hidden = show;
  $('after').hidden = !show && !state.goods.length;
  $('send-ask').hidden = !show;
  $('made-name').textContent = $('name').value.trim() || '메뉴';
  $('heads').replaceChildren(h('td'), ...now.ways.map(x => h('th', { scope: 'col' }, WAY[x.way])));
  $('rows').replaceChildren(...tableOf(now).map(([name, cells, look]) => h(look ? `tr.${look}` : 'tr', h('th', { scope: 'row' }, name), ...cells.map(x => h('td', x)))));
  $('notes').replaceChildren(...notesOf(now).map(([look, text]) => h(look ? `p.note.${look}` : 'p.note', text)));

  // 받아야 할 값
  const byShare = $('by-share').checked;
  $('share-line').hidden = !byShare;
  $('left-line').hidden = byShare;
  const goal = byShare ? amount('share') || undefined : amount('left');
  const asks = goal === undefined ? [] : now.ways.map(x => askOf(x, x.way === 'ride' && unknown && !byShare ? undefined : priceFor(x.cost, x.way, shop, byShare ? { share: goal } : { left: goal })));
  const word = byShare ? '바라는 원가율' : '남길 돈';
  $('asks').hidden = !asks.length;
  $('asks').replaceChildren(...asks.flatMap(([name, how, price]) => [h('dt', h('span', name, how && h('small', how))), h('dd', price)]));
  $('ask-say').textContent = asks.length ? '부가세가 들어 있는 값이고, 100원 단위로 올렸습니다.' : `${word}을 적으면 받아야 할 판매가가 나옵니다.`;

  clear();
  keep();
  remember();
}

function clearSample() {
  state.touched = true;
  $('bar').hidden = true;
  quietly(() => {
    state.lines = state.lines.filter(x => !x.sample);
    at = -1;
    noExample();
    if (!state.chose) {
      $('take').checked = false;
    }
    build();
  });
  $('name').value.trim() || $('name').focus();
}
// 예시로 적혀 있던 이름과 판매가를 비운다. 손님이 적은 것은 둔다
function noExample() {
  const own = fields.price().own;
  $('price').defaultValue = '';
  $('price').value = own ? $('price').value : '';
  $('name').value = state.named ? $('name').value : '';
}

// 메뉴를 비운다. 부가세, 파는 곳, 수수료, 목표는 가게의 것이라 그대로 둔다
function wipe(text, all) {
  const before = JSON.stringify(pack());
  quietly(() => {
    noExample();
    state.goods = all ? [] : keepGoods(state.goods, state.lines, now.shop.tax);
    state.lines = [];
    at = -1;
    texts.slice(0, all ? undefined : 4).forEach(x => fill(x, ''));
    build();
  });
  say(text, '되돌리기', () => {
    $('bar').hidden = true;
    quietly(() => put(JSON.parse(before)));
  });
  document.querySelector('.tool').scrollIntoView?.();
  $('name').focus({ preventScroll: true });
}
$('anew').addEventListener('click', () => wipe('앞 메뉴를 비웠습니다.'));
$('wipe').addEventListener('click', () => wipe('모두 지웠습니다.', true));

// ---- 누르고 적을 때
for (const type of ['input', 'change']) {
  document.querySelector('.tool').addEventListener(type, () => {
    if (ready) {
      state.touched = true;
      $('bar').hidden ||= act !== clearSample; // 새로 적기 시작했으면 앞 메뉴로 되돌리는 단추를 치운다. 새것을 덮어쓰지 않게
    }
  }, true);
}
$('name').addEventListener('focus', () => state.named || $('name').select());
$('name').addEventListener('input', () => {
  state.named ||= ready;
  run();
});
ways.forEach(x => x.addEventListener('change', () => {
  state.chose = true;
  view = x.checked ? x.id : 'hall';
}));
for (const [id, way] of [['price', 'hall'], ['price-take-line', 'take'], ['price-ride-line', 'ride'], ['ride-ask', 'ride']]) {
  $(id).addEventListener('focusin', () => {
    if (view !== way) {
      view = way;
      run();
    }
  });
}
choices.forEach(x => x.addEventListener('change', run));
['name', 'g-name'].forEach(id => closeOnEnter($(id)));
$('g-name').addEventListener('input', edited);
['g-unit', 'g-taxed', 'g-out', 'g-known'].forEach(id => $(id).addEventListener('change', edited));
$('add').addEventListener('click', add);
$('g-next').addEventListener('click', add);
$('g-drop').addEventListener('click', drop);
$('undo').addEventListener('click', () => {
  $('gone').hidden = true;
  quietly(() => {
    state.lines.splice(dropped[0], 0, dropped[1]);
    at = -1;
    build();
  });
});
openFilled($('more'));

// ---- 이 브라우저에 남겨 두기. 창이 둘이면 나중에 고친 것을 따른다
let raw = null; // 마지막으로 읽거나 적은 것
function pack() {
  const { lines, goods, named, chose } = state;
  return { lines: lines.filter(x => !blank(x)), goods, named, chose, sample: Boolean($('price').defaultValue), texts: texts.map(x => x.value), choices: choices.map(x => x.checked) };
}
function put(kept) {
  Object.assign(state, { lines: kept.lines, goods: kept.goods, named: kept.named, chose: kept.chose });
  choices.forEach((x, i) => (x.checked = kept.choices[i]));
  noExample();
  texts.forEach((x, i) => fill(x, kept.texts[i]));
  if (kept.sample) { // 예시의 판매가. 비우고 나가면 예시가 돌아온다
    $('price').defaultValue = $('price').getAttribute('data-example');
    $('price').value = '';
    $('price').dispatchEvent(new Event('blur'));
  }
  at = -1;
  build();
}
function remember() {
  if (!state.touched) {
    return;
  }
  const kept = pack();
  raw = kept.lines.length || kept.goods.length || kept.texts.some(Boolean) ? JSON.stringify(kept) : null;
  try {
    raw ? localStorage.setItem(KEY, raw) : localStorage.removeItem(KEY);
  }
  catch {} // 저장을 막아 둔 브라우저에서도 셈은 된다
}
function recall() {
  try {
    const text = localStorage.getItem(KEY);
    if (!text || text === raw) {
      return;
    }
    const kept = JSON.parse(text);
    if (kept.texts.length === texts.length && kept.choices.length === choices.length) {
      raw = text;
      state.touched = true;
      quietly(() => put(kept));
    }
  }
  catch {}
}
quietly(build);
recall();
addEventListener('storage', ({ key }) => key === KEY && recall());
document.addEventListener('visibilitychange', () => document.hidden || recall());
