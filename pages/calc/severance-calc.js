// 퇴직금. 화면은 모른다. 날짜는 '2027-01-15' 처럼 글자로, 일하기로 한 시간은 wage/month.js 처럼 분으로 다룬다
// 근로자퇴직급여 보장법 제4조(1년과 한 주 15시간)·제8조(1년에 30일치)·제9조(14일 안에, IRP 계좌로)·부칙 제8조(5명이 안 되던 가게), 민법 제160조(달을 세는 법)
// 근로기준법 제2조 제1항 제6호(하루치 평균임금)·제2항(통상임금이 더 많으면 통상임금), 시행령 제6조와 별표 2(하루치 통상임금), 소득세법 제48조·제55조·제86조와 시행령 제105조(퇴직소득세)
// 고용노동부와 국세청이 쪽에 적어 둔 예제와 같은 금액이 나온다(severance-calc.test.mjs)
import { date, moveDay, parts } from '../phone/core/day.js';
import { fullHours, restOf } from '../wage/month.js';
import { after, before } from './leave-calc.js';

export const LIMIT = 1e9; // 한 칸의 돈은 10억 원보다 작아야 한다
export const LEAST = 15; // 한 주에 15시간은 일하기로 해야 한다
export const PLAIN = 3e6; // 이 금액까지는 보통 통장으로 보내도 된다(고용노동부고시 제2015-89호)
export const FULL = 40;
const [DAY, WEEK] = [480, 2400]; // 하루 8시간, 한 주 40시간. 분이다

const pass = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
const later = (a, b) => (a > b ? a : b);
const up = n => Math.ceil(n - 1e-6); // 원 미만은 올린다

// 그만두기 앞의 석 달을 달마다 나눈다. 1월 15일까지 일했으면 10월 16일부터다. of 는 그달의 날 수
export function quarter(last) {
  const out = moveDay(last, 1);
  const list = [];
  for (let from = before(out, 3); from < out;) {
    const [y, m] = parts(from);
    const end = date(y, m + 1, 0);
    const to = end < last ? end : last;
    list.push({ from, to, days: pass(from, to) + 1, of: parts(end)[2] });
    from = moveDay(to, 1);
  }
  return list;
}

const add = list => list.reduce((a, b) => a + b, 0);
const spread = (all, many) => Array.from({ length: 7 }, (_, i) => (i < many ? all / many : 0)); // 요일마다의 시간을 모르면 고르게 나눈다

// 일하기로 한 시간. one 은 하루치로 볼 시간(주휴로 셀 시간과 같다), month 는 월급에 들어 있는 한 달 시간, usual 은 그 가운데 40시간까지의 것이다
// 5명 이상인 가게에서 하루 8시간이나 한 주 40시간을 넘겨 정했으면 넘은 시간은 1.5배로 센다
function agreed(hours, five, split) {
  const [total, many] = [Math.round(add(hours)), hours.filter(Boolean).length];
  const most = Math.min(WEEK, add(hours.map(x => Math.min(DAY, x))));
  return {
    total,
    one: restOf(total, many, split),
    month: fullHours({ hours, five }),
    usual: fullHours({ hours: spread(Math.min(WEEK, total), many) }),
    extra: five ? (total - most) / 2 : 0,
  };
}

// 다닌 날 가운데 퇴직금으로 치는 날. 직원이 5명이 안 되던 가게는 2010년 12월 1일부터 있고, 2012년까지는 절반이다
const [BORN, WHOLE] = ['2010-12-01', '2013-01-01'];
export const isOld = first => first < WHOLE;
function countDays(first, out, small) {
  if (!small || !isOld(first)) {
    return pass(first, out);
  }
  return pass(later(first, BORN), WHOLE) / 2 + pass(WHOLE, out);
}

// 세금에서 쓰는 다닌 햇수. 한 해가 안 되는 것도 한 해로 센다
export function yearsOf(first, last) {
  let n = 1;
  while (after(first, 12 * n) <= last) {
    n++;
  }
  return n;
}

