// 연말정산을 어떻게 계산했는지 적는 글. 연말정산 계산기(settlement.js)와 휴대폰 급여대장(phone/payroll/settle.js)이 함께 쓴다
import { comma } from '../phone/core/money.js';
import { won } from '../wage/words.js';
import { RATES } from './severance-calc.js';

export const does = (n, back, more) => (n > 0 ? more : back); // 돌려줄 것인지, 더 뗄 것인지. n 은 뗄 돈이라 돌려주는 것이 0보다 작다
export const size = n => won(Math.abs(n));
export const REST = '본인 공제와 표준세액공제만 넣은 금액입니다.';

// 빠진 공제를 언제 받는지. next: 종합소득세를 신고하는 때('2028년 5월'), used: 공제신고서를 낸 분에게 넣은 것('가족 2명, 국민연금')
export const restOf = (next, used = '') => `${used ? `본인 공제에 더해 넣은 것: ${used}. 의료비나 카드값` : `${REST} 가족, 보험료, 의료비, 카드값`} 같은 공제는 ${next}에 종합소득세를 신고하면서 받으실 수 있습니다.`;

// 과세표준에 세율을 곱하는 말: '1,400만 원까지 840,000원, 넘은 돈의 15%'
export function rateText(base) {
  const [from, below, rate] = RATES.find(([x]) => base > x) ?? RATES[RATES.length - 1];
  return from ? `${comma(from / 1e4)}만 원까지 ${won(below)}, 넘은 돈의 ${rate}%` : `과세표준의 ${rate}%`;
}

// 계산한 차례. [이름, 작은 글, 금액, 합계인지]
// when: '2027년', paid: 언제 준 급여인지, whole: 열두 달을 모두 일했는지, year: yearTax() 가 준 것, family: 가족 수, taken: 그동안 뗀 { tax, local, how: 어떻게 나온 금액인지 }, tax 와 local: differ() 가 준 것
export function stepsOf({ when, paid, whole = false, year, family = 0, taken, tax, local }) {
  const more = year.due - taken.tax;
  const { off } = year;
  return [
    [`${when} 급여`, `${paid}. 식대처럼 세금이 안 붙는 돈은 뺐습니다`, won(year.pay)],
    ['근로소득공제', '소득세법 제47조', won(-year.work)],
    ['본인 공제', whole ? '150만 원' : '몇 달만 다녔어도 그대로 뺍니다', won(-off.self)],
    family > 0 && ['가족 공제', `${family}명, 한 명에 150만 원`, won(-off.family)],
    off.pension > 0 && ['낸 국민연금', '소득세법 제51조의3', won(-off.pension)],
    off.dues > 0 && ['낸 건강·장기요양·고용보험료', '소득세법 제52조', won(-off.dues)],
    ['세금을 매길 돈', '과세표준', won(year.base)],
    ['세율을 곱한 세금', rateText(year.base), won(year.whole)],
    ['근로소득세액공제', '소득세법 제59조', won(-year.credit)],
    year.kid > 0 && ['자녀세액공제', '소득세법 제59조의2', won(-year.kid)],
    off.dues > 0 ? null : ['표준세액공제', '13만 원까지', won(-year.plain)],
    [`${when} 소득세`, '결정세액', won(year.due), true],
    ['그동안 뗀 소득세', taken.how ?? '', won(-taken.tax)],
    [does(tax, '돌려줄 소득세', '더 뗄 소득세'), more > 0 && !tax ? '1,000원이 안 되는 돈은 더 떼지 않습니다(소득세법 제86조)' : more % 10 ? '10원이 안 되는 돈은 버렸습니다' : '', size(tax), true],
    [`${when} 지방소득세`, '소득세의 10%', won(Math.floor(year.due / 10))],
    ['그동안 뗀 지방소득세', '', won(-taken.local)],
    [does(local, '돌려줄 지방소득세', '더 뗄 지방소득세'), '', size(local), true],
  ].filter(Boolean);
}

// 직원에게 보낼 글
// name: 이름(없으면 ''), what: '그만두는 달의 연말정산', year 와 taken: 위와 같다(다른 곳에서 계산한 금액이면 주지 않는다), into: 어느 급여에 넣는지('6월 급여'), old: 앞 직장에서 받은 급여
// rest: 빠진 공제를 언제 받는지(낼 소득세가 있을 때만 적는다), last: 맨 끝에 더할 줄들
export function letterOf({ name = '', what, when, year, taken, tax, local, into, old = 0, rest, last = [] }) {
  const sum = tax + local;
  return [
    `${name ? `${name} 님, ` : ''}${when} 세금을 다시 계산했습니다(${what}).`,
    '',
    ...year ? [`${when} 급여: ${won(year.pay)} (${old ? `앞 직장에서 받은 ${won(old)}을 더함, ` : ''}식대처럼 세금이 안 붙는 돈은 뺌)`, `${when} 소득세: ${won(year.due)}`, `그동안 뗀 소득세: ${won(taken.tax)}`] : [],
    `${does(sum, '돌려드리는', '더 떼는')} 세금: ${size(sum)} (소득세 ${size(tax)}, 지방소득세 ${size(local)})`,
    '',
    sum ? `${into}${does(sum, '에 더해 드립니다.', '에서 뺍니다.')}` : `${into}는 달라지지 않습니다.`,
    year?.due > 0 && rest,
    ...last,
  ].filter(line => typeof line === 'string').join('\n');
}
