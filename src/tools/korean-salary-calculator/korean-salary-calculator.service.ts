// =========================================================================
// 연봉 실수령액 추정
// - 해마다 바뀌는 보험료율과 국민연금, 건강보험의 상한은 pages/wage/numbers.js 에 있음. 새해에는 거기에 한 해를 더하고 SalaryYear 와 YEAR_RATES 에도 더함
// - 소득세는 1년 치를 연말정산 방식으로 계산해 12로 나눔 (매달 떼는 간이세액표와 다름)
// - 보험료는 원 단위로 반올림함 (실제 고지는 보통 10원 미만을 버림)
// =========================================================================

import { HEALTH, PENSION, YEARS, pensionAt } from '../../../pages/wage/numbers.js';

export type SalaryYear = 2026 | 2027;

interface PensionBase {
  months: number // 이 상한과 하한을 쓰는 개월 수
  min: number // 기준소득월액 하한
  max: number // 기준소득월액 상한
}

// 모두 근로자 몫 (노사 합계의 절반)
interface YearRates {
  pension: number // 국민연금
  pensionBases: PensionBase[] // 상한과 하한은 해마다 7월에 바뀜
  health: number // 건강보험
  healthLimits: { least: number; most: number } // 한 달 건강보험료의 하한과 상한. 급여가 아니라 보험료에 있음
  longTermCare: number // 장기요양보험. 건강보험료에 곱함
  employment: number // 고용보험(실업급여)
  notice?: string // 확정되지 않은 값이 있으면 화면에 띄울 말
}

// 상한과 하한을 바뀌는 달에서 나눈다. 7월의 새 값이 numbers.js 에 들어오면 6개월씩 두 줄이 된다
function pensionBasesOf(year: SalaryYear): PensionBase[] {
  const bases: PensionBase[] = [];
  for (let month = 1; month <= 12; month++) {
    const { least: min, most: max } = pensionAt(`${year}-${String(month).padStart(2, '0')}`);
    const last = bases[bases.length - 1];
    if (last && last.min === min && last.max === max) {
      last.months++;
    }
    else {
      bases.push({ months: 1, min, max });
    }
  }
  return bases;
}

function yearRates(year: SalaryYear, notice?: string): YearRates {
  const { pension, health, care, job } = YEARS[year];
  const rate = ([times, by]: [number, number]) => times / by;
  return {
    pension: rate(pension),
    pensionBases: pensionBasesOf(year),
    health: rate(health),
    healthLimits: HEALTH[year],
    longTermCare: rate(care),
    employment: rate(job),
    notice,
  };
}

const isJulyKnown = PENSION.some(({ from }) => from === '2027-07');

export const YEAR_RATES: Record<SalaryYear, YearRates> = {
  2026: yearRates(2026),
  2027: yearRates(2027, `${isJulyKnown ? '' : '7월에 바뀔 국민연금 상한은 아직 발표 전이라 지금 상한을 씁니다. '}소득세 계산법은 2026년과 같게 두었습니다.`),
};

export const SALARY_YEARS = Object.keys(YEAR_RATES).map(Number) as SalaryYear[];

/** 올해가 표에 있으면 올해, 없으면 표의 마지막 해 */
export function getDefaultYear(today = new Date()): SalaryYear {
  return SALARY_YEARS.find(year => year === today.getFullYear()) ?? SALARY_YEARS[SALARY_YEARS.length - 1];
}

// --- 근로소득공제 (한도 2,000만원) ---
function earnedIncomeDeduction(grossForTax: number): number {
  let d: number;
  if (grossForTax <= 5_000_000) {
    d = grossForTax * 0.7;
  }
  else if (grossForTax <= 15_000_000) {
    d = 3_500_000 + (grossForTax - 5_000_000) * 0.4;
  }
  else if (grossForTax <= 45_000_000) {
    d = 7_500_000 + (grossForTax - 15_000_000) * 0.15;
  }
  else if (grossForTax <= 100_000_000) {
    d = 12_000_000 + (grossForTax - 45_000_000) * 0.05;
  }
  else {
    d = 14_750_000 + (grossForTax - 100_000_000) * 0.02;
  }
  return Math.min(d, 20_000_000);
}

// --- 종합소득세 누진세율 (2023년 소득부터 같음. 2026-12-29 에 정부가 1,500만원과 5,300만원으로 넓히겠다고 알렸지만 법은 아직 그대로) ---
const TAX_BRACKETS = [
  { limit: 14_000_000, rate: 0.06, deduct: 0 },
  { limit: 50_000_000, rate: 0.15, deduct: 1_260_000 },
  { limit: 88_000_000, rate: 0.24, deduct: 5_760_000 },
  { limit: 150_000_000, rate: 0.35, deduct: 15_440_000 },
  { limit: 300_000_000, rate: 0.38, deduct: 19_940_000 },
  { limit: 500_000_000, rate: 0.40, deduct: 25_940_000 },
  { limit: 1_000_000_000, rate: 0.42, deduct: 35_940_000 },
  { limit: Number.POSITIVE_INFINITY, rate: 0.45, deduct: 65_940_000 },
];

