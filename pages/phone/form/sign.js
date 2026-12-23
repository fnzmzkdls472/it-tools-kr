// 손가락 서명. 화면을 넓게 쓰고, 쓰는 동안 화면이 손가락을 따라 움직이지 않는다.
import { drawing, pad, tooSmall } from '../core/ink.js';
import { back, button, h, hush, replace } from '../core/ui.js';
import { signedByGuest } from './guest.js';
import { fill, titleOn } from './look.js';
import { gone, mine, plain, screen } from './parts.js';
import { addSign, allOf, formOf, held, isSigned, now, whole } from './state.js';

// 적는 화면에 있는 서명 칸. 서명이 있으면 작게 보이고, 없으면 서류로 가는 단추를 둔다. 무엇에 서명하는지 보고 나서 서명하게, 서명은 서류 화면에서만 받는다
export function signRow(field, receive) {
  const { label, name, hint = '서명을 받은 뒤에 내용을 고치면 서명이 지워집니다.' } = field;
  const ask = button('button.btn.line', '서류 보고 서명 받기', receive);
  const note = h('p.hint', { role: 'status' }, hint);
  const row = h('div.signs');
  row.update = ({ [name]: value }) => row.replaceChildren(h('p.label', label), ...(value
    ? [drawing(value), h('p.hint', fill(`{${name}}`, { [name]: field }, { [name]: value }))]
    : [ask, note]));
  row.say = (words, wrong = false) => {
    note.textContent = words;
    row.classList.toggle('wrong', wrong);
    if (wrong) {
      ask.focus();
    }
  };
  return row;
}

// 무엇에 서명하는지: 서류의 제목과 날짜, 이름, 금액, 줄을 적은 첫 표의 첫 줄, 확인하는 글(say)
function subject(form, { say = '' }, all) {
  const words = text => fill(text, form.map, all).trim();
  const { name, cols } = form.fields.find(({ name, type, fixed }) => type === 'rows' && !fixed && all[name].length) ?? {};
  const [first, ...more] = all[name] ?? [];
  const work = first && fill(`{${cols[0].name}}`, { [cols[0].name]: cols[0] }, first);
  return h('div.what',
    h('p', !form.kind && [h('b', mine(titleOn(form, all))), ' '], mine(form.list.map(words).filter(Boolean).join(', '))),
    work && h('p', mine(work), more.length > 0 && ` 외 ${more.length}건`),
    say && h('p', h('b', mine(words(say)))));
}

// 서명하는 화면. name 은 서명 칸의 이름
export function sign({ id, name }) {
  const values = whole(id);
  if (!values) {
    return gone();
  }
  if (values[name]) { // 서명하고 나서 앞으로 가기로 다시 왔다
    back();
    return h('div');
  }
  hush();
  const form = formOf(now.keep.docs.get(id));
  const guide = h('p', { role: 'status' });
  const board = pad(ready);
  const again = button('button.btn.line', '다시 쓰기', () => clear());
  const done = button('button.btn', '서명 넣기', () => {
    const made = board.read();
    if (tooSmall(made)) {
      clear('너무 작게 쓰셨습니다. 더 크게 다시 써 주세요.');
      return;
    }
    addSign(id, name, made);
    held() ? signedByGuest() : replace('thanks', { id });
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
  return screen(form.map[name].label, h('div.signing',
    subject(form, form.map[name], allOf(id)),
    h('div.board', guide, board),
    h('div.acts', again, done)));
}

// 서명을 받은 다음. 휴대폰이 아직 고객의 손에 있어서, 다른 서류로 가거나 지우는 단추를 두지 않는다
export function thanks({ id }) {
  const doc = now.keep.docs.get(id);
  if (!doc || !isSigned(doc)) { // 서명을 지우고 나서 앞으로 가기로 다시 왔다
    back();
    return h('div');
  }
  return plain(
    h('h1', { tabIndex: -1 }, '서명을 받았습니다'),
    h('p.say', '휴대폰을 돌려주세요.'),
    h('p', button('button.btn.look', '서류 보기', () => back())));
}
