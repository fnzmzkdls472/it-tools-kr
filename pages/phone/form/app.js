// 양식 하나의 화면들을 모아 시작한다
import '../core/count.js';
import { today } from '../core/day.js';
import { button, go, h, refresh, start } from '../core/ui.js';
import { backup } from './backup.js';
import { before, guarded, guest, read } from './guest.js';
import { home } from './home.js';
import { line } from './line.js';
import { empty, sheet, zoom } from './out.js';
import { plain, screen } from './parts.js';
import { sign, thanks } from './sign.js';
import { asks, forget, hold, newId, now } from './state.js';
import { company } from './us.js';
import { write } from './write.js';

const root = document.getElementById('app');

// 새로 고치거나 뒤로 와서 사진을 아직 꺼내지 않은 서류면, 꺼낸 다음에 보인다
function opened(view) {
  return (params) => {
    const { keep } = now;
    if (!keep.docs.has(params.id) || keep.isOpen(params.id)) {
      return view(params);
    }
    const wait = plain();
    keep.open(params.id).then(refresh, () => wait.replaceWith(screen('서류를 열지 못했습니다',
      h('p.say', '이 휴대폰에 저장해 둔 사진을 꺼내지 못했습니다. 다시 열어도 안 되면 창을 모두 닫았다가 여세요.'),
      button('button.btn', '다시 열기', refresh))));
    return wait;
  };
}

// 적는 화면. 닫힌 양식이면 적던 화면에 머물러 있었어도 목록을 보인다
const writing = view => params => (now.closed ? home() : view(params));

// options: { def, form, keep, url, closed }. 무엇인지는 state.js 의 now 에 적혀 있다
// key 는 잠근 양식의 열쇠, paths 는 주소가 달라야 하는 화면
export function run({ key, paths, ...options }) {
  Object.assign(now, options);
  const own = Object.values(paths ?? {}).some(path => location.pathname.endsWith(path));
  const at = history.state;
  if (own && at?.screen && (!paths[at.screen] || asks(at.params.id))) { // 종이에서 다른 화면으로 갔거나 우리 정보를 적던 중이면 주소만 제자리로 돌려, 새로 고쳐도 그 화면이 나오게 한다
    history.replaceState(at, '', now.url);
  }
  const screens = {
    home,
    write: writing(opened(write)),
    line: writing(opened(line)),
    before: writing(opened(before)),
    guest: opened(guest),
    read: opened(read),
    sign: writing(opened(sign)),
    thanks: opened(thanks),
    sheet: opened(sheet),
    zoom,
    empty: writing(empty),
    company: writing(company),
    backup,
  };
  now.closed && hold();
  start({ root, first: 'home', screens: guarded(screens), paths });
  if (key) { // start 가 지운 열쇠를 되돌려 놓는다. 홈 화면에 추가한 것은 저장하는 곳이 따로라서 주소에 열쇠가 있어야 열린다
    history.replaceState(history.state, '', `#${key}`);
  }
  document.querySelector('[data-start]')?.addEventListener('click', () => go('write', { id: newId(), like: '' }));

  now.keep.watch(() => {
    now.turn++;
    document.activeElement.blur(); // 적던 칸에 커서가 있으면 다시 그려지지 않아, 옛 글 위에 이어 적게 된다
    refresh();
  });
  let day = today();
  document.addEventListener('visibilitychange', () => { // 어제 열어 둔 빈 서류를 오늘 다시 보면 오늘 날짜로 시작한다
    if (day !== today()) {
      day = today();
      forget();
      document.activeElement.blur();
      refresh();
    }
  });
}
