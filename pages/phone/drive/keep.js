// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '차량 운행일지',
  some: ({ cars }) => cars.length > 0,
  size: ({ cars, trips }) => `차 ${cars.length}대, 운행 ${trips.length}개`,
  newest: ({ trips }) => trips.reduce((last, { day }) => (day > last ? day : last), ''),
  secret: '차 번호와 다닌 곳이 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
