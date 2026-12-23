// 적은 것 보관하기
import { keeper } from '../core/keep.js';
import { screen, tell } from './parts.js';
import { store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '안전 서류',
  some: ({ meets, sheets }) => meets.length + sheets.length > 0,
  size: ({ meets, sheets }) => [meets.length > 0 && `안전회의 ${meets.length}번`, sheets.length > 0 && `위험성평가표 ${sheets.length}장`].filter(Boolean).join(', ') || '빈 자료',
  newest: ({ meets, sheets }) => [...meets, ...sheets].reduce((last, { wrote }) => (wrote > last ? wrote : last), ''),
  secret: '직원의 이름과 서명이 들어 있습니다. 나에게만 보내고, 다른 사람에게 보내지 마세요. 회의에서 찍은 사진은 들어 있지 않습니다. 사진까지 남기려면 달마다 일지를 PDF로 보관하세요.',
});