// who = {
//   first 처음 나온 날, last 마지막으로 일한 날,
//   way 'month' 월급 또는 'hour' 시급, wage 그 금액, week 한 주에 일하기로 한 시간, six 엿새 넘게 나오는지, five 직원이 5명 이상인지, packed 시급에 주휴수당이 들어 있는지,
//   hours 월요일부터 일요일까지 정한 시간(분). 이것을 알면 week 와 six 는 보지 않는다. split 은 엿새 나오는 분의 하루치를 몇으로 나눌지(wage/month.js 의 restOf), fixed 는 시급 말고 달마다 똑같이 주는 돈(식대),
//   paid 석 달치 급여로 적은 것 { '2026-12-01': 금액 }(열쇠는 quarter 의 from), bonus 지난 1년의 상여금, loose 실적에 따라 달라지는 상여금인지, leave 지난 1년에 준 연차수당,
//   small 2012년까지 직원이 5명이 안 됐는지
// }
export function severance({ first, last, way, wage, week, six, hours = spread(Math.round(week * 60), six ? 6 : 5), split = 6, five = false, packed = false, fixed = 0, paid = {}, bonus = 0, loose = false, leave = 0, small = false }) {
  const out = moveDay(last, 1); // 퇴직한 날은 마지막으로 일한 날의 다음 날이고, 다닌 날에는 넣지 않는다
  const { total, one, month, usual: normal, extra } = agreed(hours, five, split);

  // 통상임금. 한 시간의 것에 하루치 시간을 곱한다. 정해 놓고 주는 상여금은 열두 달로 나눠 넣는다
  const base = way === 'month' ? wage / month : packed ? wage * total / (total + one) : wage;
  const own = base + fixed / normal;
  const hour = own + (loose ? 0 : bonus / 12 / normal);
  const usual = hour * one / 60;

  // 평균임금. 적지 않은 달은 정한 대로 주었다고 본다
  const daily = base * (total + one + extra) / 60 / 7; // 시급인 분의 한 주치를 날마다 고르게 나눈 것
  const list = quarter(last).map((x) => {
    const plain = up((way === 'month' ? wage * x.days / x.of : daily * x.days) + fixed * x.days / x.of);
    return { ...x, plain, own: x.from in paid, won: paid[x.from] ?? plain };
  });
  const sum = list.reduce((n, x) => n + x.won, 0) + (bonus + leave) * 3 / 12;
  const span = pass(list[0].from, out);
  const average = sum / span;

  const best = Math.max(average, usual);
  const days = pass(first, out);
  const counted = countDays(first, out, small);
  const pay = up(best * 30 * counted / 365);
  const years = yearsOf(small ? later(first, BORN) : first, last);
  return {
    turn: moveDay(after(first, 12), -1), // 이날까지 다니면 1년이다
    days,
    counted,
    list,
    sum,
    span,
    average,
    usual,
    byUsual: usual >= average,
    best,
    own, // 상여금을 넣기 앞의 한 시간 값
    hour,
    total, // 한 주에 일하기로 한 시간(분)
    one, // 하루치로 본 시간(분)
    month, // 월급에 들어 있는 한 달 시간
    normal, // 그 가운데 한 주 40시간까지의 것. 상여금과 식대를 나누는 시간이다
    pay,
    until: moveDay(last, 14), // 퇴직한 날부터 14일. 고용노동부는 퇴직한 날을 첫날로 센다
    years,
    ...retireTax(pay, years),
  };
}

// ---- 퇴직소득세. [얼마를 넘으면, 거기까지의 금액, 넘는 만큼에 곱할 비율(%)]. RATES 는 소득세의 기본세율이라 연말정산(settle-calc.js)도 쓴다
export const RATES = [[1e9, 384060000, 45], [5e8, 174060000, 42], [3e8, 94060000, 40], [1.5e8, 37060000, 38], [88e6, 15360000, 35], [50e6, 6240000, 24], [14e6, 840000, 15], [0, 0, 6]];
const EASED = [[3e8, 151700000, 35], [1e8, 61700000, 45], [70e6, 45200000, 55], [8e6, 8000000, 60], [0, 0, 100]];
const WORKED = [[20, 40000000, 3e8], [10, 15000000, 25e7], [5, 5000000, 2e8], [0, 0, 1e8]]; // 다닌 햇수로 빼 주는 돈
export function climb(n, list) {
  const [from, base, percent] = list.find(([x]) => n > x) ?? list[list.length - 1];
  return Math.floor(base + (n - from) * percent / 100 + 1e-6);
}
const tens = n => Math.floor(n / 10 + 1e-6) * 10;

// 통장으로 바로 줄 때 떼는 소득세와 지방소득세. IRP 계좌로 보내면 떼지 않는다. 10원 미만은 버리고, 소득세가 1,000원이 안 되면 떼지 않는다
export function retireTax(pay, years) {
  const yearly = Math.floor(Math.max(0, pay - climb(years, WORKED)) * 12 / years + 1e-6); // 한 해치로 늘린 금액
  const whole = climb(yearly - climb(yearly, EASED), RATES);
  const tax = tens(whole / 12 * years);
  return tax < 1000 ? { tax: 0, local: 0 } : { tax, local: tens(tax / 10) };
}
