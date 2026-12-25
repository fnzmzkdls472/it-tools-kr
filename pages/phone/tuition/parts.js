// 증명서 화면들이 함께 쓰는 부품
import { korean } from '../core/day.js';
import { frame, mine } from '../core/local.js';
import { comma } from '../core/money.js';
import { go, h, refresh } from '../core/ui.js';
import { hasShop } from './model.js';
import { store } from './state.js';

export { autoSaved, beforeWriting, copyButton, doing, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.kids.length > 0 || hasShop(store.data.shop),
  spare: '이제 다니지 않는 아이들',
});
export const won = n => `${comma(n)}원`;

// 단추를 눌러 자료를 바꾼 다음 화면을 다시 그린다. 커서가 적던 칸에 남아 있으면 refresh() 가 그리지 않는다
export function redraw() {
  document.activeElement.blur();
  refresh();
}

// 증명서가 나오는 화면으로 간다. 학원 정보를 아직 적지 않았으면 그것부터 묻는다
export function make(name, params) {
  const { shop, kind } = store.data;
  hasShop(shop) && kind ? go(name, params) : go('shop', { next: [name, params] });
}

// 이름이 같은 아이가 둘이면 보호자 이름을 붙여야 누구인지 안다
export const called = ({ name, parent }, twins) => (twins.has(name) && parent ? `${name}(${parent})` : name || '이름 없음');
export const sentText = ({ sent, saved }) => (sent ? `${korean(sent)}에 ${saved ? '저장' : '보냄'}` : '');

// 목록의 한 줄에 들어갈 것: 이름과 작은 글들, 오른쪽의 금액
export function cells(name, notes, sum) {
  return [
    h('span.buyer', mine(name), ...notes.filter(Boolean).map(([look, text]) => h(look, text))),
    h('span.sums', h('b', sum)),
  ];
}
