// 안내문 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { button, go, h } from '../core/ui.js';
import { ICONS } from './icons.js';
import { GROUPS, WHATS } from './model.js';
import { store } from './state.js';

export { copyButton, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.notes.length > 0,
  spare: '지난 안내문',
});

// 선 그림 하나. 색은 둘레의 글자색을 따른다
export function sign(name) {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);
  const [svg, path] = [make('svg'), make('path')];
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', ICONS[name] ?? '');
  svg.append(path);
  return svg;
}
export const signOf = what => sign(WHATS[what].sign ?? WHATS[what].icon);

// 무엇을 만들지 고르는 단추들. steps: 다 만들면 접을 화면 수
export function tiles(steps = 1) {
  return GROUPS.flatMap(([name, keys]) => [
    h('h2', name),
    h('div.tiles', keys.map(what => button('button', [signOf(what), h('b', WHATS[what].name)], () => go('write', { what, steps })))),
  ]);
}
