// 점검표 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { button, h, textInput } from '../core/ui.js';
import { readFigure } from './model.js';
import { store } from './state.js';

export { chips, withChips } from '../core/chips.js';
export { autoSaved, copyButton, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.lists.length > 0,
  spare: '지난 점검',
});

// 온도나 숫자 칸. 아이폰의 숫자판에는 빼기가 없어서 '영하' 단추를 곁에 둔다
// minus: 아무것도 적지 않았을 때 영하로 볼지. put(값): 바뀔 때마다 부른다. 비었으면 null, 숫자로 읽을 수 없으면 적은 글을 준다
export function figure(value, { minus = false, unit, label }, put) {
  let below = typeof value === 'number' ? value < 0 : minus;
  const input = textInput(String(value ?? '').replace(/^-/, ''), { 'inputmode': 'decimal', 'maxLength': 9, 'aria-label': label });
  const sign = button('button.sign', unit === '℃' ? '영하' : '−', () => {
    below = !below;
    show();
    send();
  });
  function show() {
    sign.hidden = unit !== '℃' && !below;
    sign.setAttribute('aria-pressed', String(below));
  }
  function send() {
    const text = input.value.trim();
    const n = readFigure(text);
    put(!text ? null : Number.isNaN(n) ? text : below && n > 0 ? -n : n);
  }
  input.addEventListener('input', () => {
    if (/^\s*[-−–—]/.test(input.value)) { // 자판에 빼기가 있는 휴대폰
      input.value = input.value.replace(/^\s*[-−–—]\s*/, '');
      below = true;
      show();
    }
    send();
  });
  show();
  return Object.assign(h('span.degree', sign, h('span.pit', input), unit && h('i', unit)), { input });
}
