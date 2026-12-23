// 세부점검표 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { hasShop } from './model.js';
import { store } from './state.js';

export { chips, withChips } from '../core/chips.js';
export { autoSaved, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.sheets.length > 0 || hasShop(store.data.shop),
  spare: '오래된 점검표',
});
