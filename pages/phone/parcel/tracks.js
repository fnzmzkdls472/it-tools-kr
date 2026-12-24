// 송장번호 넣기: 택배사에서 받은 파일이나 글을 넣으면 이름과 전화로 주인을 찾는다. 하나씩 적어도 된다
import { tableOf } from '../../ship/desk.js';
import { tracksOf } from '../../ship/match.js';
import { session } from '../../ship/session.js';
import { COURIERS, closed } from '../../ship/words.js';
import { withChips } from '../core/chips.js';
import { today } from '../core/day.js';
import { comma } from '../core/money.js';
import { back, button, field, go, h, textInput } from '../core/ui.js';
import { MAX, itemsText, nameOf, trackText } from './model.js';
import { place, tracksIn, waitingFor } from './numbers.js';
import { head, mine, screen, tell } from './parts.js';
import { pasteBox } from './paste.js';
import { edit, editAll, putShop, store } from './state.js';

const MOST = 30;
const LOCKED = '비밀번호가 걸린 파일입니다. 엑셀에서 비밀번호를 없애고 저장한 다음 넣어 주세요.';

// 엑셀 파일 하나를 읽어 표를 찾는다 → { table, info } 또는 { why: 읽지 못한 까닭 }. role: 먼저 볼 표의 종류
export async function openTable(one, role) {
  const { info } = await session(new Uint8Array(await one.arrayBuffer()), { name: one.name }).catch(() => ({ info: { shut: 'big' } }));
  if (info.shut) {
    return { why: ['password', 'wrong'].includes(info.shut) ? LOCKED : closed(info.shut) };
  }
  const at = Math.max(0, info.tables.findIndex(x => x.role === role));
  return { info, table: tableOf({ info, sheet: at, picks: {} }), role: info.tables[at].role };
}

export function courierField() {
  const row = field('택배사', textInput(store.data.shop.courier, { maxLength: MAX.courier, placeholder: '알리는 글에 들어갑니다' }));
  const put = () => putShop({ courier: row.input.value.trim() });
  row.input.addEventListener('input', put);
  return withChips(row, '', () => COURIERS.filter(x => x.includes(row.input.value.trim())), put);
}

export function tracks() {
  const day = today();
  const [result, dock, hand] = [h('div'), h('div.dock', { hidden: true }), h('div')];
  const status = h('p.say', { role: 'status' });
  const area = pasteBox({ draft: 'tracks', look: read, label: '송장번호가 든 글' });
  let [list, chosen, courier] = [[], {}, '']; // 읽은 송장 줄들, 사람이 정한 것

  function draw() {
    const { orders } = store.data;
    const { found, asks, lonely } = place(list, orders, { today: day, chosen });
    const orderOf = id => orders.find(x => x.id === id);
    const line = ([id, track]) => h('div.p-line', h('b', mine(nameOf(orderOf(id)))), h('span', trackText(track)), h('small', mine(itemsText(orderOf(id).items))));
    const pick = (t, id) => () => {
      chosen = { ...chosen, [t]: id };
      draw();
    };
    status.textContent = !list.length ? '' : found.length ? `${comma(found.length)}건의 주인을 찾았습니다. 맞는지 보세요.` : asks.length ? '어느 분 것인지 골라 주세요.' : '번호를 기다리는 주문 가운데 주인을 찾지 못했습니다.';
    result.replaceChildren(...[
      ...asks.slice(0, MOST).map(({ t, track, name, phones, who }) => h('div.notice', h('p', h('b', `송장 ${trackText(track)}`), ' ', mine([name, ...phones].filter(Boolean).join(' ')), h('br'), '어느 분 것인가요?'),
        h('div.p-cures', ...who.slice(0, 8).map(x => button('button.p-wide', [h('b', mine([x.name, x.phone].filter(Boolean).join(' '))), h('small', mine(x.address))], pick(t, x.id))), button('button', '여기에 없습니다', pick(t, ''))))),
      found.length > 0 && h('div.block.p-lines', head('이렇게 넣습니다', found.length), ...found.slice(0, 200).map(line)),
      lonely.length > 0 && h('p.small', `주문을 찾지 못한 번호가 ${comma(lonely.length)}개 있습니다: `, mine(lonely.slice(0, 5).map(x => [x.name, trackText(x.track)].filter(Boolean).join(' ')).join(', ')), lonely.length > 5 && ' …'),
    ].filter(Boolean));
    dock.hidden = !found.length;
    dock.replaceChildren(button('button.btn', `${comma(found.length)}건에 송장번호 넣기`, () => {
      const undo = editAll(found.map(([id, track]) => [id, { track, told: '', ...orderOf(id).sent ? {} : { sent: day } }]));
      courier && !store.data.shop.courier && putShop({ courier });
      area.stop();
      store.setDraft('tracks');
      back();
      tell(`${comma(found.length)}건에 송장번호를 넣었습니다.`, undo);
    }));
    hand.hidden = list.length > 0;
  }
  function read(text) {
    chosen = {};
    list = text.trim() ? tracksIn(text, waitingFor(store.data.orders, day)) : [];
    draw();
    if (text.trim() && !list.length) {
      status.textContent = '송장번호를 찾지 못했습니다. 이름과 번호가 함께 적힌 글을 넣어 주세요.';
    }
  }

  const picker = h('input', {
    'type': 'file',
    'accept': '.xlsx,.xls,.xlsm,.csv',
    'aria-label': '택배사에서 받은 파일 고르기',
    async onchange() {
      const [one] = picker.files;
      if (!one) {
        return;
      }
      status.textContent = '읽고 있습니다.';
      const { why, table } = await openTable(one, 'tracks');
      picker.value = '';
      chosen = {};
      list = why ? [] : tracksOf(table, 'file');
      courier = list.find(x => x.courier)?.courier ?? '';
      draw();
      status.textContent = why ?? (list.length ? status.textContent : '송장번호 칸을 찾지 못했습니다. 택배사에서 송장번호까지 나온 파일을 받아 주세요.');
    },
  });

  const open = waitingFor(store.data.orders, day).filter(x => x.sent).reverse();
  hand.append(...open.length
    ? [h('h2', `하나씩 적기 (${comma(open.length)}건)`), h('div.block', open.slice(0, MOST).map((x) => {
        const row = field([mine(x.name), h('small', mine(itemsText(x.items)))], textInput('', { inputmode: 'numeric', maxLength: MAX.track, placeholder: '송장번호' }));
        row.input.addEventListener('change', () => edit(x.id, { track: row.input.value.trim(), told: '' }));
        return row;
      })), open.length > MOST ? h('p.small', `새것부터 ${MOST}건만 보입니다.`) : '']
    : [h('p.small', '보낸 주문 가운데 번호가 없는 것이 없습니다.')]);

  const view = screen('송장번호 넣기', '',
    h('p.say', '이름과 번호가 함께 적힌 글이나, 택배사에서 받은 파일을 넣으세요. 어느 주문의 것인지 찾아 드립니다.'),
    area.box, area.button, area.say,
    h('label.btn.line', '택배사에서 받은 엑셀 고르기', picker),
    status, result, hand,
    h('h2', '알리는 글에 넣을 것'),
    h('div.block', courierField()),
    h('div.more', button('button.link', h('b', '송장번호를 알릴 분 보기'), () => go('tell'))),
    dock);
  view.leave = area.leave;
  area.box.value && read(area.box.value);
  return view;
}
