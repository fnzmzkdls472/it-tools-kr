// 적은 것 보관하기
import { today } from '../core/day.js';
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '가게 안내문',
  some: ({ notes }) => notes.length > 0,
  size: ({ notes }) => `안내문 ${notes.length}장`,
  newest: ({ notes }) => notes.reduce((last, { wrote }) => (wrote && today(new Date(wrote)) > last ? today(new Date(wrote)) : last), ''),
  secret: '적어 둔 와이파이 비밀번호와 전화번호가 들어 있을 수 있습니다. 나에게만 보내세요.',
});
