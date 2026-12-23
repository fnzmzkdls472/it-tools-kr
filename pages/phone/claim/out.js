// 접수증 그림을 그려서 보여 주고 보낸다
import { korean, today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { fileName, save, send } from '../core/send.js';
import { button, go, h } from '../core/ui.js';
import { WIDTH, slip } from './draw.js';
import { nameOf, receiptText, slipName } from './model.js';
import { byText, copyButton, gone, link, screen } from './parts.js';
import { imagesOf } from './photos.js';
import { edit, store, ticketOf } from './state.js';

// photos(): 넣을 사진들을 여는 약속. 그림은 접수증에 나오는 것이 달라졌을 때만 다시 그린다
export function slipPapers(ticket, shop, photos) {
  const shown = { ...ticket, spot: '', sent: '', ready: '', told: '', warned: '', out: '' };
  return papers(JSON.stringify(['slip', shown, shop]), WIDTH, async p => slip(p, ticket, shop, await photos()), `${nameOf(ticket)} ${slipName(shop)}`);
}
export const zoom = zoomer(screen);

export function sheet({ id }) {
  const ticket = ticketOf(id);
  if (!ticket) {
    return gone();
  }
  const { shop } = store.data;
  const paper = slipName(shop);
  const picture = slipPapers(ticket, shop, () => imagesOf(ticket.photos));
  return screen(`${paper} 보내기`, '',
    !shop.name && h('div.notice.tip', h('p', '가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    ticket.sent && h('p.small', `${korean(ticket.sent)}에 보냈습니다.`),
    h('p.small', '그림을 누르면 크게 보입니다. 손님과 함께 확인하고 보내세요.'),
    picture,
    copyButton('button.plain', '글로 복사하기', () => receiptText(ticket, shop), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    h('div.more', link('가게 정보', `가게 이름과 여는 시간, ${paper} 아래에 넣을 말`, () => go('shop'))),
    sending(picture, fileName(`${shop.name} ${paper} ${ticket.no} ${nameOf(ticket)}`), [
      ['button.btn', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'png'],
    ], { extra: byText(ticket, 'a.btn.line', '문자로 보내기', receiptText(ticket, shop), { sent: today() }), done: saved => !(saved && ticket.sent) && edit(id, { sent: today() }, 0) }));
}
