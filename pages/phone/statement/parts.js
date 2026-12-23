// 거래명세서 화면들이 함께 쓰는 부품
import { korean, moveMonth, parts } from '../core/day.js';
import { frame } from '../core/local.js';
import { comma } from '../core/money.js';
import { button, field, h, longInput, refresh, textInput } from '../core/ui.js';
import { MAX, period } from './model.js';
import { month, setMonth, store, thisMonth } from './state.js';

export { autoSaved, copyButton, doing, link, mine, whereSaved } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, nameField: ask, moveOut, comeBack } = frame({
  store,
  used: () => store.data.customers.length > 0,
  spare: '쓰지 않는 거래처',
});
export const won = n => `${comma(n)}원`;

// 이번 달이면 '이번 달', 아니면 '11월'
export const monthWord = (when = month()) => (when === thisMonth() ? '이번 달' : `${parts(when)[1]}월`);

export function dueWord(due, when = month()) {
  if (due < 0) {
    return '더 받은 돈';
  }
  return when === thisMonth() ? '지금 받을 돈' : `${parts(when)[1]}월까지 받을 돈`;
}

export function monthNav() {
  const [y, m] = parts(month());
  const { from, to } = period(month(), store.data.me.close);
  const move = n => () => {
    setMonth(moveMonth(month(), n));
    refresh();
  };
  return h('div.month',
    button('button', '‹', move(-1), { 'aria-label': '한 달 전' }),
    h('p', h('b', `${y}년 ${m}월`), store.data.me.close > 0 && h('small', `${korean(from)}부터 ${korean(to)}까지`)),
    button('button', '›', move(1), { 'aria-label': '한 달 뒤' }));
}

// ---- 적는 칸
// 적는 대로 저장되는 칸. find(자료) 는 고칠 것(내 정보나 거래처)을 찾아 준다
export function autoField(label, key, find, props) {
  const input = (MAX[key] > 40 ? longInput : textInput)(find(store.data)[key], { maxLength: MAX[key], ...props });
  input.addEventListener('input', () => store.change((data) => {
    const at = find(data);
    if (at) {
      at[key] = input.value.trim();
    }
  }, 0));
  return field(label, input);
}

// 이름 하나만 묻는 칸
export const nameField = (label, key, props) => ask(label, key, { maxLength: MAX.name, ...props });

// 등록번호는 숫자만 적어도 000-00-00000 꼴로 바꾼다
export function numberField(find) {
  const row = autoField('등록번호', 'number', find, { inputmode: 'numeric' });
  row.input.addEventListener('blur', () => {
    row.input.value = row.input.value.replace(/^\s*(\d{3})-?(\d{2})-?(\d{5})\s*$/, '$1-$2-$3');
    row.input.dispatchEvent(new Event('input'));
  });
  return row;
}
