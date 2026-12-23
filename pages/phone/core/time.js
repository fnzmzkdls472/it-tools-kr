// 시각. '15:00' 처럼 글자로 다룬다
import { field, h } from './ui.js';

const pad = n => String(n).padStart(2, '0');
export const timeNow = (now = new Date()) => `${pad(now.getHours())}:${pad(now.getMinutes())}`;
export const isTime = text => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text);

// '15:00' 을 ['오후', '3시'] 로
export function clockParts(time) {
  const [hour, m] = time.split(':').map(Number);
  return [hour < 12 ? '오전' : '오후', `${hour % 12 || 12}시${m ? ` ${m}분` : ''}`];
}
export const clockText = time => clockParts(time).join(' ');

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
