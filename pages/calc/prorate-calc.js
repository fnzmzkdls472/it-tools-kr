// 달 중간에 들어오거나 그만둔 직원의 월급. 화면은 모르고, 원 단위 정수로만 계산한다
// 법에는 정해진 셈이 없다. 노동부가 말하는 두 가지를 셈한다(빠른인터넷상담 202605040205516240172, 202608100146515260264)
//   달력: 월급 ÷ 그달의 날수 × 다닌 날수. 유급일: 월급 ÷ 그달의 유급일 × 다닌 동안의 유급일. 유급일은 일하기로 한 날과 주휴일이다
// 어느 쪽이든 다닌 동안의 시간을 최저시급으로 셈한 것보다 적으면 안 된다(최저임금법 제6조). 1원 아래는 올린다
import { moveDay, weekday } from '../phone/core/day.js';
import { lastDay } from '../phone/payroll/model.js';
import { YEARS } from '../wage/numbers.js';

export const FROM = '2026-01-01'; // 최저시급을 적어 둔 첫 해
export const TO = `${Math.max(...Object.keys(YEARS))}-12-31`;
export const LIMIT = 1e8;

function daysIn(from, to) {
  const list = [];
  for (let day = from; day <= to; day = moveDay(day, 1)) {
    list.push(day);
  }
  return list;
}

// 주휴일. 일요일에 일하지 않으면 일요일, 일하면 일하지 않는 첫 요일(월요일부터)
export const restDay = works => [...'일월화수목금토'].find(x => !works.includes(x)) ?? '';

// monthly: 한 달 월급, from과 to: 그달에 다닌 첫날과 마지막 날(같은 달), works: 일하는 요일('월화수목금'), hours: 하루 일하는 시간
export function prorate({ monthly, from, to, works, hours }) {
  const month = from.slice(0, 7);
  const all = daysIn(`${month}-01`, lastDay(month));
  const mine = all.filter(day => day >= from && day <= to);
  const weekly = Math.min(works.length * hours, 40);
  const rest = weekly >= 15 ? restDay(works) : '';
  const count = (days, words) => days.filter(day => words && words.includes(weekday(day))).length;
  const worked = count(mine, works);
  const rests = count(mine, rest);
  const paidAll = count(all, works) + count(all, rest);
  const paid = worked + rests;
  const calendar = Math.ceil(monthly * mine.length / all.length);
  const byPaid = paidAll ? Math.ceil(monthly * paid / paidAll) : 0;
  const wage = YEARS[from.slice(0, 4)].wage;
  const time = worked * hours + rests * weekly / 5; // 다닌 동안 돈을 줄 시간
  const least = Math.ceil(Math.round(time * wage * 1000) / 1000);
  return { all: all.length, days: mine.length, worked, rests, paid, paidAll, calendar, byPaid, wage, time, least, low: least > calendar, pay: Math.max(calendar, least) };
}
