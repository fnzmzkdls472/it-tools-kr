// 모인 사람이 차례로 서명하는 화면. 휴대폰을 돌려 가며 자기 이름을 누른다
import { drawing, unpack } from '../core/ink.js';
import { signing } from '../core/signing.js';
import { back, button, finish, go, h } from '../core/ui.js';
import { absent, dayText, present, unsigned } from './model.js';
import { gone, mine, screen } from './parts.js';
import { meetOf, setPerson } from './state.js';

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

// 한 사람의 서명
export function sign({ id, name }) {
  const meet = meetOf(id);
  const person = meet?.people.find(one => one.name === name && one.here);
  if (!person) {
    return gone();
  }
  return signing([
    h('p.signer', h('b', mine(name))),
    h('p', `${dayText(meet.day)} 작업 전 안전회의에서 오늘 할 일과 조심할 것을 들었습니다.`),
  ], person.ink, ink => setPerson(id, name, { ink }));
}
