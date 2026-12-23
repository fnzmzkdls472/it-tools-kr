// 근무표 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { field, h } from '../core/ui.js';
import { store } from './state.js';

export { autoSaved, copyButton, doing, link, mine, whereSaved } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.people.length > 0,
  spare: '지난 근무표',
});

// '15:00' 을 '오후 3시' 로
export function clockText(time) {
  const [hour, m] = time.split(':').map(Number);
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${m ? ` ${m}분` : ''}`;
}

// 시각 칸. 브라우저마다 다르게 보여 주어서, 우리말로 적고 그 위에 투명한 시각 칸을 둔다
export function timeField(label, value, put = () => {}) {
  const input = h('input', { type: 'time', value });
  const shown = h('b', { 'aria-hidden': 'true' });
  const row = field(label, input);
  row.querySelector('.in').replaceChildren(h('div.day', shown, input));
  const show = () => shown.replaceChildren(...input.value ? [input.value.replace(/^0/, ''), h('small', ` ${clockText(input.value)}`)] : ['고르기']);
  input.addEventListener('input', () => {
    put(input.value);
    show();
  });
  input.addEventListener('click', () => { // 컴퓨터에서는 시계 그림을 눌러야만 고르는 창이 열려서 대신 열어 준다
    if (matchMedia('(pointer: fine)').matches) {
      input.showPicker?.();
    }
  });
  show();
  return row;
}
