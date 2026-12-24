// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '택배 주문',
  some: ({ orders, shop }) => orders.length > 0 || shop.products.length > 0,
  size: ({ orders }) => `주문 ${orders.length}건`,
  newest: ({ orders }) => orders.reduce((last, { wrote }) => (wrote > last ? wrote : last), ''),
  secret: '손님의 이름과 전화번호, 주소가 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
