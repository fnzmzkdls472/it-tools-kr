// 차량 운행일지 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { h } from '../core/ui.js';
import { kmText, percent } from './model.js';
import { store } from './state.js';

export { autoSaved, copyButton, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.cars.length > 0,
  spare: '쓰지 않는 차',
});

export const unit = () => h('i.km', { 'aria-hidden': 'true' }, 'km'); // 숫자 칸 뒤에 붙는 말
// 총 주행, 업무용, 비율 세 칸
export const totals = sum => h('dl.result', [['총 주행', kmText(sum.all)], ['업무용', kmText(sum.use)], ['업무사용비율', percent(sum)]].map(([name, value]) => h('div', h('dt', name), h('dd', value))));
