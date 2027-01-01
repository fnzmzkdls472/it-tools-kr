// 휴대폰 급여대장. 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { refresh, start } from '../core/ui.js';
import { keyIn } from '../../shelf/seal.js';
import { all } from './all.js';
import { add } from './board.js';
import { book } from './book.js';
import { clock } from './clock.js';
import { bring } from './come.js';
import { unlockFrom } from './gate.js';
import { home } from './home.js';
import { keep } from './keep.js';
import { open } from './open.js';
import { worried } from './parts.js';
import { pay } from './pay.js';
import { person } from './person.js';
import { plan } from './plan.js';
import { quit } from './quit.js';
import { report, reports } from './report.js';
import { settle } from './settle.js';
import { shop } from './shop.js';
import { slip, zoom } from './slip.js';
import { store } from './state.js';
import { who } from './who.js';
import { yearend } from './yearend.js';

const from = location.hash.slice(1); // 어디에서 넘어왔는지. 시작하면 주소창에서는 사라진다
const key = keyIn(`/get/${from}`); // 산 분이 받은 주소에서 왔다
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, person, who, quit, settle, yearend, plan: plan.view, hours: clock.view, sheet: slip, zoom, all, pay, book, reports, report, shop, keep, open },
  paths: { sheet: '/sheet' }, // 명세서를 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 누구의 것인지는 담지 않는다
});
store.watch(refresh, worried);
key && unlockFrom(key);
from === 'calc' && bring(); // 알바 급여 계산기에서 왔다
plan.from(from); // 휴대폰 근무표에서 왔다
clock.from(from); // 출퇴근 기록을 세고 왔다

// 어제 열어 둔 화면을 오늘 다시 보면 오늘 것으로 맞춘다
let now = today();
document.addEventListener('visibilitychange', () => {
  if (now !== today()) {
    now = today();
    document.activeElement.blur();
    refresh();
  }
});
document.querySelector('[data-start]').addEventListener('click', add);
