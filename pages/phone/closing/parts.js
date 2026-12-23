// 마감 정산표 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { store } from './state.js';

export { autoSaved, copyButton, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.days.length > 0,
  spare: '지난 마감',
});
