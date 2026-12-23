// 동의서 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { h } from '../core/ui.js';
import { store } from './state.js';

export { autoSaved, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.forms.length + store.data.docs.length > 0,
  spare: '지난 동의서',
});

// 꾹 눌러야 되는 단추. 손님이 잘못 건드려 다른 손님의 기록이 보이지 않게 한다. 자판으로 누르면 바로 된다
const HOLD = 1200; // 누르고 있어야 하는 시간. 채워지는 모양(consent.css 의 .hold)과 같다
export function holdButton(text, done) {
  let timer;
  const el = h('button.hold', { type: 'button', onclick: event => !event.detail && done() }, h('span', text));
  const stop = () => {
    clearTimeout(timer);
    el.classList.remove('on');
  };
  el.addEventListener('pointerdown', () => {
    stop();
    el.classList.add('on');
    timer = setTimeout(() => {
      stop();
      done();
    }, HOLD);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(name => el.addEventListener(name, stop));
  el.addEventListener('contextmenu', event => event.preventDefault()); // 안드로이드는 오래 누르면 메뉴를 연다
  return el;
}
