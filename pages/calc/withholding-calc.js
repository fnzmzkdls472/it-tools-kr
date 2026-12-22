// 프리랜서에게 줄 돈에서 뗄 세금. 화면은 모르고, 원 단위 정수로만 계산한다.
// 근거: 소득세법 제129조 제1항 제3호와 부칙 제16조(2026년 12월 22일 공포), 지방세법 제103조의13, 국고금 관리법 제47조
import { date, moveDay, parts, weekday } from '../phone/core/day.js';

export const FROM = '2024-07-01'; // 이 날부터 준 돈만 계산한다. 그 전에는 적은 금액을 떼는 규칙이 달랐다
export const CHANGE = '2027-01-01'; // 이 날부터 주는 돈은 소득세가 3%에서 2%가 된다
export const LIMIT = 1e9; // 10억 원부터는 계산하지 않는다

// 소득세 비율(%). 일한 날이 아니라 돈을 주는 날로 갈린다. kept 는 2027년에도 3%로 남는 일인지다
// 날짜는 글자 그대로 견준다. 시간대 때문에 하루가 밀리지 않는다
export const rate = (day, kept = false) => (day < CHANGE || kept ? 3 : 2);

// 세금 떼기 전 금액에서 뗄 소득세와 지방소득세(소득세의 10%). 10원이 안 되는 끝수는 따로따로 버린다
// 2.2% 를 한 번에 곱하지 않는다. 버리는 끝수가 다르고, 11,500 x 0.022 는 253 이 아니라 252.99999999999997 이 나온다
export function tax(gross, percent) {
  const income = Math.floor(gross * percent / 1000) * 10;
  const local = Math.floor(income / 100) * 10;
  return { income, local, sum: income + local };
}

// 손에 쥐는 돈에서 세금 떼기 전 금액을 거꾸로 찾는다. 끝수를 버려서 답이 둘일 때는 큰 쪽이다
// 끝수를 버리지 않았을 때의 금액에서 시작하면 답보다 작지 않으므로, 내려가다 처음 멈춘 곳이 답이다
export function before(net, percent) {
  const next = gross => net + tax(gross, percent).sum;
  let gross = Math.floor(net * 1000 / (1000 - 11 * percent));
  while (next(gross) !== gross) {
    gross = next(gross);
  }
  return gross;
}

// 의료보건 일은 소득세가 1,000원이 안 되면 떼지 않는다. 적은 돈도 떼는 것은 인적 용역뿐이다(소득세법 제86조, 시행령 제149조의3)
// 의료보건 일인지는 모르므로 계산은 그대로 두고, 3.3% 그대로인 일을 골랐을 때 화면에서 알린다
export const small = amount => amount * 3 / 100 < 1000;

// after 는 적은 금액이 손에 쥐는 돈(세후)인지다
export function pay({ day, amount, after = false, kept = false }) {
  const percent = rate(day, kept);
  const gross = after ? before(amount, percent) : amount;
  const cut = tax(gross, percent);
  return { percent, gross, ...cut, net: gross - cut.sum };
}

// 내는 날이 쉬는 날이면 쉬는 날이 끝난 다음 날까지다(국세기본법 제5조, 지방세기본법 제24조)
// 토요일과 일요일은 셈하고, 10일이나 말일을 늦추는 공휴일은 여기에 적는다. 2027년 12월에 준 돈까지 보았다. 그 뒤의 것은 달력을 보고 더한다
const OFF = ['2026-03-02', '2027-03-01', '2027-10-11']; // 삼일절 대체공휴일, 삼일절, 한글날 대체공휴일
const open = day => ('토일'.includes(weekday(day)) || OFF.includes(day) ? open(moveDay(day, 1)) : day);

// 뗀 세금을 내는 날(준 달의 다음 달 10일)과 간이지급명세서를 내는 날(다음 달 말일)
export function due(day) {
  const [y, m] = parts(day);
  return { tax: open(date(y, m + 1, 10)), report: open(date(y, m + 2, 0)) };
}
