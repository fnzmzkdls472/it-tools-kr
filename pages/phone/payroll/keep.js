// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '급여대장',
  some: ({ people }) => people.length > 0,
  size: ({ people }) => `직원 ${people.length}명의 급여`,
  newest: () => '',
  secret: '직원의 이름과 급여, 계좌가 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
