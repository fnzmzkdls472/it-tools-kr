// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { weekOf, working } from './model.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '근무표',
  some: ({ people }) => people.length > 0,
  size: data => `직원 ${working(data).length}명, 근무표 ${new Set(Object.keys(data.days).map(day => weekOf(day, data.first))).size}장`,
  newest: () => '', // 근무표는 앞날을 적는 것이라, 마지막으로 적은 날을 말하면 헷갈린다
  secret: '함께 일하는 사람의 이름과 시간이 모두 들어 있습니다. 단체방에는 그림으로 보내세요.',
});
