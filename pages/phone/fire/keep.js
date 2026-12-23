// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { hasShop } from './model.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '세부점검표',
  some: ({ sheets, shop }) => sheets.length > 0 || hasShop(shop),
  size: ({ sheets, shop }) => (sheets.length ? `점검표 ${sheets.length}장` : hasShop(shop) ? '가게 정보' : '빈 자료'),
  newest: ({ sheets }) => sheets.reduce((last, { day }) => (day > last ? day : last), ''),
  secret: '점검한 사람의 이름과 서명이 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
