// 해마다 바뀌는 시급과 요율, 그리고 떼는 돈의 셈. 급여 계산기(calc/wage.js)가 쓴다. 안내 글의 것은 pay.mjs 에 따로 있고, 둘이 같은지는 month.test.mjs 가 본다
// 해가 바뀌면 YEARS 에 한 줄을 더한다. 요율은 소수로 적지 않고 [곱할 수, 나눌 수]로 적는다. 소수를 곱하면 끝수가 생긴다
import { END, STEPS, TOP, WRITTEN } from './tax-table.js';

// 직원 몫이고, care 는 건강보험료에 곱한다. boss 는 고용보험의 사장님 몫(150명 미만)이다. 나머지는 사장님도 직원과 같은 금액을 낸다
// 2026년: 보건복지부 고시 제2026-31호(국민연금 상한과 하한), 국민연금 9.5%, 건강보험 7.19%, 장기요양 0.9448%, 고용보험 1.8%의 절반씩
// 2027년: 국민연금 10%, 건강보험 7.19%, 장기요양 건강보험료의 13.90%, 고용보험 2.0%(보험료징수법 시행령 제37053호, 2026년 12월 31일 공포)
// 장기요양의 13.14%와 13.90%는 두 요율(9,448과 9,994를 71,900으로 나눈 것)의 비율을 소수점 다섯째 자리에서 반올림한 것이다. 노인장기요양보험법 제9조 제1항이 그렇게 정했다(2026년 5월 26일 개정)
// 해가 바뀌는 달에는 일한 달의 것을 쓴다. 고용보험료율이 오른 2022년에도 '바뀐 달의 월별보험료부터' 새 요율이었다(보험료징수법 시행령 부칙 제32301호 제2조)
export const YEARS = {
  2026: { wage: 10320, pension: [475, 10000], health: [3595, 100000], care: [1314, 10000], job: [9, 1000], boss: [115, 10000] },
  2027: { wage: 10700, pension: [5, 100], health: [3595, 100000], care: [139, 1000], job: [1, 100], boss: [125, 10000] },
};
export const PENSION = { least: 410000, most: 6590000, until: '2027-06' }; // 국민연금을 셈하는 한 달 급여의 하한과 상한. 해마다 7월에 바뀐다
// 건강보험료의 하한과 상한(직원 몫). 월별 건강보험료액의 상한과 하한에 관한 고시: 2026년 제2025-222호, 2027년 제2026-280호의 절반씩
export const HEALTH = {
  2026: { least: 10080, most: 4591740 },
  2027: { least: 10080, most: 4715790 },
};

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

// ---- 떼는 돈
// kind: 'all' 4대보험, 'job' 고용보험만, 'free' 프리랜서, 'none' 떼지 않음. off: 'all' 이어도 들지 않은 보험의 이름들
// told: 공단에 신고한 한 달 급여, paid: 그달에 준 급여 가운데 세금이 붙는 것, total: 그달에 준 돈 모두, percent: 프리랜서 소득세의 비율
export function cuts({ year, kind = 'all', off = [], told, paid, total = paid, family, kids, percent = 2 }) {
  const rate = YEARS[year];
  const is = name => (kind === 'all' && !off.includes(name)) || (kind === 'job' && name === 'job');
  const pension = is('pension') && total > 0 ? ten(within(Math.floor(told / 1000) * 1000, PENSION), rate.pension) : 0;
  const health = is('health') && total > 0 ? within(ten(told, rate.health), HEALTH[year]) : 0;
  const care = ten(health, rate.care);
  const job = is('job') ? ten(paid, rate.job) : 0;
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
    boss: pension + health + care + (is('job') ? ten(paid, rate.boss) : 0), // 산재보험료는 업종마다 달라서 넣지 않는다
  };
}
