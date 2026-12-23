// 물건 맡기와 고치기. 손님을 세워 두고 적으므로, 전에 맡은 것과 전에 온 손님은 눌러서 넣는다
import { isDay, moveDay, today, weekday } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { HOLIDAYS } from '../core/holidays.js';
import { beforeWriting } from '../core/local.js';
import { comma, read } from '../core/money.js';
import { back, button, choice, dayField, field, form, h, longInput, numberInput, replace, textInput } from '../core/ui.js';
import { BIG, MANY, MAX, amount, bill, dayWord, doubt, isMobile, knownItems, knownPeople, newTicket, nextNo, phoneText, sameNo, slipName, tradeOf, usualGaps } from './model.js';
import { gone, mine, moveOut, screen, shopChoice, tell, won } from './parts.js';
import { addPhoto, isBlocked, srcOf } from './photos.js';
import { putTicket, store, ticketOf } from './state.js';

const CHIPS = 8; // 눌러서 넣는 것을 한 번에 몇 개까지 보일지
const blank = () => ({ name: '', work: '', qty: '1', price: '' });
const number = n => (n ? comma(n) : '');
const priceText = price => (price === null ? '' : comma(price));

// 저장된 접수증을 적는 칸의 글로 바꾼다. look 은 흠을 살펴본 결과('' 이면 아직)
function texts({ due, name, phone, items, got, clear, flaw, photos, worth, memo, spot, day, no }) {
  return {
    due,
    name,
    phone,
    items: items.map(({ name, work, qty, price }) => ({ name, work, qty: comma(qty), price: priceText(price) })),
    got: number(got),
    look: clear ? 'none' : flaw ? 'some' : '',
    flaw,
    photos,
    worth,
    memo,
    spot,
    day,
    no,
  };
}

const draftOf = drafter({ store, tell });

