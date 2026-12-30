// 이 휴대폰에 저장된 직원과 급여, 지금 보고 있는 달. 고칠 때는 늘 새 것으로 바꿔 넣어서, 되돌릴 때 앞의 것이 그대로 남아 있다
import { today } from '../core/day.js';
import { openStore } from '../core/store.js';
import { setShared, shared } from '../core/ui.js';
import { clean, empty, isBlank, monthFor, setEntry } from './model.js';

export const store = openStore({
  key: 'too-liz.payroll',
  version: 1,
  guide: 'too-liz.com 휴대폰 급여대장에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/payroll 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

// 보고 있는 달. 고른 달은 그날 하루만 기억한다
export const month = () => (shared.on === today() && shared.month) || monthFor(store.data, today());
export const setMonth = next => setShared({ month: next, on: today() });

// count: 보관하라고 알릴 때 셀 것인지. 글자를 하나씩 적을 때는 세지 않는다
export const set = (key, value) => store.change(data => (data[key] = value), 0);
export const personOf = id => store.data.people.find(one => one.id === id);
export const editPerson = (id, values, count = 0) => store.change(data => (data.people = data.people.map(one => (one.id === id ? { ...one, ...values } : one))), count);
export const write = (id, when, change, count = 0) => store.change(data => setEntry(data, id, when, change), count); // 한 분의 한 달에 적는다
export const dropBlank = () => store.data.people.some(isBlank) && store.change(data => (data.people = data.people.filter(one => !isBlank(one))), 0);

// 고치고 되돌리는 함수를 준다
export function edit(keys, change) {
  const before = keys.map(key => store.data[key]);
  store.change(change);
  return () => store.change(data => keys.forEach((key, i) => (data[key] = before[i])), 0);
}
