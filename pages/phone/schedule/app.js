// 휴대폰 근무표. 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { look, month } from './more.js';
import { sheet, zoom } from './out.js';
import { worried } from './parts.js';
import { names, person } from './people.js';
import { own, shift, times } from './shifts.js';
import { store } from './state.js';

start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, names, person, times, shift, own, sheet, zoom, month, look, keep },
  paths: { sheet: '/sheet' }, // 근무표를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
});
store.watch(refresh, worried);

// 어제 열어 둔 화면을 오늘 다시 보면 이번 주로 맞춘다
let day = today();
document.addEventListener('visibilitychange', () => {
  if (day !== today()) {
    day = today();
    document.activeElement.blur();
    refresh();
  }
});
document.querySelector('[data-start]').addEventListener('click', begin);
