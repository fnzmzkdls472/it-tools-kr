// 떼는 돈의 셈: 4대보험과 소득세. 급여 계산기(calc/wage.js)와 휴대폰 급여대장이 쓴다. 안내 글의 셈은 pay.mjs 에 따로 있고, 둘이 같은지는 month.test.mjs 가 본다
// 시급과 요율, 상한과 하한은 numbers.js 에 있다. 해마다 1월과 7월에 거기를 고친다
import { HEALTH, YEARS, pensionAt } from './numbers.js';
import { END, STEPS, TOP, WRITTEN } from './tax-table.js';

const ten = (n, [times, by]) => Math.floor(n * times / by / 10) * 10; // 10원 미만은 버린다
const within = (n, { least, most }) => Math.min(most, Math.max(least, n));

// ---- 근로소득세
let columns; // 처음 셈할 때 한 번만 푼다
function unpack() {
  return WRITTEN.split('\n').map((line) => {
    let n = 0;
    return line.split(' ').flatMap((run) => {
      const [grown, times = '1'] = run.split('*').map(x => Number.parseInt(x, 36));
      return Array.from({ length: Number(times) }, () => (n += grown * 10));
    });
  });
}
// 1,000만 원을 넘는 달. [몇 원을 넘으면, 더할 금액, 넘는 만큼에 곱할 비율(만분의 몇)]
const OVER = [[87e6, 31034600, 4500], [45e6, 13394600, 4200], [30e6, 7394600, 4000], [28e6, 6610600, 3920], [14e6, 1397000, 3724], [10e6, 25000, 3430]];

// 간이세액표에서 찾은 한 달 소득세. paid 는 그달에 준 급여(세금이 붙는 것만), family 는 본인을 넣은 공제대상 가족 수, kids 는 그 가운데 8세부터 20세까지의 자녀 수
export function incomeTax(paid, family = 1, kids = 0) {
  if (paid < STEPS[0][0]) {
    return 0;
  }
  columns ??= unpack();
  const who = Math.min(Math.max(family, 1), 11) - 1;
  let found;
  if (paid < END) {
    let line = 0;
    STEPS.forEach(([from, step], i) => {
      const to = Math.min(paid, STEPS[i + 1]?.[0] ?? END);
      line += to > from ? Math.floor((to - from) / step) : 0;
    });
    found = columns[who][line];
  }
  else {
    const [from, plus, rate] = OVER.find(([x]) => paid > x) ?? [END, 0, 0];
    found = TOP[who] + plus + Math.floor((paid - from) * rate / 1e4);
  }
  const child = kids > 2 ? 45830 + (kids - 2) * 33330 : [0, 20830, 45830][kids];
  const tax = ten(Math.max(0, found - child), [1, 1]);
  return tax < 1000 ? 0 : tax; // 1,000원이 안 되면 떼지 않는다(소득세법 제86조)
}

// ---- 나이로 빠지는 보험. 나이는 적지 않고 셋 가운데 하나만 고른다
// 0: 만 60세가 되는 달까지. 60: 그다음 달부터. 60세가 된 다음 날 국민연금 가입자격을 잃고, 보험료는 그 전날이 든 달까지 낸다(국민연금법 제8조, 제12조, 제17조)
// 65: 65세가 넘어서 새로 온 분. 실업급여 보험료를 내지 않아서 직원 몫이 없고, 사장님은 고용안정 몫만 낸다(고용보험법 제10조, 보험료징수법 제13조). 65세 전부터 고용보험에 든 채 이어서 다니면 60이다
export const AGES = [0, 60, 65];

// ---- 떼는 돈
// kind: 'all' 4대보험, 'job' 고용보험만, 'free' 프리랜서, 'none' 떼지 않음. off: 'all' 이어도 들지 않은 보험의 이름들, age: 나이로 빠지는 보험(AGES)
// told: 공단에 신고한 한 달 급여, paid: 그달에 준 급여 가운데 세금이 붙는 것, total: 그달에 준 돈 모두, percent: 프리랜서 소득세의 비율
// month: 어느 달의 급여인지('2027-01'). 국민연금의 하한과 상한은 7월에 바뀐다. 적지 않으면 그해 12월로 본다
export function cuts({ year, month = `${year}-12`, kind = 'all', off = [], age = 0, told, paid, total = paid, family, kids, percent = 2 }) {
  const rate = YEARS[year];
  const is = name => (kind === 'all' && !off.includes(name)) || (kind === 'job' && name === 'job');
  const pension = is('pension') && age < 60 && total > 0 ? ten(within(Math.floor(told / 1000) * 1000, pensionAt(month)), rate.pension) : 0;
  const health = is('health') && total > 0 ? within(ten(told, rate.health), HEALTH[year]) : 0;
  const care = ten(health, rate.care);
  const job = is('job') && age < 65 ? ten(paid, rate.job) : 0;
  const tax = kind === 'free' ? ten(total, [percent, 100]) : kind === 'none' ? 0 : incomeTax(paid, family, kids);
  const local = ten(tax, [1, 10]);
  return {
    pension,
    health,
    care,
    job,
    tax,
    local,
    sum: pension + health + care + job + tax + local,
    boss: pension + health + care + (is('job') ? ten(paid, age < 65 ? rate.boss : rate.steady) : 0), // 산재보험료는 업종마다 달라서 넣지 않는다
  };
}
