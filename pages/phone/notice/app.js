// 휴대폰 가게 안내문 만들기. 화면들을 모아 시작한다
import '../core/count.js';
import { go, refresh, start } from '../core/ui.js';
import { begin, home, pick } from './home.js';
import { keep } from './keep.js';
import { sheet, zoom } from './out.js';
import { worried } from './parts.js';
import { store } from './state.js';
import { askedFor } from './words.js';
import { write } from './write.js';

const asked = askedFor(location.hash); // 주소 끝에 적힌 것(#cctv, #seol-2, #hello-sheep). start() 가 주소에서 지우므로 먼저 읽어 둔다
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: { home, pick, write, sheet, zoom, keep },
  paths: { sheet: '/sheet' }, // 안내문을 만든 횟수를 세려고 이 화면만 주소를 바꾼다. 무엇을 만들었는지는 담지 않는다
});
store.watch(refresh, worried);

document.querySelector('[data-start]').addEventListener('click', begin);
if (asked) { // 안내 글에서 왔다. 그것을 만드는 화면에서 시작한다
  go('write', asked);
}
// 쪽 안의 본보기 그림이나 문구를 누르면 그것을 만드는 화면이 열린다. 그림이면 그 색과 글씨로 만든다
document.querySelectorAll('[data-make]').forEach(el => el.addEventListener('click', () => {
  const { make: what, color, font, scene } = el.dataset;
  go('write', { what, look: font && { ...scene ? { scene } : { color }, font } });
}));
