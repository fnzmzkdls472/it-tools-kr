// 휴대폰 '안전시설등 세부점검표': 하나씩 보면서 누르면 법에 나온 양식이 채워진다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { check } from './check.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { worried } from './parts.js';
import { remind } from './remind.js';
import { blank, sheet, sign, zoom } from './sheet.js';
import { shop } from './shop.js';
import { store, tidy } from './state.js';

const PAPER = '/sheet'; // 서류를 만든 횟수를 세려고 그림이 나오는 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, shop, check, sheet, sign, blank, remind, keep, zoom },
  paths: { sheet: PAPER, blank: PAPER },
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
