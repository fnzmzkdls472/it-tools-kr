// 그만두는 달의 연말정산(중도퇴사). 화면은 모른다. 올해의 소득세를 다시 셈해서 그동안 뗀 것과 견준다
// 공제신고서를 내지 않은 분의 것이다. 그때는 본인의 기본공제와 표준세액공제만 넣는다(소득세법 제137조 제3항)
// 소득세법 제47조(근로소득공제), 제50조(기본공제), 제55조(세율), 제59조(근로소득세액공제), 제59조의4 제9항(표준세액공제), 제86조(1,000원이 안 되면 떼지 않는다),
// 지방세법 제103조의15(지방소득세), 국고금관리법 제47조(10원 미만은 셈하지 않는다)
import { RATES, climb } from './severance-calc.js';

export const SELF = 1500000; // 본인 공제. 몇 달만 다녔어도 줄이지 않는다
export const PLAIN = 130000; // 표준세액공제
const LEAST = 1000;

// 근로소득공제와 근로소득세액공제. [얼마를 넘으면, 거기까지의 금액, 넘는 만큼에 곱할 비율(%)]
const WORK = [[1e8, 14750000, 2], [45e6, 12000000, 5], [15e6, 7500000, 15], [5e6, 3500000, 40], [0, 0, 70]];
const CREDIT = [[1300000, 715000, 30], [0, 0, 55]];
// 근로소득세액공제의 한도. [급여가 얼마를 넘으면, 한도, 넘는 만큼에 곱해서 줄일 수, 적어도]
const MOST = [[120e6, 500000, 0.5, 200000], [70e6, 660000, 0.5, 500000], [33e6, 740000, 0.008, 660000], [0, 740000, 0, 740000]];

function mostCredit(pay) {
  const [from, base, rate, least] = MOST.find(([x]) => pay > x) ?? MOST[MOST.length - 1];
  return Math.max(least, Math.floor(base - (pay - from) * rate + 1e-6));
}

// 한 해의 소득세. pay 는 그해에 받은 급여 가운데 세금이 붙는 것
// work 근로소득공제, base 세금을 매길 돈, whole 거기에 세율을 곱한 것, credit 근로소득세액공제, plain 표준세액공제, due 한 해의 소득세
export function yearTax(pay) {
  const work = Math.min(pay, 20e6, climb(pay, WORK));
  const base = Math.max(0, pay - work - SELF);
  const whole = climb(base, RATES);
  const credit = Math.min(mostCredit(pay), climb(whole, CREDIT));
  const plain = Math.min(PLAIN, whole - credit); // 남은 세금보다 많이 빼지는 않는다
  return { pay, work, base, whole, credit, plain, due: whole - credit - plain };
}

export const tens = n => Math.trunc(n / 10) * 10 + 0; // 10원 미만은 0 쪽으로 버린다. 0 을 더해서 -0 이 나오지 않게 한다

// 한 해의 소득세 due 에서 그동안 뗀 { tax 소득세, local 지방소득세 } 를 뺀 것. 0보다 작으면 돌려줄 돈이고, 크면 더 뗄 돈이다
export function differ(due, { tax: taken, local: takenLocal }) {
  const [more, moreLocal] = [tens(due - taken), tens(Math.floor(due / 10) - takenLocal)];
  const tax = more > 0 && more < LEAST ? 0 : more;
  return { tax, local: tax > 0 || moreLocal >= LEAST ? moreLocal : Math.min(0, moreLocal) }; // 더 뗄 소득세가 없으면, 달마다 끝수를 버려서 모자란 지방소득세 몇십 원은 떼지 않는다
}