// id: 고칠 접수증, like: 이 손님의 것을 새로 하나 더
export function write({ id, like }) {
  const { data } = store;
  const [old, from] = [id, like].map(ticketOf);
  if ((id && !old) || (like && !from)) {
    return gone();
  }
  const known = knownItems(data);
  const now = today();
  // 맡은 날과 번호를 비워 두면 저장할 때의 오늘과 다음 번호가 들어간다
  const plain = texts(old ?? { ...newTicket(), ...from && { name: from.name, phone: from.phone } });
  if (!plain.items.length && !known.length) {
    plain.items = [blank()];
  }
  const draft = draftOf(id ?? (like ? `like ${like}` : 'new'), plain);
  const { f } = draft;
  if (!old && f.due && f.due < now) {
    f.due = ''; // 적다 만 사이에 날이 지났다. 다시 고른다
  }

  // ---- 맡은 것. 전에 맡은 것은 눌러서 더하고, 할 일과 값은 마지막에 적은 것으로 채운다
  let at = null; // 적고 있는 칸 { item, key: 'name' 이나 'work' }
  const [rows, chips] = [h('div.items'), h('div.known')];
  const itemNote = h('p.hint.wrongs', { role: 'alert' });
  const sayItem = (text, input) => {
    itemNote.textContent = text;
    input?.focus();
  };
  const trade = () => tradeOf(store.data.shop);

  function itemRow(item) {
    const listen = (key, input) => {
      input.addEventListener('input', () => {
        item[key] = input.value;
        itemNote.textContent = '';
        suggest();
        update();
      });
      input.addEventListener('focus', () => {
        at = ['name', 'work'].includes(key) ? { item, key } : null;
        suggest();
      });
      input.addEventListener('blur', () => (item[key] = input.value)); // 숫자 칸은 떠날 때 쉼표를 찍는다
      return input;
    };
    const name = listen('name', textInput(item.name, { 'maxLength': MAX.item, 'placeholder': `예: ${trade().item}`, 'aria-label': '맡은 것' }));
    const work = listen('work', textInput(item.work, { 'maxLength': MAX.work, 'placeholder': `할 일. 예: ${trade().work}`, 'aria-label': '할 일' }));
    const qty = listen('qty', numberInput(item.qty, { 'aria-label': '수량', 'data-side': '' }));
    const price = listen('price', numberInput(item.price, { 'placeholder': '하나 값', 'aria-label': '하나 값' }));
    const bump = n => () => {
      const next = (read(qty.value) || 0) + n;
      if (next > 0) {
        qty.value = item.qty = comma(next);
        update();
      }
    };
    const total = h('p.times');
    return Object.assign(h('div.item',
      h('div.in', name),
      button('button.drop', '빼기', () => {
        f.items.splice(f.items.indexOf(item), 1);
        at = null;
        paintItems();
        update();
      }, { 'aria-label': `${item.name || '이 줄'} 빼기` }),
      h('div.in.job-of', work),
      h('div.in.qty', button('button', '−', bump(-1), { 'aria-label': '하나 빼기' }), qty, button('button', '＋', bump(1), { 'aria-label': '하나 더하기' })),
      h('div.in.each', price),
      total), {
      inputs: { name, work, qty, price },
      show() {
        const [n, each] = [read(item.qty), read(item.price)];
        total.textContent = n && each && n !== 1 ? `${comma(n)}개 × ${comma(each)} = ${won(amount({ qty: n, price: each }))}` : '';
      },
    });
  }
  function paintItems() {
    rows.replaceChildren(...f.items.map(itemRow));
    suggest();
  }
  const rowOf = item => rows.children[f.items.indexOf(item)];

  // 할 일 칸에 있으면 할 일을, 아니면 전에 맡은 것을 보인다
  function suggest() {
    const typed = at?.item[at.key].trim().toLowerCase() ?? '';
    const has = word => word.toLowerCase().includes(typed) && word.toLowerCase() !== typed;
    if (at?.key === 'work') {
      const works = [...new Set([...known.map(({ work }) => work), ...trade().works])].filter(work => work && has(work)).slice(0, CHIPS);
      chips.replaceChildren(...works.length ? [h('p', '할 일입니다. 누르면 채워집니다.')] : [], ...works.map(work => button('button', mine(work), () => {
        const { item } = at;
        const { work: input, price } = rowOf(item).inputs;
        input.value = item.work = work;
        const last = known.find(one => one.name === item.name.trim() && one.work === work && one.price !== null);
        if (last && !item.price.trim()) { // 전에 받은 값
          price.value = item.price = comma(last.price);
        }
        at = null;
        suggest();
        update();
      })));
      return;
    }
    const found = known.filter(({ name, work }) => name.toLowerCase().includes(typed) && !(typed && name === at.item.name.trim() && work === at.item.work.trim())).slice(0, CHIPS);
    chips.replaceChildren(...found.length ? [h('p', typed ? '전에 맡은 것입니다. 누르면 채워집니다.' : '전에 맡은 것입니다. 누를 때마다 하나씩 더해집니다.')] : [], ...found.map(one =>
      button('button', [mine(one.name), ' ', h('small', [one.work, one.price !== null && comma(one.price)].filter(Boolean).join(' '))], () => take(one))));
  }
  function take({ name, work, price }) {
    const typing = at?.item;
    const same = f.items.find(item => item !== typing && item.name.trim() === name && item.work.trim() === work);
    if (same) {
      same.qty = comma((read(same.qty) || 0) + 1);
      typing && f.items.splice(f.items.indexOf(typing), 1);
    }
    else {
      const into = typing || f.items.find(item => !item.name.trim() && !item.work.trim() && !item.price.trim());
      const next = { name, work, qty: into?.qty || '1', price: priceText(price) };
      into ? Object.assign(into, next) : f.items.push(next);
    }
    at = null;
    itemNote.textContent = '';
    paintItems();
    update();
  }
  const add = button('button.add', '＋ 하나 더 맡기', () => {
    if (f.items.length >= MANY.items) {
      return sayItem(`한 접수증에 ${MANY.items}가지까지 적습니다.`);
    }
    at = null;
    f.items.push(blank());
    paintItems();
    update();
    rows.lastChild.inputs.name.focus();
  });

  // ---- 흠 살펴보기와 사진
  const flaw = field('어떤 흠', longInput(f.flaw, { maxLength: MAX.flaw, placeholder: trade().flaw }));
  const lookRow = choice('흠', [['none', '없음', '손님과 함께 보고 고르세요.'], ['some', '있음', '어디에 어떤 흠인지 적거나 사진을 찍으세요.']], f.look || undefined, (key) => {
    f.look = key;
    update();
  });
  const shots = h('div.shots');
  const photoNote = h('p.hint', { role: 'status' });
  let busy = false;
  // 고른 사진을 하나씩 줄여 넣는다. 다 넣을 때까지는 또 고르지 못한다
  async function takePhotos(files) {
    const room = MANY.photos - f.photos.length;
    let words = files.length > room ? `${MANY.photos}장까지 넣을 수 있습니다. 앞에서부터 ${room}장만 넣었습니다.` : '';
    busy = true;
    paintPhotos();
    for (const file of files.slice(0, room)) {
      try {
        f.photos = [...f.photos, await addPhoto(file)];
        draft.keep();
      }
      catch (error) {
        words = error.message;
      }
    }
    busy = false;
    await paintPhotos();
    photoNote.textContent = words || (isBlocked() ? '이 브라우저는 사진을 보관하지 못합니다. 창을 닫기 전에 그림으로 보내거나 저장하세요.' : '');
  }
  const picker = (text, props) => {
    const input = h('input', { type: 'file', accept: 'image/*', ...props });
    input.addEventListener('change', () => {
      const files = [...input.files];
      input.value = ''; // 같은 사진을 다시 골라도 알아차리게
      files.length && takePhotos(files);
    });
    return h('label.btn.line', input, text);
  };
  const picks = h('div.acts', picker('사진 찍기', { capture: 'environment' }), picker('앨범에서 고르기', { multiple: true }));
  async function paintPhotos() {
    picks.hidden = busy || f.photos.length >= MANY.photos;
    photoNote.textContent = busy ? '사진을 줄이고 있습니다.' : '';
    const ids = f.photos;
    const list = await Promise.all(ids.map(srcOf));
    if (ids === f.photos) {
      shots.replaceChildren(...ids.map((photo, i) => h('figure',
        list[i] ? h('img', { src: list[i], alt: `사진 ${i + 1}` }) : h('p', '이 휴대폰에 없는 사진'),
        button('button', '빼기', () => {
          f.photos = f.photos.filter(one => one !== photo);
          draft.keep();
          paintPhotos();
        }, { 'aria-label': `사진 ${i + 1} 빼기` }))));
    }
  }

  // ---- 손님
  const people = h('div.known');
  const name = field('손님 이름', textInput(f.name, { maxLength: MAX.name }));
  const phone = field('전화번호', textInput(f.phone, { inputmode: 'tel', maxLength: MAX.phone }));
  const sayPhone = () => {
    const text = phone.input.value.trim();
    phone.say(doubt(text) || (text && !isMobile(text) ? '휴대폰 번호가 아니면 문자로 알릴 수 없습니다.' : ''));
  };
  function meet() {
    const found = knownPeople(data, f.name, f.phone).filter(last => last.id !== id && !(last.name === f.name.trim() && last.phone === f.phone.trim())).slice(0, 4);
    people.replaceChildren(...found.length ? [h('p', '전에 온 손님입니다. 누르면 채워집니다.')] : [], ...found.map(last =>
      button('button', [mine(last.name || last.phone), ' ', last.name && last.phone && h('small', last.phone)], () => {
        people.replaceChildren();
        name.input.value = last.name;
        phone.input.value = last.phone;
        sayPhone();
        update();
      })));
  }

  // ---- 찾는 날
  const due = dayField('찾는 날', f.due);
  const gaps = h('div.known.days-off');
  const setDue = (day) => {
    due.input.value = day;
    due.input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  function sayDue() {
    const day = f.due;
    due.say(!day
      ? `비워 두면 ${slipName(store.data.shop)}에 '다 되면 연락드리겠습니다'라고 나옵니다.`
      : [day < now && '지난 날입니다.', HOLIDAYS[day] ? `${HOLIDAYS[day]}입니다.` : weekday(day) === '일' && '일요일입니다.'].filter(Boolean).join(' '), Boolean(day && day < now && !old));
    gaps.replaceChildren(...usualGaps(data).map(n => moveDay(now, n)).filter(one => one !== day).map(one => button('button', [dayWord(one, now), ' ', h('small', `(${weekday(one)})`)], () => setDue(one))),
      ...day ? [button('button', '정하지 않음', () => setDue(''))] : []);
  }
  due.input.addEventListener('input', () => {
    f.due = isDay(due.input.value) ? due.input.value : '';
    sayDue();
    update();
  });

  // ---- 돈
  const got = field('받은 돈', numberInput(f.got, { enterkeyhint: 'done', placeholder: '미리 받았으면' }));
  const all = h('div.known');
  const sums = h('dl.result');

  // ---- 더 적기
  const worth = field('산 값과 때', longInput(f.worth, { maxLength: MAX.worth, placeholder: '예: 코트 35만 원, 2025년 11월' }), { hint: '20만 원이 넘는 옷만 적으세요. 상했을 때 이 값으로 셈합니다.' });
  const memo = field('부탁한 말', longInput(f.memo, { maxLength: MAX.memo, placeholder: '예: 단추를 느슨하지 않게' }));
  const spot = field('둔 자리', textInput(f.spot, { maxLength: MAX.spot, placeholder: '예: 옷걸이 23번' }), { hint: '손님에게 보내는 그림에는 나오지 않습니다.' });
  const day = dayField('맡은 날', f.day || now);
  day.input.addEventListener('input', () => (f.day = isDay(day.input.value) && day.input.value !== now ? day.input.value : ''));
  const no = field('접수 번호', textInput(f.no || nextNo(data), { maxLength: MAX.no, enterkeyhint: 'done' }));
  const sayNo = () => {
    const same = f.no && sameNo(data, f.no, id);
    no.say(same ? `맡고 있는 ${same.name || '다른'} 손님 것과 번호가 같습니다.` : '저절로 하나씩 올라갑니다. 고치면 다음부터 거기서 이어집니다.');
  };
  no.input.addEventListener('input', () => {
    const typed = no.input.value.trim();
    f.no = typed === nextNo(data) && !old ? '' : typed;
    sayNo();
    update();
  });
  const extra = h('details', { open: Boolean(old || f.memo || f.no || f.day) }, h('summary', '부탁한 말, 접수 번호, 맡은 날'), h('div.block', memo, no, day));

  const fields = { flaw, name, phone, got, worth, memo, spot };
  // 적은 것을 셈할 수 있는 접수증으로 바꾼다
  const made = () => ({
    items: f.items.filter(item => item.name.trim() || item.work.trim() || item.price.trim()).map(item => ({ name: item.name.trim().replace(/\s+/g, ' '), work: item.work.trim().replace(/\s+/g, ' '), qty: read(item.qty) || 0, price: read(item.price) || (read(item.price) === 0 ? 0 : null) })),
    got: read(f.got) || 0,
  });
  const line = h('p.small');
  function update() {
    for (const [key, row] of Object.entries(fields)) {
      f[key] = row.input.value;
    }
    draft.keep();
    flaw.hidden = f.look !== 'some';
    worth.hidden = !tradeOf(store.data.shop).worth && !f.worth;
    f.phone.trim() && name.classList.contains('wrong') && name.say(''); // 번호만 적어도 된다
    [...rows.children].forEach(row => row.show());
    const { total, left, priced, missing } = bill(made());
    sums.replaceChildren(...priced ? [['합계', total], [left < 0 ? '더 받은 돈' : '남은 돈', Math.abs(left)]].map(([label, n]) => h('div', h('dt', label), h(label === '더 받은 돈' ? 'dd.minus' : 'dd', comma(n)))) : []);
    all.replaceChildren(...priced && !missing && left > 0
      ? [button('button', `${won(total)} 다 받음`, () => {
          got.input.value = comma(total);
          update();
        })]
      : []);
    line.textContent = [`${f.no || nextNo(data)}번`, f.due && `${dayWord(f.due, now)} 찾음`, priced && `합계 ${won(total)}`].filter(Boolean).join(', ');
  }

  // 처음 한 번만 무슨 가게인지 묻는다. 고르면 인수증의 이름과 보기, 아래에 넣을 말이 맞게 바뀐다
  const ask = !data.shop.trade && shopChoice('', (key) => {
    store.change(({ shop }) => (shop.trade = key), 0);
    flaw.input.placeholder = trade().flaw;
    paintItems();
    sayDue();
    update();
  });

  function save() {
    update();
    const { items, got: paid } = made();
    if (ask && !store.data.shop.trade) {
      ask.say('무슨 가게인지 고르세요. 처음 한 번만 묻습니다.', true);
      return;
    }
    if (!items.length) {
      if (!f.items.length) {
        f.items.push(blank());
        paintItems();
      }
      return sayItem('맡은 것을 하나는 적으세요.', rows.firstChild.inputs.name);
    }
    for (const row of [...rows.children]) {
      const { name, work, qty, price } = row.inputs;
      const [n, each] = [read(qty.value), read(price.value)];
      if (!name.value.trim() && !work.value.trim() && !price.value.trim()) {
        continue; // 비워 둔 줄은 넣지 않는다
      }
      if (!name.value.trim()) {
        return sayItem('무엇을 맡았는지 적으세요.', name);
      }
      if (!(n > 0)) {
        return sayItem(`${name.value.trim()}: 수량을 숫자로 적으세요.`, qty);
      }
      if (Number.isNaN(each) || each < 0) {
        return sayItem(`${name.value.trim()}: 값을 숫자로 적으세요. 아직 모르면 비워 두세요.`, price);
      }
      if (n * (each || 1) >= BIG) {
        return sayItem(`${name.value.trim()}: 숫자가 너무 큽니다. 다시 보세요.`, price);
      }
    }
    if (f.look === 'some' && !f.flaw.trim() && !f.photos.length) {
      return flaw.say('어디에 어떤 흠인지 적거나 사진을 찍으세요.', true);
    }
    if (!f.name.trim() && !f.phone.trim()) {
      return name.say('손님 이름이나 전화번호를 적으세요.', true);
    }
    const sum = read(got.input.value);
    if (Number.isNaN(sum) || sum < 0 || sum >= BIG) {
      return got.say('숫자로 적으세요. 없으면 비워 두세요.', true);
    }
    if (id && !ticketOf(id)) { // 적는 사이에 다른 창에서 지웠다
      return replace('ticket', { id });
    }
    const next = {
      ...old ?? newTicket(),
      no: f.no || nextNo(store.data),
      day: f.day || now,
      due: f.due,
      name: f.name.trim(),
      phone: phoneText(f.phone),
      items,
      got: paid,
      clear: f.look === 'none',
      flaw: f.look === 'some' ? f.flaw.trim() : '',
      photos: f.photos,
      worth: f.worth.trim(),
      memo: f.memo.trim(),
      spot: f.spot.trim(),
      wrote: old?.wrote || now,
    };
    const again = old?.sent && JSON.stringify({ ...next, spot: '' }) !== JSON.stringify({ ...old, spot: '' }); // 보낸 뒤에 고쳤다
    if (again) {
      next.sent = '';
    }
    draft.clear();
    const undo = putTicket(next);
    if (old) {
      back();
      tell(again ? `고쳤습니다. ${slipName(store.data.shop)}을 다시 보내세요.` : '고쳤습니다.', undo);
    }
    else {
      replace('ticket', { id: next.id });
      tell(`접수 번호 ${next.no}번입니다. 번호를 물건에 붙여 두세요.`, undo);
    }
  }

  const first = !data.tickets.length;
  const view = screen(old ? '고치기' : '물건 맡기', '', first && [moveOut(), beforeWriting()],
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', id ? '처음 것으로' : '비우기', () => {
      draft.clear();
      replace('write', { id, like });
    })),
    form(save,
      ask && h('div.block', ask),
      h('h2', '맡은 것'),
      h('div.block', rows, chips, itemNote, add),
      h('h2', '흠 살펴보기'),
      h('div.block', lookRow, flaw, h('div.photo-box', shots, picks, photoNote), worth),
      h('h2', '손님'),
      h('div.block', name, phone, people),
      h('h2', '찾는 날과 돈'),
      h('div.block', due, gaps, got, all, sums, spot),
      extra,
      h('div.dock', line, h('button.btn', { type: 'submit' }, '저장'))));
  view.addEventListener('input', update);
  [name, phone].forEach(row => row.input.addEventListener('input', () => {
    update();
    meet();
  }));
  phone.input.addEventListener('blur', () => {
    phone.input.value = phoneText(phone.input.value);
    sayPhone();
    update();
  });
  paintItems();
  paintPhotos();
  sayDue();
  sayNo();
  update();
  view.leave = draft.leave;
  return view;
}
