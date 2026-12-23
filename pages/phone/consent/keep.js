// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '동의서',
  some: ({ forms, docs }) => forms.length + docs.length > 0,
  size: ({ forms, docs }) => `우리 동의서 ${forms.length}가지, 받은 동의서 ${docs.length}장`,
  newest: ({ docs }) => docs.reduce((last, { day }) => (day > last ? day : last), ''),
  secret: '손님의 이름과 전화번호, 건강에 관한 답과 서명이 모두 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요.',
});
