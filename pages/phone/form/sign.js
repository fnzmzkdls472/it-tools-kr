// 손가락 서명. 화면을 넓게 쓰고, 쓰는 동안 화면이 손가락을 따라 움직이지 않는다.
import { back, button, h, hush, replace } from '../core/ui.js';
import { fill, titleOn } from './look.js';
import { gone, mine, plain, screen } from './parts.js';
import { addSign, allOf, formOf, isSigned, now, whole } from './state.js';

const SMALL = 24; // 가로세로가 모두 이보다 작으면(화면의 점) 잘못 닿은 것으로 본다

function svg(name, props) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(props).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
}

// [x, y, x, y, …] 로 적은 한 획을 잇는다. 종이에 그릴 때(paint.js)와 같은 방법으로 점 사이를 둥글린다
export function curve(line) {
  const last = line.length / 2 - 1;
  const at = i => [line[i * 2], line[i * 2 + 1]];
  let path = `M${at(0)}`;
  for (let i = 1; i < last; i++) {
    path += `Q${at(i)} ${at(i).map((n, side) => (n + at(i + 1)[side]) / 2)}`;
  }
  return `${path}L${at(last)}`;
}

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

function drawing({ w, h: tall, strokes }) {
  const view = svg('svg', { viewBox: `0 0 ${w} ${tall}`, class: 'ink' });
  view.append(...strokes.map(line => svg('path', { d: curve(line) })));
  return view;
}

// 서명판. read() 는 { w, h, strokes }, 아무것도 쓰지 않았으면 null. onDraw 는 획을 하나 쓸 때마다 부른다
export function pad(onDraw) {
  const view = svg('svg', { 'class': 'ink', 'role': 'img', 'aria-label': '서명하는 곳' });
  let size; // 첫 획을 쓸 때의 크기. 그 뒤에 휴대폰을 돌리면 그림째 줄이거나 늘려 보인다
  let strokes = [];
  let finger = null; // 쓰고 있는 손가락. 손바닥이 함께 닿아도 처음 것만 따른다
  let path;

  function clear() {
    strokes = [];
    finger = null;
    view.replaceChildren();
  }
  function add(line, { clientX, clientY }) {
    const box = view.getBoundingClientRect();
    const scale = Math.max(size.w / box.width, size.h / box.height);
    line.push(...[
      (clientX - box.left - box.width / 2) * scale + size.w / 2,
      (clientY - box.top - box.height / 2) * scale + size.h / 2,
    ].map(n => Math.round(n * 10) / 10));
  }

  view.addEventListener('pointerdown', (event) => {
    if (finger !== null) {
      return;
    }
    event.preventDefault();
    if (!strokes.length) {
      const { width, height } = view.getBoundingClientRect();
      size = { w: Math.round(width), h: Math.round(height) };
      view.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
    }
    finger = event.pointerId;
    view.setPointerCapture(finger); // 판 밖으로 나가도 이어 쓴다
    const line = [];
    add(line, event);
    line.push(line[0] + 0.5, line[1]); // 점 하나만 찍어도 보이게
    path = svg('path', { d: curve(line) });
    strokes.push(line);
    view.append(path);
  });
  view.addEventListener('pointermove', (event) => {
    if (event.pointerId !== finger) {
      return;
    }
    const line = strokes[strokes.length - 1];
    const points = event.getCoalescedEvents?.() ?? []; // 빠르게 그으면 화면을 그리는 사이에 지나간 점도 넣는다
    (points.length ? points : [event]).forEach(one => add(line, one));
    path.setAttribute('d', curve(line));
  });
  for (const end of ['pointerup', 'pointercancel']) {
    view.addEventListener(end, (event) => {
      if (event.pointerId === finger) {
        finger = null;
        onDraw();
      }
    });
  }
  // 오래된 아이폰은 touch-action 만으로는 화면이 따라 움직일 때가 있다
  view.addEventListener('touchmove', event => event.preventDefault(), { passive: false });

  return Object.assign(view, { clear, read: () => (strokes.length ? { ...size, strokes } : null) });
}

function tooSmall({ strokes }) {
  return [0, 1].every((side) => {
    const spots = strokes.flatMap(line => line.filter((_, i) => i % 2 === side));
    return Math.max(...spots) - Math.min(...spots) < SMALL;
  });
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
    const drawing = board.read();
    if (tooSmall(drawing)) {
      clear('너무 작게 쓰셨습니다. 더 크게 다시 써 주세요.');
      return;
    }
    addSign(id, name, drawing);
    replace('thanks', { id });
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
