// 화면을 가득 쓰는 창. close 에 준 것을 돌려주며 닫힌다. Escape 를 누르면 null 이다
import { button, h } from '../phone/core/ui.js';

// draw(close) → { title: 제목 글, label: 화면을 읽어 주는 기계에 알릴 글, see: 가운데, acts: 아래 단추 자리 }
export async function full(draw) {
  let close;
  const answer = new Promise((resolve) => {
    close = resolve;
  });
  const { title, label, see, acts } = draw(close);
  const head = h('h2', { tabIndex: -1 }, title);
  const view = h('div.mask', { 'role': 'dialog', 'aria-modal': 'true', 'aria-label': label }, h('div.mask-top', head, button('button.quit', '그만두기', () => close(null))), see, acts);
  const before = document.activeElement;
  const html = document.documentElement;
  const onKey = event => event.key === 'Escape' && close(null);
  document.addEventListener('keydown', onKey);
  html.classList.add('masking');
  document.body.append(view);
  head.focus();
  try {
    return await answer;
  }
  finally {
    document.removeEventListener('keydown', onKey);
    html.classList.remove('masking');
    view.remove();
    before?.focus?.({ preventScroll: true });
  }
}
