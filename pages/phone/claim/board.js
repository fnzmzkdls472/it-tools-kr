// 맡고 있는 것의 목록. 오늘까지 할 것, 알릴 것, 찾으러 오실 분, 앞으로 할 것으로 나눈다
import { korean, today } from '../core/day.js';
import { button, field, go, h, jump, refresh, textInput } from '../core/ui.js';
import { RESPITE, groups, isLong, isMobile, readyText, search, slipName, stateOf } from './model.js';
import { alarm, byText, comeBack, line, link, moveOut, tell } from './parts.js';
import { edit, store } from './state.js';

const ROWS = 60; // 한 묶음에 몇 줄까지 보일지
let words = ''; // 찾던 말. 접수증을 보고 돌아와도 그대로 두고, 물건을 드리고 나면 지운다
export const forgetWords = () => (words = '');

// 오른쪽 단추: 하는 중이면 '다 됨', 다 됐으면 '알리기'
function next(ticket) {
  const { id, no } = ticket;
  const state = stateOf(ticket);
  return (state === 'doing' && button('button.act', '다 됨', () => {
    document.activeElement.blur(); // 찾는 칸에 커서가 남아 있으면 목록이 다시 그려지지 않는다
    const undo = edit(id, { ready: today() });
    refresh();
    tell(`${no}번이 다 됐습니다. 손님에게 알려 주세요.`, undo);
  }, { 'aria-label': `${no}번 다 됨` }))
  || (state === 'ready' && [
    byText(ticket, 'a.act', '알리기', readyText(ticket, store.data.shop), { told: today() }, () => setTimeout(refresh, 800)),
    // 문자를 보낼 수 없는 번호이거나 컴퓨터이면, 전화하거나 글을 복사하는 화면으로 간다
    button(isMobile(ticket.phone) ? 'button.act.on-pc' : 'button.act', '알리기', () => go('ticket', { id })),
  ]);
}
const rows = tickets => h('div.block.jobs', tickets.slice(0, ROWS).map(ticket => line(ticket, next(ticket))));
const more = tickets => tickets.length > ROWS && h('p.small', `${ROWS}개만 보입니다. 나머지는 위의 '찾기'에서 찾으세요.`);

function lists(now) {
  const { now: urgent, tell: ready, wait, later } = groups(store.data, now);
  const long = wait.filter(ticket => isLong(ticket, now)).length;
  const group = (title, tickets, note) => tickets.length > 0 && [
    h('h2.group', title, ' ', h('em', String(tickets.length))),
    note && h('p.small', note),
    rows(tickets),
    more(tickets),
  ];
  return [
    group('오늘까지 할 것', urgent),
    group('손님에게 알릴 것', ready),
    group('찾으러 오실 분', wait, long > 0 && `알린 지 ${RESPITE}일이 넘은 것이 ${long}개 있습니다. 눌러서 다시 알려 보세요.`),
    group('앞으로 할 것', later),
  ].filter(Boolean).flat();
}

export function board() {
  const now = today();
  const { data, changes, filed } = store;
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  const list = lists(now);
  const [found, all] = [h('div', { role: 'status' }), h('div', list.length ? list : h('p.say', '지금 맡고 있는 물건이 없습니다.'))];
  const input = textInput(words, { enterkeyhint: 'search', placeholder: '번호, 이름, 전화' });
  function find() {
    words = input.value;
    const tickets = search(data, words);
    all.hidden = Boolean(words.trim());
    found.replaceChildren(...!words.trim()
      ? []
      : tickets.length
        ? [rows(tickets), more(tickets)].filter(Boolean)
        : [h('p.small', '찾는 것이 없습니다.')]);
  }
  input.addEventListener('input', find);
  find();

  const past = data.tickets.filter(({ out }) => out).length;
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '맡은 물건'), moveOut(), alarm(),
    h('div.block', field('찾기', input)),
    found,
    all,
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      past > 0 && link('찾아간 것', `${past}개. 이름이나 번호는 위에서 찾습니다`, () => go('past')),
      link('가게 정보', data.shop.name ? `가게 이름과 여는 시간, ${slipName(data.shop)} 아래에 넣을 말` : `가게 이름을 적으면 ${slipName(data.shop)}에 나옵니다`, () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', button('button.btn', '＋ 물건 맡기', () => go('write'))));
}
