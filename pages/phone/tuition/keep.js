// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '교육비납입증명서',
  some: ({ kids, shop }) => kids.length > 0 || shop.name !== '',
  size: ({ kids }) => `아이 ${kids.length}명`,
  newest: ({ kids }) => kids.flatMap(kid => Object.values(kid.years).map(x => x.sent)).reduce((a, b) => (b > a ? b : a), ''),
  secret: '아이들의 이름과 수강료가 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
