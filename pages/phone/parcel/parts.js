// 택배 주문 화면들이 함께 쓰는 부품
import { frame, mine } from '../core/local.js';
import { comma } from '../core/money.js';
import { canShare, isIPhone, save, send } from '../core/send.js';
import { button, go, h, refresh } from '../core/ui.js';
import { fromText, isFar, isUnsure, itemText, itemsText, nameOf, reasons, trackText } from './model.js';
import { store } from './state.js';
import { long, short } from './why.js';

export { autoSaved, beforeWriting, copyButton, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.orders.length > 0,
  spare: '보낸 주문',
});

// 단추를 눌러 자료를 바꾼 다음 화면을 다시 그린다. 커서가 적던 칸에 남아 있으면 refresh() 가 그리지 않는다
export function redraw() {
  document.activeElement.blur();
  refresh();
}

// 파일을 보내거나 저장한 다음에 하는 말
export const TOLD = {
  sent: '보낼 곳을 고르셨으면 다 된 것입니다.',
  kept: '‘파일에 저장’을 고르셨으면 파일 앱에 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '앱 안에서 열린 화면이라 파일을 받을 수 없습니다. 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
};
// 만들어 둔 파일을 보내거나 저장하는 단추. 누른 자리에서 바로 보내야 공유창이 열린다
export function handing(file) {
  const said = h('p.small', { role: 'status' });
  const act = way => async () => {
    said.textContent = TOLD[await way([file])] ?? '';
  };
  return [
    canShare([file])
      ? h('div.acts', button('button.btn', '보내기', act(send)), button('button.btn.line', isIPhone() ? '파일에 저장' : '휴대폰에 저장', act(save)))
      : button('button.btn', '엑셀 받기', act(save)),
    said,
  ];
}

// 살펴볼 까닭을 짧은 말로. 셋이 넘으면 둘만 적고 나머지는 수로 적는다
export function tags(order) {
  const words = [...new Set(reasons(order).map(short))];
  const most = words.length > 3 ? 2 : 3;
  return [...words.slice(0, most).map(text => h('em.p-red', text)), words.length > most && h('em.p-red', `그 밖에 ${words.length - most}`)];
}
function marks(order) {
  const { phone, address, from, sent, track, told } = order;
  return [
    ...isUnsure(order) ? tags(order) : [!phone && h('em.p-red', '전화 없음'), !address && h('em.p-red', '주소 없음')],
    isFar(order) && h('em', '제주·울릉'),
    fromText(from) && h('em', '선물'),
    sent && h(track ? 'em.p-track' : 'em', track ? trackText(track) : '송장번호 없음'),
    sent && track && !told && h('em.p-red', '알리기 전'),
  ].filter(Boolean);
}

// 목록의 한 줄: 이름, 상품, 주소, 그리고 눈여겨볼 말. 새 주문을 미리 보일 때는 누를 수 없다(onclick 이 없다)
export function row(order, onclick) {
  return h(onclick ? 'button.p-line' : 'div.p-line', onclick ? { type: 'button', onclick } : {},
    h('b', mine(nameOf(order))),
    h('span', mine(order.items.length ? itemsText(order.items) : '상품 없음')),
    h('small', mine(order.address || '주소 없음')),
    h('span.p-tags', ...marks(order)));
}
export const line = order => row(order, () => go('order', { id: order.id }));
// 줄들 위에 두는 머리
export const head = (text, count, small) => h('p.p-head', h('b', text), h('em', `${comma(count)}건`), small && h('small', small));

// 읽은 주문 하나를 칸마다 나누어 보인다. 살펴볼 까닭도 함께 적는다
export function card(order) {
  const { name, phone, phone2, zip, address, items, note, from, payer } = order;
  const facts = [
    ['받는 분', name],
    ['전화', [phone, phone2].filter(Boolean).join(', ')],
    ['주소', [zip && `(${zip})`, address].filter(Boolean).join(' ')],
    ['상품', items.map(itemText).join('\n')],
    note && ['메시지', note],
    fromText(from) && ['보내는 분', fromText(from)],
    payer && ['입금', payer],
  ].filter(Boolean);
  const why = reasons(order);
  return h('div.block.p-card',
    h('dl.facts', facts.flatMap(([what, text]) => [h('dt', what), h('dd', text ? mine(text) : h('em.p-red', '없음'))])),
    why.length > 0 && h('ul.p-why', why.map(x => h('li', long(x, order)))));
}
