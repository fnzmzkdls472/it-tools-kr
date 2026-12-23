// 근무표 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { store } from './state.js';

export { autoSaved, copyButton, doing, link, mine, whereSaved } from '../core/local.js';
export { clockText, timeField } from '../core/time.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.people.length > 0,
  spare: '지난 근무표',
});
