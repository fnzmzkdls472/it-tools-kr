// 손님에게 보낼 접수증. 흠과 사진까지 한 장에 넣는다
import { korean } from '../core/day.js';
import { comma } from '../core/money.js';
import { INNER, PAD, slipPage } from '../core/slip.js';
import { BLUE, INK, LINE, SUB, WASH, YELLOW, kept } from '../core/stack.js';
import { amount, bill, dayText, dueText, flawText, rulesOf, slipName, sumsOf, tradeOf } from './model.js';

export { WIDTH } from '../core/slip.js';
const PAGE = 'https://too-liz.com/phone/claim-ticket';
const TALL = 78; // 사진 한 장이 차지할 수 있는 높이(mm)

// p 는 글자 너비를 재는 데만 쓴다. photos 는 연 사진들. 돌려주는 것은 { height, draw(붓) }
export function slip(p, ticket, shop, photos = []) {
  const { gap, page, text, note, table, sums, foot, done } = slipPage(p);

  shop.name && text(shop.name, { size: 14, bold: true }, 0.5);
  page.put(14, (brush, y) => {
    brush.text(tradeOf(shop).paper, PAD, y, INNER - 34, 11, { size: 23, min: 12, bold: true, color: BLUE, pad: 0 });
    brush.box(PAD + INNER - 34, y, 34, 11, { fill: BLUE });
    brush.text(`${ticket.no}번`, PAD + INNER - 34, y, 34, 11, { size: 19, min: 9, bold: true, color: '#fff', align: 'center', pad: 1.5 });
  });
  note('찾으실 날', ticket.due ? kept(dayText(ticket.due)) : dueText(ticket), { fill: YELLOW, size: ticket.due ? 19 : 14, bold: true });
  (ticket.name || ticket.phone) && note('맡기신 분', [ticket.name && `${ticket.name} 님`, kept(ticket.phone)].filter(Boolean).join('  '), { size: 14, bold: true });

  table('맡은 것', ticket.items.map(one => [one.name, `${comma(one.qty)}개`, one.price === null ? '' : comma(amount(one)), one.work]), bill(ticket).priced);
  sums(sumsOf(ticket));
  gap(4);

  const flaw = flawText(ticket);
  flaw && note('맡기실 때 살펴본 것', flaw, { bold: true });
  // 사진은 둘씩 나란히. 한 장이면 넓게 쓴다
  for (let i = 0; i < photos.length; i += 2) {
    const pair = photos.slice(i, i + 2);
    const alone = photos.length === 1;
    const width = alone ? INNER : (INNER - 3) / 2;
    const height = Math.min(alone ? TALL : TALL / 1.4, Math.max(...pair.map(img => width * img.height / img.width)));
    page.put(height + 3, (brush, y) => pair.forEach((img, n) => {
      const x = PAD + n * (width + 3);
      brush.box(x, y, width, height, { fill: WASH, line: LINE });
      brush.image(img, x, y, width, height);
    }));
  }
  ticket.worth && note('산 값과 산 때', ticket.worth);
  ticket.memo && note('부탁하신 말', ticket.memo);
  const rules = rulesOf(shop);
  rules && text(rules, { size: 10.5, color: SUB }, 2);
  shop.hours && text(shop.hours, { size: 11.5, color: INK }, 0.5);
  shop.place && text(shop.place, { size: 11.5, color: INK }, 0.5);
  shop.phone && text(`문의 ${shop.phone}`, { size: 12, bold: true }, 1);
  foot(`${korean(ticket.day)}에 맡음`, shop.foot && `too-liz.com에서 만든 ${slipName(shop)}입니다`, PAGE);
  return done();
}
