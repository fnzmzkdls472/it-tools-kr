// 적다 만 것: 저장하지 않고 떠난 양식을 남겨 두었다가 이어 적게 한다
import { read } from '../core/money.js';
import { button, go, h, replace } from '../core/ui.js';
import { isPaid } from './model.js';
import { tell } from './parts.js';
import { store } from './state.js';

const same = (a, b) => a === b || (typeof a === 'string' && Boolean(read(a)) && read(a) === read(b)); // '19000' 과 '19,000' 은 같다

// 양식에 적은 것. 적을 때마다 name 이라는 이름으로 남겨 두고, 다시 열면 채워 준다
// plain: 아무것도 적지 않은 양식
export function draftOf(name, plain) {
  const left = store.drafts[name];
  const values = { ...plain, ...left };
  return {
    values,
    left: Boolean(left),
    // 새로 적을 때 날짜만 바꾼 것은 적은 것으로 치지 않는다. 적은 것이 있으면 날짜도 함께 남겨, 다음 날 열어도 그날 것으로 둔다
    keep() {
      const typed = Object.entries(values).filter(([key, value]) => !same(value, plain[key]) && (key !== 'day' || plain.id));
      store.setDraft(name, typed.length ? { ...Object.fromEntries(typed), day: values.day } : null);
    },
    clear: () => store.setDraft(name, null),
    leave: () => store.drafts[name] && tell('저장하지 않았습니다. 적던 것은 남겨 두었습니다.'),
  };
}

export function leftNote(draft, screenName, params) {
  return draft.left && h('p.left', '적다 만 것입니다. ', button('button', params.id ? '처음 것으로' : '비우기', () => {
    draft.clear();
    replace(screenName, params);
  }));
}

// 이 거래처에 적다 만 것들. what: 무엇인지, open(): 이어서 적으러 간다
export function unfinished(who) {
  const { drafts } = store;
  const sale = drafts[`sale ${who}`];
  const paid = drafts[`paid ${who}`];
  const changed = store.data.rows.filter(row => row.who === who && drafts[row.id]);
  return [
    sale && { what: ['납품', sale.item, sale.qty].filter(Boolean).join(' '), open: () => go('sale', { who }) },
    drafts[`again ${who}`] && { what: '\'지난번과 똑같이 적기\'', open: () => go('again', { who }) },
    paid && { what: ['받은 돈', paid.got].filter(Boolean).join(' '), open: () => go('paid', { who }) },
    ...changed.map(row => ({ what: `고치기: ${row.item ?? '받은 돈'}`, open: () => go(isPaid(row) ? 'paid' : 'sale', { who, id: row.id }) })),
  ].filter(Boolean);
}
