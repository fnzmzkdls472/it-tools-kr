// 택배 주문 모으기. 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { order } from './order.js';
import { worried } from './parts.js';
import { paste } from './paste.js';
import { sheet } from './send.js';
import { sent } from './sent.js';
import { ask, shop } from './shop.js';
import { store } from './state.js';
import { tellAll } from './tell.js';
import { tracks } from './tracks.js';

start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, paste, order, sheet, sent, tracks, tell: tellAll, shop, ask, keep },
  paths: { sheet: '/sheet' }, // 택배로 보낸 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 보냈는지는 담지 않는다
});
store.watch(refresh, worried);

// 어제 열어 둔 화면을 오늘 다시 보면 오늘 것으로 맞춘다
let now = today();
document.addEventListener('visibilitychange', () => {
  if (now !== today()) {
    now = today();
    document.activeElement.blur();
    refresh();
  }
});
document.querySelector('[data-start]').addEventListener('click', begin);
