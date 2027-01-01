// 휴대폰 세탁·수리 접수증(맡은 물건 접수증). 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { past, shop } from './look.js';
import { sheet, zoom } from './out.js';
import { worried } from './parts.js';
import { store, tidy } from './state.js';
import { photo, ticket } from './ticket.js';
import { write } from './write.js';

start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, write, ticket, photo, past, shop, sheet, zoom, keep },
  paths: { sheet: '/sheet' }, // 접수증을 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
});
store.watch(refresh, worried);
tidy();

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
