// 주문 글 넣기: 붙여 넣으면 바로 아래에 나뉘어 보이고, 단추를 누르면 목록에 들어간다
import { read } from '../../rescue/letters.js';
import { korean, moveDay, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { back, button, check, choice, field, h, replace } from '../core/ui.js';
import { gather } from './gather.js';
import { fromReading, fromText, merge, nameOf, newOrder, sortFresh, withoutForm } from './model.js';
import { beforeWriting, card, gone, head, mine, row, screen, tell } from './parts.js';
import { addOrders, edit, editAll, orderOf, putShop, store } from './state.js';
import { MYSELF, namesOf, talkOf } from './talk.js';

const FULL = 5; // 이만큼까지는 칸마다 나누어 보이고, 더 많으면 한 줄씩 짧게 보인다
const MOST = 50; // 미리 보일 줄
const LONG = 20000; // 이보다 긴 글은 적다 만 것으로 남기지 않는다. 대화 파일은 다시 고르면 된다
const NOBODY = '-'; // 대화에 가게가 쓴 글이 없다고 고른 것
const DAYS = [[1, '마지막 날'], [3, '사흘'], [7, '일주일'], [0, '모두']];

// 목록에 넣기 전까지 이 창에만 있는 것. 다른 화면에 갔다 와도 남는다
const fresh = () => ({ file: null, me: '', days: 1, twice: false, apart: false });
let now = fresh();

export function paste({ to = '' }) {
  return to ? join(to) : gathering();
}

// 붙여 넣는 칸과 '복사한 글 넣기'. look(): 글이 바뀔 때마다 할 일
// label: 무슨 글인지
export function pasteBox({ draft, look, label = '주문 글' }) {
  const box = h('textarea.p-box', { 'aria-label': label, 'placeholder': '여기를 길게 눌러 붙여 넣으세요', 'rows': 5, 'autocomplete': 'off', 'value': store.drafts[draft]?.text ?? '' });
  const say = h('p.small', { role: 'status' });
  let timer;
  const keep = () => store.setDraft(draft, box.value.trim() && box.value.length <= LONG && { text: box.value });
  const run = () => {
    clearTimeout(timer);
    timer = 0;
    say.textContent = '';
    keep();
    look(box.value);
  };
  box.addEventListener('input', (event) => {
    clearTimeout(timer);
    if (event.inputType === 'insertFromPaste') { // 글자판을 내리고 읽은 것을 보인다
      box.blur();
      run();
      return;
    }
    timer = setTimeout(run, box.value.length > 3000 ? 500 : 150);
  });
  function put(text) {
    if (box.value.includes(text.trim())) {
      say.textContent = '이미 들어 있는 글입니다.';
      return;
    }
    box.value = [box.value.trim(), text.trim()].filter(Boolean).join('\n\n');
    run();
  }
  async function bring() {
    let text;
    try {
      text = await navigator.clipboard.readText();
    }
    catch {
      say.textContent = '여기서는 저절로 넣을 수 없습니다. 노란 칸을 길게 눌러 붙여 넣으세요.';
      return;
    }
    text.trim() ? put(text) : (say.textContent = '복사한 글이 없습니다. 카톡이나 문자에서 글을 길게 눌러 복사해 오세요.');
  }
  return {
    box,
    say,
    put,
    button: button('button.btn.line', '복사한 글 넣기', bring),
    stop: () => clearTimeout(timer), // 다 넣었으니 이제 남기지 않는다
    leave() {
      timer && keep();
    },
  };
}

// ---- 새 주문 넣기
function gathering() {
  const { shop, orders } = store.data;
  const [asks, result, dock] = [h('div'), h('div'), h('div.dock')];
  const status = h('p.say', { role: 'status' });
  const area = pasteBox({ draft: 'paste', look });
  let asked = '';

  // 대화에서 가게의 이름과, 며칠 치를 읽을지. 대화가 달라졌을 때만 새로 그린다
  function ask(talk, names, days) {
    const sign = JSON.stringify([names, days[0], days[days.length - 1]]);
    if (sign === asked) {
      return;
    }
    asked = sign;
    const last = days[days.length - 1];
    const who = names.length > 1 && field('사장님', h('select', {
      onchange(event) {
        now.me = event.target.value;
        putShop({ me: now.me === NOBODY ? '' : now.me });
        look();
      },
    }, h('option', { value: '', selected: !now.me }, '이름을 고르세요'), ...names.slice(0, 200).map(x => h('option', { value: x, selected: x === now.me }, x)), h('option', { value: NOBODY, selected: now.me === NOBODY }, '내가 쓴 글은 없음')), { hint: '대화에서 사장님이 쓴 글은 빼고 읽습니다. 한 번만 고르면 됩니다.' });
    const when = days.length > 1 && choice('읽을 글', DAYS.map(([n, name]) => [n, name, n === 0 ? `${korean(days[0])}부터 ${korean(last)}까지` : n === 1 ? `${korean(last)}에 온 글만` : `${korean(moveDay(last, 1 - n))}부터 ${korean(last)}까지`]), now.days, (n) => {
      now.days = n;
      look();
    });
    asks.replaceChildren(...who || when ? [h('div.block.p-asks', who, when)] : []);
  }

  function draw(all, got) {
    const { pictures, senders } = got;
    const { fresh: list, twins, grown: fix, asks, used, joins } = sortFresh(all, orders, today(), { products: shop.products, loose: got.loose, apart: now.apart });
    const rest = got.rest.filter(x => !used.some(y => y.who === x.who && y.day === x.day && y.raw.includes(x.line)));
    const add = [...list, ...now.twice ? twins : []];
    const [some, more] = [add.slice(0, MOST), add.length - MOST];
    status.textContent = add.length
      ? `주문 ${comma(add.length)}건을 읽었습니다. ${add.length > 1 ? '맞게 나뉘었는지' : '맞는지'} 보세요.`
      : fix.length ? '전에 넣은 주문에 새 글이 이어져 있습니다.' : asks.length ? '바꾸거나 취소한다는 글입니다. 누구의 주문인지 찾아서 고쳐 주세요.' : twins.length ? '모두 이미 넣은 주문입니다.' : '주문을 찾지 못했습니다. 이름, 전화번호, 주소, 상품이 적힌 글을 넣어 주세요.';
    result.replaceChildren(...[
      add.length > FULL ? h('div.block.p-lines', head('읽은 주문', add.length), ...some.map(x => row(x)), more > 0 && h('p.p-none', `밖에 ${comma(more)}건`)) : h('div.p-cards', ...some.map(card)),
      (fix.length > 0 || joins > 0) && h('div.p-twins',
        fix.length > 0 && h('p', `목록에 있는 주문 ${comma(fix.length)}건은 새로 온 글까지 읽어서 이렇게 고칩니다.`),
        ...fix.slice(0, FULL).map(({ old, next }) => card({ ...old, ...next })),
        fix.length > FULL && h('p.small', `밖에 ${comma(fix.length - FULL)}건`),
        joins > 0 && check('고치지 않고 새 주문으로 넣기', now.apart, (on) => {
          now.apart = on;
          draw(all, got);
        })),
      asks.length > 0 && h('div.p-twins', h('p', '바꾸거나 취소한다는 글이 있습니다. 어느 주문인지 찾아서 고쳐 주세요.'), h('ul.p-why', ...asks.slice(0, 20).map(({ who, raw }) => h('li', mine(who ? `${who}: ${raw}` : raw))))),
      twins.length > 0 && h('div.p-twins', h('p', `이미 넣은 주문 ${comma(twins.length)}건${now.twice ? '도 함께 넣습니다' : '은 뺐습니다'}: `, mine(twins.slice(0, 5).map(nameOf).join(', ')), twins.length > 5 && ` 밖에 ${comma(twins.length - 5)}건`), check('그래도 넣기', now.twice, (on) => {
        now.twice = on;
        draw(all, got);
      })),
      ...senders.map(x => h('p.small', '보내는 분(', mine(fromText(all[x.owner].from)), ')은 ', mine(nameOf(all[x.owner])), ' 님 주문에만 넣었습니다. ', button('button', '모두에게 넣기', () => {
        draw(all.map((y, i) => x.others.includes(i) ? { ...y, from: all[x.owner].from } : y), { ...got, senders: senders.filter(y => y !== x) });
      }))),
      pictures.length > 0 && h('p.small', '사진만 보내신 분이 있습니다. 사진 속의 글은 읽지 못합니다: ', mine(pictures.slice(0, 10).map(({ who, count }) => `${who || '이름 모름'} ${count}장`).join(', '))),
      rest.length > 0 && h('details.careful', h('summary', `주문으로 읽지 않은 글 ${comma(rest.length)}줄`), h('ul.p-rest-lines', rest.slice(0, 200).map(({ who, line }) => h('li', mine(who ? `${who}: ${line}` : line))))),
    ].filter(Boolean));
    const words = !fix.length ? `${comma(add.length)}건 목록에 넣기` : add.length ? `${comma(add.length)}건 넣고 ${comma(fix.length)}건 고치기` : `${comma(fix.length)}건 고치기`;
    dock.replaceChildren(add.length || fix.length ? button('button.btn', words, () => put(add, fix)) : button('button.btn.line', '글 없이 직접 적기', write));
  }

  function look() {
    const text = now.file?.text ?? area.box.value;
    if (!text.trim()) {
      status.textContent = '';
      asked = '';
      [asks, result].forEach(x => x.replaceChildren());
      dock.replaceChildren(button('button.btn.line', '글 없이 직접 적기', write));
      return;
    }
    const talk = talkOf(withoutForm(text));
    const names = talk.framed ? namesOf(talk) : [];
    const days = [...new Set(talk.messages.map(x => x.day).filter(Boolean))].sort();
    if (!names.includes(now.me) && now.me !== NOBODY) {
      now.me = [shop.me, MYSELF].find(x => names.includes(x)) ?? '';
    }
    ask(talk, names, days);
    const since = now.days && days.length > 1 ? moveDay(days[days.length - 1], 1 - now.days) : '';
    const got = gather(talk, { products: shop.products, me: now.me === NOBODY ? '' : now.me, since });
    draw(got.orders.map(fromReading), got);
  }

  function put(list, fix) {
    const [before, text] = [now, area.box.value];
    const { undo } = addOrders(list);
    const undoFix = editAll(fix.map(({ old, next }) => [old.id, next]), fix.length);
    area.stop();
    store.setDraft('paste');
    now = fresh();
    back();
    tell([list.length && `${comma(list.length)}건을 목록에 넣었습니다.`, fix.length && `${comma(fix.length)}건을 고쳤습니다.`].filter(Boolean).join(' '), () => {
      undoFix();
      undo();
      now = before;
      store.setDraft('paste', !before.file && text.length <= LONG && { text });
    });
  }
  function write() {
    const { ids: [id] } = addOrders([newOrder()]);
    replace('order', { id, typed: true });
  }

  // ---- 카톡에서 내보낸 대화 파일
  const name = h('p.small');
  function showFile() {
    name.replaceChildren(...now.file
      ? [h('b', mine(now.file.name)), ' ', button('button', '빼기', () => {
          now.file = null;
          showFile();
          look();
        })]
      : []);
    [area.box, area.button, area.say].forEach(x => (x.hidden = Boolean(now.file)));
  }
  const picker = h('input', {
    'type': 'file',
    'accept': '.txt,.csv,text/plain,text/csv',
    'aria-label': '대화 파일 고르기',
    async onchange() {
      const [one] = picker.files;
      if (!one) {
        return;
      }
      status.textContent = '읽고 있습니다.';
      const { text } = read(new Uint8Array(await one.arrayBuffer()));
      now = { ...fresh(), file: { name: one.name, text } };
      picker.value = '';
      showFile();
      setTimeout(look); // 읽고 있다는 말이 먼저 보이게
    },
  });

  const view = screen('주문 글 넣기', '',
    !orders.length && beforeWriting(),
    area.box, area.button, area.say, name,
    asks, status, result,
    h('p.small', '카톡이나 문자에서 주문 글을 길게 눌러 복사해 오세요. 여러 분의 글을 차례로 넣어도 됩니다. 넣은 글은 이 휴대폰 밖으로 나가지 않습니다.'),
    h('details.careful', h('summary', '카톡 대화를 통째로 넣기'),
      h('p', '카카오톡에서 대화를 글 파일로 내보냈으면(.txt, .csv) 그 파일을 고르세요. 누가 쓴 글인지 가려서 읽습니다.'),
      h('label.btn.line', '대화 파일 고르기', picker)),
    dock);
  view.leave = area.leave;
  showFile();
  look();
  bringAtOnce(area);
  return view;
}

// 전에 허락한 휴대폰(안드로이드의 크롬)에서는 누르지 않아도 복사한 글을 넣는다. 주문이 든 글일 때만 넣는다
async function bringAtOnce({ box, put }) {
  try {
    const { state } = await navigator.permissions.query({ name: 'clipboard-read' });
    if (state !== 'granted' || box.value || now.file) {
      return;
    }
    const text = await navigator.clipboard.readText();
    const { orders, loose } = gather(withoutForm(text), { products: store.data.shop.products });
    const { fresh: list, grown } = sortFresh(orders.map(fromReading), store.data.orders, today(), { products: store.data.shop.products, loose });
    (grown.length || list.some(x => x.address || (x.phone && x.items.length))) && box.isConnected && !box.value && put(text);
  }
  catch {
    // 물어볼 수 없는 브라우저(사파리)에서는 단추를 누르게 둔다
  }
}

// ---- 이미 있는 주문에 글 더 붙이기: 앞의 글과 이어서 다시 읽고, 손으로 고친 칸은 그대로 둔다
function join(id) {
  const old = orderOf(id);
  if (!old) {
    return gone();
  }
  const { products, me } = store.data.shop;
  const [status, result, dock] = [h('p.say', { role: 'status' }), h('div'), h('div.dock')];
  const area = pasteBox({ draft: id, look });
  const readAgain = text => gather(text, { products }).orders.map(fromReading);
  function look(text) {
    const added = talkOf(withoutForm(text)).messages.filter(x => !me || x.who !== me).map(x => x.text).filter(Boolean).join('\n');
    const all = added ? readAgain([old.raw, added].filter(Boolean).join('\n')) : [];
    const next = all.length === 1 && merge(old, old.raw ? readAgain(old.raw)[0] : undefined, all[0]);
    const many = all.length ? '다른 분의 주문이 함께 들어 있습니다. 새 주문으로 넣어 주세요.' : '붙일 것을 찾지 못했습니다.';
    status.textContent = !added ? '' : next ? '이렇게 됩니다.' : many;
    result.replaceChildren(...next ? [card({ ...old, ...next })] : []);
    dock.replaceChildren(next
      ? button('button.btn', '이 주문에 붙이기', () => {
        const undo = edit(id, next);
        area.stop();
        store.setDraft(id);
        back();
        tell('붙였습니다.', undo);
      })
      : button('button.btn.line', '새 주문으로 넣기', () => {
        store.setDraft(id);
        store.setDraft('paste', { text });
        now = fresh();
        replace('paste');
      }, { disabled: !added }));
  }
  const view = screen('글 더 붙이기', '',
    h('p.say', mine(nameOf(old)), ' 님의 주문에 이어서 읽습니다. 나중에 온 전화번호나 주소를 넣으세요.'),
    area.box, area.button, area.say, status, result, dock);
  view.leave = area.leave;
  look(area.box.value);
  return view;
}
