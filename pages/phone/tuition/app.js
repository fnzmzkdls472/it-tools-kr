// 휴대폰 '교육비납입증명서': 명단을 넣으면 아이마다 한 장씩 법에 나온 서식으로 나온다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { all } from './all.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { kid } from './kid.js';
import { worried } from './parts.js';
import { paste } from './paste.js';
import { blank, sheet, zoom } from './sheet.js';
import { shop, sign } from './shop.js';
import { store } from './state.js';
import { letters } from './tell.js';

const PAPER = '/sheet'; // 서류를 만든 횟수를 세려고 증명서가 나오는 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, paste, kid, sheet, all, shop, sign, letters, blank, keep, zoom },
  paths: { sheet: PAPER, all: PAPER, blank: PAPER },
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
