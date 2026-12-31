// 하루씩 부른 일용직의 일당에서 뗄 것. 화면은 모르고, 원 단위 정수로만 계산한다
// 소득세: 하루 15만 원을 뺀 돈의 6%에서 그 55%를 뺀다(소득세법 제47조 제2항, 제59조 제3항, 제129조 제1항 제4호). 그래서 15만 원을 넘은 돈의 2.7%다
// 한 번에 준 돈의 소득세가 1,000원이 안 되면 떼지 않는다(제86조). 며칠치를 모아 주면 모은 것으로 본다(국세청 안내, 법인세과의 1997년 해석)
// 고용보험: 요율은 wage/numbers.js. 일용직은 하루를 일해도 든다(고용보험법 제2조 제6호, 제15조)
import { opened } from '../phone/payroll/filing.js';
import { lastDay } from '../phone/payroll/model.js';
import { moveMonth } from '../phone/core/day.js';
import { YEARS } from '../wage/numbers.js';

export const FROM = '2026-01-01'; // 고용보험 요율을 적어 둔 첫 해
export const TO = `${Math.max(...Object.keys(YEARS))}-12-31`;
export const FREE = 150000; // 하루에 이만큼까지는 소득세가 없다
export const LIMIT = 1e7;
export const SMALL = 1000;

const ten = n => Math.floor(n / 10) * 10;

// 하루치의 소득세. 2.7%를 소수로 곱하면 끝수가 생겨서 1000으로 나눈다. 원 아래는 버린다
export const dayTax = wage => Math.floor(Math.max(0, wage - FREE) * 27 / 1000);

// wage: 하루 일당, days: 일한 날, together: 며칠치를 한 번에 주는지. 날마다 주면 하루하루 따로 셈해서 더한다
export function pay({ wage, days, together, year }) {
  const income = (count) => {
    const tax = dayTax(wage) * count;
    return tax < SMALL ? 0 : ten(tax);
  };
  const [up, down] = YEARS[year].job;
  const times = together ? 1 : days;
  const each = together ? days : 1;
  const tax = income(each) * times;
  const local = ten(income(each) / 10) * times;
  const job = ten(Math.floor(wage * each * up / down)) * times;
  const gross = wage * days;
  return { gross, tax, local, job, sum: tax + local + job, net: gross - tax - local - job, spared: tax === 0 && dayTax(wage) > 0 };
}

// 준 달의 다음 달에 내는 것 셋. 쉬는 날이면 그다음 날이다
export function dues(day) {
  const next = moveMonth(day.slice(0, 7), 1);
  return { tax: opened(`${next}-10`), work: opened(`${next}-15`), slip: opened(lastDay(next)) };
}
