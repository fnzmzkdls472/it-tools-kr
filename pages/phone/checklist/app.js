// 휴대폰 점검표: 점검할 것을 정해 두고, 눌러서 점검하면 한 달 표가 된다
import '../core/count.js';
import { today } from '../core/day.js';
import { go, refresh, start } from '../core/ui.js';
import { check } from './check.js';
import { edit, pick } from './edit.js';
import { begin, home } from './home.js';
import { keep } from './keep.js';
import { KINDS, TRADES } from './model.js';
import { paper, zoom } from './out.js';
import { worried } from './parts.js';
import { past } from './past.js';
import { seen } from './seen.js';
import { shop } from './shop.js';
import { store, tidy } from './state.js';

const [asked, trade] = location.hash.slice(1).split('-'); // 안내 글에서 '#vending' 이나 '#open-cafe' 처럼 붙여 보낸 것. start 가 주소에서 지우기 전에 읽는다
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, pick, edit, past, check, seen, paper, shop, keep, zoom },
  paths: { paper: '/sheet' }, // 점검표를 만든 횟수를 세려고 그림이 나오는 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
});
store.watch(refresh, worried);
tidy();
if (Object.keys(KINDS).includes(asked)) {
  go('edit', { kind: asked, trade: Object.keys(TRADES[asked] ?? {}).includes(trade) ? trade : undefined });
}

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
