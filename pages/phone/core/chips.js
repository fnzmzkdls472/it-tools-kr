// 전에 적은 것이나 흔한 말을 눌러서 넣는 단추들
import { mine } from './local.js';
import { button, h } from './ui.js';

// say: 단추들 앞에 둘 말(없으면 ''), list: [글, …], pick(글): 누르면 할 일. 넣을 것이 없으면 아무것도 없다
export const chips = (say, list, pick) => [say && list.length > 0 && h('p', say), ...list.map(text => button('button', mine(text), () => pick(text)))].filter(Boolean);

// 글 칸 하나와, 눌러서 넣는 단추들. list(): 지금 보일 글들. 누르면 칸의 글이 그것으로 바뀐다. took(글): 넣은 다음 할 일
export function withChips(row, say, list, took = () => {}) {
  const box = h('div.known');
  const paint = () => box.replaceChildren(...chips(say, list().filter(text => text !== row.input.value.trim()).slice(0, 4), (text) => {
    row.input.value = text;
    took(text);
    row.input.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  row.input.addEventListener('input', paint);
  paint();
  return [row, box];
}
