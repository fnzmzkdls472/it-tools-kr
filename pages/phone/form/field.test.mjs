// 칸 하나를 적을 때 보이는 말
import { expect, it } from 'vitest';
import { make } from './field.js';

it('010 번호의 숫자가 모자라면 떠날 때 알리고, 고치면 처음 말로 돌아온다', () => {
  let kept;
  const row = make({ name: '전화', label: '전화', type: 'phone', max: 20, hint: '문자를 받으실 번호' }, '', value => (kept = value));
  const type = (value) => {
    row.input.value = value;
    row.input.dispatchEvent(new Event('input'));
    row.input.dispatchEvent(new Event('blur'));
    return [kept, row.querySelector('.hint').textContent, row.classList.contains('wrong')];
  };
  expect(type('0100000000')).toEqual(['010-000-0000', '010 번호는 숫자가 모두 11개입니다. 다시 보세요.', false]);
  expect(type('01000000000')).toEqual(['010-0000-0000', '문자를 받으실 번호', false]);
  expect(type('021234567')).toEqual(['02-123-4567', '문자를 받으실 번호', false]);
  row.say('전화를 적으세요.', true); // 비운 채로 떠나도 빨간 말이 남는다
  row.input.value = '';
  row.input.dispatchEvent(new Event('blur'));
  expect(row.classList.contains('wrong')).toBe(true);
});
