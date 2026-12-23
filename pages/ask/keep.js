// 신청 확인 화면의 주소를 나에게 보내 두는 단추. 휴대폰이면 보내는 창을 열고, 안 되면 복사한다
import { button, h } from '../phone/core/ui.js';
import { copy } from '../phone/core/send.js';

export function keepLink(key, number, label) {
  const url = `${location.origin}/ask#${key}`;
  const area = h('textarea.letter', { 'hidden': true, 'readOnly': true, 'rows': 3, 'aria-label': '신청 확인 화면 주소' });
  const said = h('p.said', { role: 'status' });
  const press = button('button.btn.line', label, async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: `too-liz 신청 ${number}`, url });
        return;
      }
      catch (error) {
        if (error.name === 'AbortError') { // 보내는 창을 그냥 닫았다
          return;
        }
      }
    }
    said.textContent = await copy(url, area) ? '주소를 복사했습니다. 메모장이나 나와의 채팅에 붙여 두세요.' : '아래 주소를 꾹 눌러 복사해 주세요.';
  });
  return { press, said, area };
}
