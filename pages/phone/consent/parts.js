// 동의서 화면들이 함께 쓰는 부품
import { frame } from '../core/local.js';
import { store } from './state.js';

export { holdButton } from '../core/hold.js';
export { autoSaved, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.forms.length + store.data.docs.length > 0,
  spare: '지난 동의서',
});
