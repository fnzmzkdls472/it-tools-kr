// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '마감 정산표',
  some: ({ days }) => days.length > 0,
  size: ({ days }) => `마감 ${days.length}번`,
  newest: ({ days }) => days.reduce((last, { day }) => (day > last ? day : last), ''),
  secret: '가게 매출이 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
