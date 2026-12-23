// 접수증 화면들이 함께 쓰는 부품
import { full, today } from '../core/day.js';
import { frame, mine } from '../core/local.js';
import { comma } from '../core/money.js';
import { button, choice, go, h } from '../core/ui.js';
import { TRADES, dayWord, daysFrom, isMobile, itemText, itemsText, nameOf, stateOf } from './model.js';
import { edit, store } from './state.js';

export { autoSaved, copyButton, doing, link, mine, whereSaved } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.tickets.length > 0,
  spare: '지난 접수증',
});
export const won = n => `${comma(n)}원`;
export const itemWords = items => items.flatMap((item, i) => [i ? ' ' : '', h('i.piece', mine(`${itemText(item)}${i < items.length - 1 ? ',' : ''}`))]);

// 무슨 가게인지 고르는 칸. 넷을 둘씩 놓는다
export function shopChoice(value, pick) {
  const row = choice('무슨 가게', Object.entries(TRADES).map(([key, { name }]) => [key, name]), value || undefined, pick);
  row.classList.add('trades');
  return row;
}

// 언제까지인지, 어디까지 왔는지 한마디로
export function whenWord(ticket, now = today()) {
  const { due, told, out } = ticket;
  return {
    out: () => (daysFrom(out, now) > 30 ? `${full(out)}에 찾아감` : `${dayWord(out, now)} 찾아감`),
    told: () => (daysFrom(told, now) ? `알린 지 ${daysFrom(told, now)}일` : '오늘 알림'),
    ready: () => '다 됨',
    doing: () => (due ? `${dayWord(due, now)}${due < now ? ' 찾는 날이었음' : ''}` : '찾는 날 없음'),
  }[stateOf(ticket)]();
}

// 문자 앱을 여는 단추. 글을 담아 둔다. 누르면 보낸 것으로 적는다(values). 휴대폰 번호가 아니면 없다
export function byText(ticket, look, text, words, values, after = () => {}) {
  return isMobile(ticket.phone) && h(`${look}.on-phone`, {
    href: `sms:${ticket.phone.replace(/\D/g, '')}?&body=${encodeURIComponent(words)}`,
    onclick() {
      edit(ticket.id, values, 0);
      after();
    },
  }, text);
}

// 목록의 한 줄. 누르면 접수증이 열린다. side 는 오른쪽에 둘 다음 일
export function line(ticket, side) {
  const when = whenWord(ticket);
  return h(`div.job${ticket.out ? '.past' : ''}`,
    button('button', [
      h('b.tag', ticket.no),
      h('span.whose', h('b', mine(nameOf(ticket))), h('small', itemWords(ticket.items)), h('small.stage', [when, ticket.spot && mine(ticket.spot)].filter(Boolean).flatMap((word, i) => (i ? [', ', word] : [word])))),
    ], () => go('ticket', { id: ticket.id }), { 'aria-label': [`${ticket.no}번`, nameOf(ticket), itemsText(ticket.items), when, ticket.spot].filter(Boolean).join(', ') }),
    side);
}
