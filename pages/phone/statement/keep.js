// 적은 것 보관하기. 지운 거래처를 되살리는 줄이 함께 있다
import { keeper } from '../core/keep.js';
import { refresh } from '../core/ui.js';
import { screen, tell } from './parts.js';
import { reviveCustomer, store } from './state.js';

export const keep = keeper({
  store,
  screen,
  tell,
  name: '거래명세서',
  some: ({ customers, me }) => customers.length > 0 || me.name !== '',
  size: ({ customers, rows }) => `거래처 ${customers.length}곳, 적은 것 ${rows.length}줄`,
  newest: ({ rows }) => rows.reduce((a, row) => (row.day > a ? row.day : a), ''),
  secret: '모든 거래처의 이름과 금액이 들어 있습니다. 거래처에 보내지 마세요.',
  revive: ({ customer: { name }, rows }, when, at) => [`${name} 되살리기`, `${when}에 지웠습니다. 적은 것 ${rows.length}줄도 되살립니다`, () => {
    reviveCustomer(at);
    tell(`${name} 되살렸습니다.`);
    refresh();
  }],
});
