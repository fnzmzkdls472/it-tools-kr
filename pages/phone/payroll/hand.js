// 알바 급여 계산기에서 '급여대장에 넣기'로 넘어온 한 분을 이 도구의 자료로 바꾼다. 계산기(calc/wage.js 의 handed)가 적는 모양과 짝이다. 화면은 모른다
import { moveMonth } from '../core/day.js';
import { FIRST, LAST, clean, join, newId, paydayOf, setEntry, since } from './model.js';

const HERE = 'here'; // 옮기기 전까지 쓰는 번호

// 계산기가 적어 둔 글을 읽는다. 없거나 깨졌으면 null
export function read(text) {
  try {
    const { month, person, entry, shop, rule, payday, early } = JSON.parse(text);
    const made = clean({ shop, rules: [{ ...rule, from: FIRST }], people: [{ ...person, id: HERE }], months: { [month]: { payday, who: { [HERE]: entry } } } });
    const box = made.months[month];
    return month >= FIRST && month <= LAST && made.people.length ? { month, person: made.people[0], entry: box.who[HERE], shop: made.shop, rule: made.rules[0], payday: box.payday, early: early === true } : null;
  }
  catch {
    return null;
  }
}

const promiseOf = ({ terms: [{ from: _, ...rest }] }) => JSON.stringify(rest);
// 전에 옮긴 분을 또 옮기면 새로 적지 않고 그달의 것을 바꾼다. 이름이 같은 분이고, 이름을 적지 않았으면 약속이 모두 같은 분이다
export const sameOf = (data, { person }) => data.people.find(one => one.name === person.name && (one.name || promiseOf(one) === promiseOf(person)));

// 자료에 적고 그분의 번호를 준다
export function put(data, { month, person, entry, shop, rule, payday, early }) {
  const old = sameOf(data, { person });
  const id = old ? old.id : newId();
  const isFirst = !data.people.length && !data.shop; // 처음 쓰는 분이면 가게에 대한 것도 계산기에 고른 대로 둔다
  if (old) {
    const [{ from: _, ...promise }] = person.terms;
    const was = { ...old, ...join(old, month) };
    const others = list => Object.fromEntries(Object.entries(list).filter(([day]) => !day.startsWith(month))); // 다른 달에 고친 날은 그대로 둔다
    data.people = data.people.map(one => (one === old
      ? { ...was, first: person.first || was.first, last: person.last || was.last, marks: { ...others(old.marks), ...person.marks }, gives: { ...others(old.gives), ...person.gives }, terms: since(was.terms, month, promise) }
      : one));
  }
  else {
    data.people = [...data.people, { ...person, id }];
  }
  setEntry(data, id, month, { night: 0, more: [], less: [], ...entry });
  data.shop = data.shop || shop;
  if (isFirst) {
    const setDay = day => (data.months = { ...data.months, [month]: { ...data.months[month], payday: day } });
    const to = payday.slice(0, 7);
    data.rules = [rule];
    if ([month, moveMonth(month, 1)].includes(to)) { // '다음 달 10일'처럼 달마다 쓰는 것으로 적는다
      data.payday = { next: to !== month, day: Number(payday.slice(8)) };
    }
    else if (payday) {
      setDay(payday);
    }
    early && paydayOf(data, month) >= '2027-01-01' && setDay('2026-12-31'); // 12월 31일까지 보내는 프리랜서의 돈은 세율이 다르다
  }
  return id;
}
