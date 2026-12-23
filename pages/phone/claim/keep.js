// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '세탁·수리 접수증',
  some: ({ tickets }) => tickets.length > 0,
  size: ({ tickets }) => `접수증 ${tickets.length}장`,
  newest: ({ tickets }) => tickets.reduce((last, { wrote }) => (wrote > last ? wrote : last), ''),
  secret: '손님의 이름과 전화번호가 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요. 사진은 들어 있지 않습니다. 흠을 찍은 사진은 접수증 그림에 남으니, 접수증을 보낼 때 휴대폰에도 저장해 두세요.',
});
