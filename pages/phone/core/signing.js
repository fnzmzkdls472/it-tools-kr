// 한 사람의 서명을 받는 화면. 쓰는 동안 화면이 손가락을 따라 움직이지 않는다. 무엇에 서명하는지는 모른다
import { drawing, pack, pad, tooSmall, unpack } from './ink.js';
import { back, bar, button, h, hush } from './ui.js';

const WIDTH = 200; // 서명을 이만한 너비로 줄여 둔다. 종이에는 2cm 남짓으로 나와서 이만하면 되고, 여러 번 서명해도 자리를 덜 쓴다
function small({ w, h: tall, strokes }) {
  const k = Math.min(1, WIDTH / w);
  return { w: Math.round(w * k), h: Math.round(tall * k), strokes: strokes.map(line => line.map(n => n * k)) };
}

// what: 서명판 위에 적을 것들, old: 이미 한 서명(pack 한 것. 없으면 null), put(서명): 새로 쓴 서명(pack 한 것)을 넣는 일
export function signing(what, old, put) {
  hush(); // 앞의 알림이 서명하는 사람에게 보이지 않게
  const guide = h('p', { role: 'status' });
  const board = pad(ready);
  const before = old && drawing(unpack(old)); // 이미 서명했으면 그것을 보이고, 지워야 새로 쓴다
  const again = button('button.btn.line', '다시 쓰기', () => clear());
  const done = button('button.btn', '서명 넣기', () => {
    const made = board.read();
    if (!made) {
      return back();
    }
    if (tooSmall(made)) {
      return clear('너무 작게 쓰셨습니다. 더 크게 다시 써 주세요.');
    }
    put(pack(small(made)));
    back();
  });
  const place = h('div.board', guide, before || board);
  function ready() {
    const empty = !board.read();
    const kept = place.contains(before || null);
    guide.hidden = !empty || kept;
    again.disabled = done.disabled = empty && !kept;
    done.textContent = kept ? '그대로 두기' : '서명 넣기';
  }
  function clear(wrong) {
    guide.textContent = wrong ?? '여기에 손가락으로 서명하세요';
    guide.classList.toggle('minus', Boolean(wrong));
    board.clear();
    place.replaceChildren(guide, board);
    ready();
  }
  before ? ready() : clear();
  return h('section.screen', bar('서명'), h('div.signing', h('div.what', what), place, h('div.acts', again, done)));
}
