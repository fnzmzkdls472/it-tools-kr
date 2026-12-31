// 직원의 연말정산(그만두는 달의 것과 2월의 것). 화면은 모른다. 한 해의 소득세를 다시 셈해서 그동안 뗀 것과 견준다
// 공제신고서를 내지 않은 분은 본인의 기본공제와 표준세액공제만 넣는다(소득세법 제137조 제3항). 휴대폰 급여대장은 이것만 쓴다
// 소득세법 제47조(근로소득공제), 제50조(기본공제), 제51조의3(국민연금), 제52조 제1항(건강, 장기요양, 고용보험료), 제55조(세율), 제59조(근로소득세액공제), 제59조의2(자녀),
// 제59조의4 제9항(표준세액공제), 제86조(1,000원이 안 되면 떼지 않는다), 지방세법 제103조의15(지방소득세), 국고금관리법 제47조(10원 미만은 셈하지 않는다)
// 칸마다 1원 미만은 버린다. 소득세법 시행규칙 별지 제24호서식(1)의 작성방법이 '이 서식에 적는 금액 중 소수점 이하 값만 버리며'라고 한다
import { YEARS } from '../wage/numbers.js';
import { cuts, incomeTax } from '../wage/rates.js';
import { RATES, climb } from './severance-calc.js';

export const SELF = 1500000; // 기본공제 한 사람. 몇 달만 다녔어도 줄이지 않는다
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

// 자녀세액공제. 한 명 25만, 두 명 55만, 셋째부터 한 명에 40만 원씩 더
const forKids = n => (n > 1 ? 550000 + (n - 2) * 400000 : n * 250000);

// 한 해의 소득세. pay 는 그해에 받은 급여 가운데 세금이 붙는 것
// 둘째 것은 공제신고서를 낸 분에게만 준다: family 본인을 뺀 가족 수, kids 그 가운데 자녀세액공제를 받는 자녀 수, pension 낸 국민연금, dues 낸 건강보험료와 장기요양보험료와 고용보험료
// work 근로소득공제, off 거기서 더 뺀 것(self 본인, family 가족, pension, dues), base 세금을 매길 돈, whole 거기에 세율을 곱한 것,
// credit 근로소득세액공제, kid 자녀세액공제, plain 표준세액공제, due 한 해의 소득세
export function yearTax(pay, { family = 0, kids = 0, pension = 0, dues = 0 } = {}) {
  const work = Math.min(pay, 20e6, climb(pay, WORK));
  const reckon = (paid, flat) => {
    let base = pay - work;
    const off = {};
    for (const [name, n] of Object.entries({ self: SELF, family: SELF * family, pension, dues: paid })) { // 남은 돈보다 많이 빼지는 않는다
      off[name] = Math.min(base, n);
      base -= off[name];
    }
    const whole = climb(base, RATES);
    const credit = Math.min(mostCredit(pay), climb(whole, CREDIT));
    const kid = Math.min(forKids(kids), whole - credit);
    const plain = Math.min(flat, whole - credit - kid);
    return { pay, work, off, base, whole, credit, kid, plain, due: whole - credit - kid - plain };
  };
  const [first, second] = [reckon(0, PLAIN), dues > 0 && reckon(dues, 0)]; // 보험료를 빼면 표준세액공제가 없다. 세금이 적은 쪽으로 한다
  return second && second.due < first.due ? second : first;
}

export const tens = n => Math.trunc(n / 10) * 10 + 0; // 10원 미만은 0 쪽으로 버린다. 0 을 더해서 -0 이 나오지 않게 한다

// 한 해의 소득세 due 에서 그동안 뗀 { tax 소득세, local 지방소득세 } 를 뺀 것. 0보다 작으면 돌려줄 돈이고, 크면 더 뗄 돈이다
export function differ(due, { tax: taken, local: takenLocal }) {
  const [more, moreLocal] = [tens(due - taken), tens(Math.floor(due / 10) - takenLocal)];
  const tax = more > 0 && more < LEAST ? 0 : more;
  return { tax, local: tax > 0 || moreLocal >= LEAST ? moreLocal : Math.min(0, moreLocal) }; // 더 뗄 소득세가 없으면, 달마다 끝수를 버려서 모자란 지방소득세 몇십 원은 떼지 않는다
}

// 달마다 같은 급여를 받은 분에게서 그동안 뗀 것. 소득세는 간이세액표에서 가족 1명으로 찾고, 보험료는 그 급여로 신고한 것으로 본다
// pay 월급, many 몇 달치, last 마지막 달(1~12), end 그달에 준 급여. won 은 모두 준 급여, dues 는 건강보험료와 장기요양보험료와 고용보험료다. 요율을 모르는 해면 pension 과 dues 가 없다
// 국민연금의 상한과 하한은 7월에 바뀌므로 마지막 달부터 거꾸로 세어 달마다 그달의 것을 쓴다
export function monthly({ pay, many, last = 12, end = pay, year }) {
  const known = year in YEARS;
  const of = (paid, month) => (known ? cuts({ year, month: `${year}-${String(Math.max(1, month)).padStart(2, '0')}`, told: pay, paid }) : { tax: incomeTax(paid), local: tens(incomeTax(paid) / 10) });
  const list = Array.from({ length: many }, (_, back) => of(back ? pay : end, last - back));
  const all = key => list.reduce((sum, x) => sum + x[key], 0);
  return {
    won: pay * (many - 1) + end,
    tax: all('tax'),
    local: all('local'),
    ...known ? { pension: all('pension'), dues: all('health') + all('care') + all('job') } : {},
  };
}
