// 휴대폰 동의서. 화면들을 모아 시작한다
import '../core/count.js';
import { go, refresh, start } from '../core/ui.js';
import { form, setup } from './form.js';
import { guest, resting, thanks } from './guest.js';
import { begin, choose, home, which } from './home.js';
import { item, sorts } from './item.js';
import { keep } from './keep.js';
import { KINDS } from './kinds.js';
import { blank, sheet, zoom } from './out.js';
import { worried } from './parts.js';
import { shop } from './shop.js';
import { sign } from './sign.js';
import { addForm, guestNow, store } from './state.js';

const asked = location.hash.slice(1); // 주소 끝에 적힌 것(#pet). start() 가 주소에서 지우므로 먼저 읽어 둔다
const GUEST = { guest, sign, thanks: () => (guestNow()?.done ? thanks() : guest()) }; // 손님이 보는 화면

// 손님이 적는 동안에는 어느 화면으로 가도 가게의 기록 대신 '이어서 적기' 만 보인다
function shut(name, show) {
  return (params) => {
    const held = Boolean(guestNow()?.open);
    document.documentElement.classList.toggle('held', held);
    return held && !GUEST[name] ? resting() : show(params);
  };
}
start({
  root: document.getElementById('app'),
  first: 'home',
  screens: Object.fromEntries(Object.entries({ home, kinds: choose, which, form, setup, item, sorts, shop, sheet, blank, zoom, keep, ...GUEST }).map(([name, show]) => [name, shut(name, show)])),
  paths: { sheet: '/sheet', blank: '/sheet' }, // 동의서를 받거나 뽑은 횟수를 세려고 이 화면들만 주소를 바꾼다. 누구의 것인지는 담지 않는다
});
store.watch(refresh, worried);

// 그 동의서가 이미 있으면 그것을, 없으면 새로 만들어 연다
function open(kind) {
  const old = store.data.forms.find(one => one.kind === kind);
  go('form', { id: old?.id ?? addForm(kind) });
}
document.querySelector('[data-start]').addEventListener('click', begin);
if (Object.keys(KINDS).includes(asked) && !guestNow()?.open) { // 안내 글에서 왔다
  open(asked);
}
document.querySelectorAll('[data-kind]').forEach(el => el.addEventListener('click', () => open(el.dataset.kind)));
