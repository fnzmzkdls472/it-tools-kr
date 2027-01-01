// 휴대폰 차량 운행일지. 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { thisMonth } from './board.js';
import { car } from './car.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { sheet, zoom } from './out.js';
import { worried } from './parts.js';
import { shop } from './shop.js';
import { store } from './state.js';
import { write } from './write.js';

start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, car, write, sheet, shop, zoom, keep },
  paths: { sheet: '/sheet' }, // 서류를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
});
store.watch(refresh, worried);

// 어제 열어 둔 화면을 오늘 다시 보면 오늘 것으로 맞춘다
let now = today();
document.addEventListener('visibilitychange', () => {
  if (now !== today()) {
    now = today();
    thisMonth();
    document.activeElement.blur();
    refresh();
  }
});
document.querySelector('[data-start]').addEventListener('click', begin);
