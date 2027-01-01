// 휴대폰 월말 거래명세서. 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { go, refresh, start } from '../core/ui.js';
import { customer, info } from './customer.js';
import { home, name } from './home.js';
import { keep } from './keep.js';
import { me } from './me.js';
import { ask, sheet, zoom } from './out.js';
import { worried } from './parts.js';
import { store } from './state.js';
import { again, paid, sale } from './write.js';

start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, name, customer, info, sale, again, paid, ask, sheet, zoom, me, keep },
  paths: { sheet: '/sheet' }, // 명세서를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
});
store.watch(refresh, worried);

// 어제 열어 둔 화면을 오늘 다시 보면 달과 날짜를 오늘로 맞춘다. 적다 만 것이 있으면 그날 것으로 남는다
let day = today();
document.addEventListener('visibilitychange', () => {
  if (day !== today()) {
    day = today();
    document.activeElement.blur();
    refresh();
  }
});
document.querySelector('[data-start]').addEventListener('click', () => go('name'));
