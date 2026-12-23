// 손님이 서명하는 화면. 무엇에 서명하는지 다시 보이고, 쓰는 동안 화면이 손가락을 따라 움직이지 않는다
import { full, today } from '../core/day.js';
import { pack, pad, tooSmall } from '../core/ink.js';
import { back, bar, button, h, hush, replace } from '../core/ui.js';
import { thanks } from './guest.js';
import { byGuard, lacks, signerOf } from './model.js';
import { mine } from './parts.js';
import { addDoc, guestNow, keepGuest } from './state.js';

export function sign() {
  const now = guestNow();
  if (now?.open && now.done) {
    return thanks();
  }
  if (!now?.open || lacks(now.form, now.answers).length) { // 다 끝낸 다음이나 고친 다음에 앞으로 가기로 왔다
    back();
    return h('div');
  }
  hush();
  const { form, answers } = now;
  const guide = h('p', { role: 'status' });
  const board = pad(ready);
  const again = button('button.btn.line', '다시 쓰기', () => clear());
  const done = button('button.btn', '서명 넣기', () => {
    const made = board.read();
    if (tooSmall(made)) {
      clear('너무 작게 쓰셨습니다. 더 크게 다시 써 주세요.');
      return;
    }
    keepGuest({ done: addDoc(form, answers, pack(made)) });
    replace('thanks');
  });
  function ready() {
    const empty = !board.read();
    guide.hidden = !empty;
    again.disabled = done.disabled = empty;
  }
  function clear(wrong) {
    guide.textContent = wrong ?? '여기에 손가락으로 서명하세요';
    guide.classList.toggle('minus', Boolean(wrong));
    board.clear();
    ready();
  }
  clear();
  const { name, tie } = answers.guard;
  return h('section.screen', bar('서명'), h('div.signing',
    h('div.what',
      h('p', h('b', mine(form.title)), ` ${full(today())}`),
      h('p', byGuard(form, answers) ? ['보호자 ', mine(`${name.trim()} (${tie.trim()})`)] : mine(signerOf(answers, form))),
      h('p', h('b', mine(form.close)))),
    h('div.board', guide, board),
    h('div.acts', again, done)));
}
