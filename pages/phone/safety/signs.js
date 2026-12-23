// 모인 사람이 차례로 서명하는 화면. 휴대폰을 돌려 가며 자기 이름을 누른다
import { drawing, pack, pad, tooSmall, unpack } from '../core/ink.js';
import { back, bar, button, finish, go, h, hush } from '../core/ui.js';
import { absent, dayText, present, unsigned } from './model.js';
import { gone, mine, screen } from './parts.js';
import { meetOf, setPerson } from './state.js';

const WIDTH = 200; // 서명을 이만한 너비로 줄여 둔다. 종이에는 2cm 로 나와서 이만하면 되고, 날마다 여러 사람이 서명해도 자리를 덜 쓴다
function small({ w, h: tall, strokes }) {
  const k = Math.min(1, WIDTH / w);
  return { w: Math.round(w * k), h: Math.round(tall * k), strokes: strokes.map(line => line.map(n => n * k)) };
}

// from: 어디에서 왔는지. 일지에서 왔으면 일지로 돌아가고, 방금 적은 회의이면 일지를 새로 연다
export function signs({ id, from }) {
  const meet = meetOf(id);
  if (!meet) {
    return gone();
  }
  const [here, left, away] = [present(meet), unsigned(meet).length, absent(meet)];
  return screen(['서명받기', h('small', dayText(meet.day))], '',
    h('p.say', left ? '휴대폰을 돌려 가며 자기 이름을 누르고 서명하세요.' : '온 사람이 모두 서명했습니다.'),
    h('ol.told', meet.risks.map(({ what, how }) => h('li', h('b', mine(what)), how && h('small', mine(how))))),
    h('div.names', here.map(({ name, ink }) => button(ink ? 'button.signed' : 'button', [h('b', mine(name)), ink ? drawing(unpack(ink)) : h('small', '서명하기')], () => go('sign', { id, name }), { 'aria-label': `${name} ${ink ? '서명함' : '서명하기'}` }))),
    away.length > 0 && h('p.small', '빠진 사람: ', mine(away.map(({ name }) => name).join(', '))),
    h('div.dock', h('p.small', { role: 'status' }, `${here.length}명 가운데 ${here.length - left}명이 서명했습니다.`),
      button(left ? 'button.btn.line' : 'button.btn', left ? '나중에 받기' : '일지 보기', () => (from ? back() : finish('log', { id })))));
}

// 한 사람의 서명. 쓰는 동안 화면이 손가락을 따라 움직이지 않는다
export function sign({ id, name }) {
  const meet = meetOf(id);
  const person = meet?.people.find(one => one.name === name && one.here);
  if (!person) {
    return gone();
  }
  hush(); // 앞사람의 알림이 다음 사람에게 보이지 않게
  const guide = h('p', { role: 'status' });
  const board = pad(ready);
  const old = person.ink && drawing(unpack(person.ink)); // 이미 서명했으면 그것을 보이고, 지워야 새로 쓴다
  const again = button('button.btn.line', '다시 쓰기', () => clear());
  const done = button('button.btn', '서명 넣기', () => {
    const made = board.read();
    if (!made) {
      return back();
    }
    if (tooSmall(made)) {
      return clear('너무 작게 쓰셨습니다. 더 크게 다시 써 주세요.');
    }
    setPerson(id, name, { ink: pack(small(made)) });
    back();
  });
  const place = h('div.board', guide, old || board);
  function ready() {
    const empty = !board.read();
    const kept = place.contains(old || null);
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
  old ? ready() : clear();
  return h('section.screen', bar('서명'), h('div.signing',
    h('div.what', h('p.signer', h('b', mine(name))), h('p', `${dayText(meet.day)} 작업 전 안전회의에서 오늘 할 일과 조심할 것을 들었습니다.`)),
    place,
    h('div.acts', again, done)));
}
