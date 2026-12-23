// 점검표가 있을 때의 첫 화면: 점검표마다 오늘 했는지, 바로 점검하는 단추
import { korean, today } from '../core/day.js';
import { timeNow } from '../core/time.js';
import { button, go, h, jump } from '../core/ui.js';
import { stateNow } from './model.js';
import { alarm, comeBack, link, mine, moveOut } from './parts.js';
import { draftName, store } from './state.js';

// 점검하는 단추. 하루 한 번인데 벌써 했으면 그것을 보인다
export function stepButton(list, look = 'button.btn') {
  const { day, run } = stateNow(store.data, list, today(), timeNow());
  return run
    ? button('button.btn.line', '오늘 점검 보기', () => go('seen', { id: run.id }))
    : button(look, store.drafts[draftName(list.id, day)] ? '이어서 점검하기' : '점검하기', () => go('check', { list: list.id }));
}

function card(list) {
  const { text, bad } = stateNow(store.data, list, today(), timeNow());
  return h('div.block.card',
    button('button.entry', [h('b', mine(list.name)), list.place && h('small', mine(list.place)), h(bad ? 'small.minus' : 'small', mine(text))], () => go('past', { id: list.id })),
    stepButton(list));
}

export function board() {
  const { data, changes, filed } = store;
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '점검표'), moveOut(), alarm(),
    data.lists.map(card),
    button('button.btn.line', '＋ 점검표 하나 더 만들기', () => go('pick')),
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('h2', '더 보기'),
    h('div.more',
      link('가게 이름', data.shop ? '점검표에 나올 이름과 작은 글씨' : '이름을 적으면 점검표에 나옵니다', () => go('shop')),
      link('종이에 뽑을 빈 표 만들기', '날짜를 넣어서, 열두 달 치까지 한 번에 뽑습니다', () => go('pick', { blank: true })),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 점검표 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()));
}
