// 신고 안내 글 둘(원천세, 간이지급명세서)이 함께 쓰는 지어낸 가게와 내는 날. 해마다 12월에 YEAR 와 MONTH, 급여를 새해 것으로 고친다
// 내는 날은 급여대장의 '신고할 때 적을 것'과 같은 셈에서 꺼낸다. 금액은 wage/report.test.mjs 가 급여대장의 셈과 맞춰 본다
import { SHELF } from '../config.mjs';
import { korean, moveMonth, weekday } from '../phone/core/day.js';
import { opened } from '../phone/payroll/filing.js';
import { lastDay } from '../phone/payroll/model.js';
import { won } from './pay.mjs';

export const YEAR = 2027;
// 1월에 일한 급여를 2월 10일에 준 가게. meal: 세금이 붙지 않는 식대
export const MONTH = '2027-01';
export const PAYDAY = '2027-02-10';
export const STAFF = [
  { name: '이하늘', what: '월급 290만 원, 식대 20만 원', gross: 3100000, meal: 200000, tax: 65360, local: 6530 },
  { name: '정바다', what: '시급을 받는 알바', gross: 856000, meal: 0, tax: 0, local: 0 },
];
export const FREE = [{ name: '최나무', what: '프리랜서', gross: 700000, meal: 0, tax: 14000, local: 1400 }];
export const sum = (list, key) => list.reduce((all, x) => all + x[key], 0);
// 이하늘 님이 6월 30일까지 일했을 때의 연말정산(중도퇴사). 1월부터 여섯 달치이고, due 와 dueLocal 은 다시 셈한 한 해의 세금이다
export const LEFT = { name: '이하늘', first: '2024-03-04', last: '2027-06-30', gross: 18600000, tax: 392160, local: 39180, due: 87080, dueLocal: 8708, back: 305080, backLocal: 30470 };

// 그달에 준 돈을 언제까지 신고하는지. 토요일, 일요일, 공휴일이면 그다음 날이다
export const taxDue = month => opened(`${moveMonth(month, 1)}-10`);
export const slipDue = month => opened(lastDay(moveMonth(month, 1)));
const months = [`${YEAR - 1}-12`, ...Array.from({ length: 12 }, (_, i) => `${YEAR}-${String(i + 1).padStart(2, '0')}`)];
export const DUES = months.map(month => ({ month, tax: taxDue(month), slip: slipDue(month) }));

const far = (day, year) => (Number(day.slice(0, 4)) === year ? '' : `${Number(day.slice(0, 4))}년 `);
export const dayText = day => `${far(day, YEAR)}${korean(day)} (${weekday(day)})`;
export const monthText = month => `${far(month, YEAR)}${Number(month.slice(5))}월`;
// 표의 칸에서는 해를 윗줄에 둔다. 좁은 휴대폰에서 세 칸이 모두 들어간다
export const cell = text => text.replace(/^(\d{4}년) /, '$1<br>');

// 급여대장을 몇 명까지 그냥 쓰는지. 팔지 않을 때는 누구나 다 쓴다(phone/payroll/gate.js)
export const LIMIT = SHELF
  ? `두 명까지 무료입니다. 세 명부터는 저희가 파는 <a href="${SHELF.path}">${SHELF.name}</a>(${won(SHELF.price)})을 사신 분이 씁니다.`
  : '무료입니다.';
