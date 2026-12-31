// 세금을 늦게 신고하거나 늦게 냈을 때의 가산세. 화면은 모르고, 원 단위 정수로만 계산한다. 고지서를 받기 전에 스스로 신고하고 내는 것만 다룬다
// 근거: 국세기본법 제47조의2(무신고 20%), 제47조의3(과소신고 10%), 제47조의4(하루 이자), 제47조의5(원천세 3%와 하루 이자, 합쳐서 10%까지), 제48조 제2항(깎아 주는 비율), 시행령 제27조의4(하루 10만분의 22)
// 법률 제22143호(2026-12-22 공포)가 2027년 1월 1일부터 바꾼 것 둘: 일주일 안의 기한 후 신고는 75%를 깎고(부칙 제6조. 1월 1일부터 하는 신고), 낸 날도 이자를 세는 날에 넣는다(부칙 제5조. 1월 1일부터 돌아오는 마감)
import { date, moveDay, parts } from '../phone/core/day.js';

export const LIMIT = 1e10;
export const FROM = '2024-12-01'; // 이보다 앞의 마감은 받지 않는다. 고지서가 이미 나왔을 때가 많다
const NEW = '2027-01-01';
const RATE = 22; // 하루, 10만분의

const ten = n => Math.floor(Math.round(n * 100) / 1000) * 10;

// 마감에서 k달이 되는 마지막 날. 마감 다음 날부터 세고, 그 달에 같은 날이 없으면 그 달의 끝 날이다(민법 제160조)
export function monthsAfter(due, k) {
  const [y, m, d] = parts(moveDay(due, 1));
  const same = date(y, m + k, d);
  const first = date(y, m + k, 1);
  return moveDay(same.slice(0, 7) === first.slice(0, 7) ? same : date(y, m + k + 1, 1), -1);
}

// 깎아 주는 단계. [마지막 날, 깎는 퍼센트]
export function steps(what, due) {
  if (what === 'none') {
    const week = moveDay(due, 7);
    return [...week >= NEW ? [[week, 75]] : [], [monthsAfter(due, 1), 50], [monthsAfter(due, 3), 30], [monthsAfter(due, 6), 20]];
  }
  return what === 'less' ? [[1, 90], [3, 75], [6, 50], [12, 30], [18, 20], [24, 10]].map(([k, cut]) => [monthsAfter(due, k), cut]) : [];
}

export function daysLate(due, day) {
  const gap = Math.round((Date.parse(day) - Date.parse(due)) / 864e5);
  return Math.max(0, due >= NEW ? gap : gap - 1);
}

// what: 'none' 신고를 안 했음, 'less' 적게 신고했음, 'pay' 신고는 했고 돈만 못 냄, 'staff' 원천세
export function late({ what, amount, due, day }) {
  if (day <= due) {
    return { base: 0, cut: 0, fine: 0, days: 0, interest: 0, sum: 0, total: amount };
  }
  const days = daysLate(due, day);
  const interest = amount * days * RATE / 1e5;
  if (what === 'staff') {
    const base = ten(amount * 3 / 100);
    const sum = Math.min(ten(amount / 10), base + ten(interest));
    return { base, cut: 0, fine: base, days, interest: sum - base, sum, total: amount + sum };
  }
  const base = what === 'none' ? amount / 5 : what === 'less' ? amount / 10 : 0;
  // 2027년이 되기 전에 한 기한 후 신고는 일주일 안이어도 50%다
  const cut = steps(what, due).filter(([, rate]) => rate !== 75 || what !== 'none' || day >= NEW).find(([last]) => day <= last)?.[1] ?? 0;
  const fine = ten(base * (100 - cut) / 100);
  const sum = fine + ten(interest);
  return { base: ten(base), cut, fine, days, interest: ten(interest), sum, total: amount + sum };
}
