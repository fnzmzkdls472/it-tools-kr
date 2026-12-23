// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '점검표',
  some: ({ lists }) => lists.length > 0,
  size: ({ lists, runs }) => (lists.length ? `점검표 ${lists.length}개${runs.length ? `, 점검 ${runs.length}번` : ''}` : '빈 자료'),
  newest: ({ runs }) => runs.reduce((last, { wrote }) => (wrote > last ? wrote : last), ''),
  secret: '점검한 사람의 이름이 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
