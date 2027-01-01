// 휴대폰 안전 서류: 작업 전 안전회의(TBM) 일지와 위험성평가표. 두 쪽이 이 도구 하나를 함께 쓴다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { showMonth } from './board.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { hours, log, month, table, zoom } from './out.js';
import { worried } from './parts.js';
import { about, item, pick, risk } from './risk.js';
import { sign, signs } from './signs.js';
import { site } from './site.js';
import { store, tidy } from './state.js';
import { write } from './write.js';

const PAPER = '/sheet'; // 서류를 만든 횟수를 세려고 그림이 나오는 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, write, signs, sign, log, month, hours, risk, pick, item, about, table, site, keep, zoom },
  paths: { log: PAPER, month: PAPER, hours: PAPER, table: PAPER },
});
store.watch(refresh, worried);
tidy();

// 어제 열어 둔 화면을 오늘 다시 보면 오늘 것으로 맞춘다
let now = today();
document.addEventListener('visibilitychange', () => {
  if (now !== today()) {
    now = today();
    showMonth('');
    document.activeElement.blur();
    refresh();
  }
});
document.querySelector('[data-start]').addEventListener('click', begin);