function calculatedTax(base: number): number {
  if (base <= 0) {
    return 0;
  }
  const bracket = TAX_BRACKETS.find(b => base <= b.limit)!;
  return base * bracket.rate - bracket.deduct;
}

// --- 근로소득세액공제 (소득세법 §59) ---
function earnedIncomeTaxCredit(calcTax: number, grossForTax: number): number {
  const credit = calcTax <= 1_300_000
    ? calcTax * 0.55
    : 715_000 + (calcTax - 1_300_000) * 0.3;

  let cap: number;
  if (grossForTax <= 33_000_000) {
    cap = 740_000;
  }
  else if (grossForTax <= 70_000_000) {
    cap = Math.max(660_000, 740_000 - (grossForTax - 33_000_000) * 0.008);
  }
  else if (grossForTax <= 120_000_000) {
    cap = Math.max(500_000, 660_000 - (grossForTax - 70_000_000) * 0.5);
  }
  else {
    cap = Math.max(200_000, 500_000 - (grossForTax - 120_000_000) * 0.5);
  }
  return Math.min(credit, cap);
}

// 보험료 공제를 받지 않으면 세액에서 바로 빼 주는 돈 (소득세법 §59의4 ⑨). 연봉이 3,000만원쯤까지는 이쪽이 세금이 적다
const STANDARD_CREDIT = 130_000;

export interface SalaryResult {
  // 월 기준 (국민연금은 그해 마지막 상한으로 계산)
  monthlyGross: number
  nationalPension: number
  healthInsurance: number
  longTermCare: number
  employmentInsurance: number
  incomeTax: number
  localTax: number
  totalDeduction: number
  netMonthly: number
  // 연 기준 (열두 달 실수령액의 합)
  netAnnual: number
}

export interface SalaryInput {
  year: SalaryYear // 요율을 가져올 해
  annualSalary: number // 연봉 (원)
  monthlyNonTax: number // 월 비과세액 (원, 식대 등)
  dependents: number // 공제대상 가족 수 (본인 포함)
}

export function calculateSalary({ year, annualSalary, monthlyNonTax, dependents }: SalaryInput): SalaryResult | null {
  if (!(annualSalary > 0)) {
    return null;
  }
  const rates = YEAR_RATES[year];
  const deps = Math.max(1, Math.floor(dependents) || 1);
  const annualNonTax = Math.max(0, monthlyNonTax) * 12;
  const monthlyTaxable = Math.max(0, (annualSalary - annualNonTax) / 12);

  // 4대보험 (월)
  const pensions = rates.pensionBases.map(({ months, min, max }) => ({
    months,
    amount: Math.round(Math.min(Math.max(monthlyTaxable, min), max) * rates.pension),
  }));
  const nationalPension = pensions[pensions.length - 1].amount;
  const annualPension = pensions.reduce((sum, { months, amount }) => sum + months * amount, 0);
  const { least, most } = rates.healthLimits;
  const healthInsurance = Math.min(Math.max(Math.round(monthlyTaxable * rates.health), least), most);
  const longTermCare = Math.round(healthInsurance * rates.longTermCare);
  const employmentInsurance = Math.round(monthlyTaxable * rates.employment);
  const insuranceMonthly = nationalPension + healthInsurance + longTermCare + employmentInsurance;

  // 소득세 (연 → 월) : 연말정산 기준
  const grossForTax = Math.max(0, annualSalary - annualNonTax); // 총급여
  const earnedIncome = grossForTax - earnedIncomeDeduction(grossForTax); // 근로소득금액
  const personalDeduction = 1_500_000 * deps; // 인적공제 (본인 포함)
  const pensionDeduction = annualPension; // 연금보험료공제 (국민연금 전액)
  const insuranceDeduction = (healthInsurance + longTermCare + employmentInsurance) * 12; // 보험료 특별소득공제
  const taxOf = (insurance: number, standardCredit: number) => {
    const calcTax = calculatedTax(Math.max(0, earnedIncome - personalDeduction - pensionDeduction - insurance));
    return Math.max(0, Math.round(calcTax - earnedIncomeTaxCredit(calcTax, grossForTax) - standardCredit));
  };
  const annualIncomeTax = Math.min(taxOf(insuranceDeduction, 0), taxOf(0, STANDARD_CREDIT)); // 둘 가운데 하나만 받는다
  const annualLocalTax = Math.round(annualIncomeTax * 0.1);

  const incomeTax = Math.round(annualIncomeTax / 12);
  const localTax = Math.round(annualLocalTax / 12);

  const totalDeduction = insuranceMonthly + incomeTax + localTax;
  const netMonthly = Math.round(annualSalary / 12) - totalDeduction;

  return {
    monthlyGross: Math.round(annualSalary / 12),
    nationalPension,
    healthInsurance,
    longTermCare,
    employmentInsurance,
    incomeTax,
    localTax,
    totalDeduction,
    netMonthly,
    netAnnual: (netMonthly + nationalPension) * 12 - annualPension,
  };
}

export function formatWon(value: number): string {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

export function formatManwon(value: number): string {
  return `${(value / 10_000).toLocaleString('ko-KR')}만원`;
}

export function formatPercent(rate: number): string {
  return `${Number((rate * 100).toFixed(3))}%`;
}
