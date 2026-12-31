import { describe, expect, it } from 'vitest';
import type { SalaryYear } from './korean-salary-calculator.service';
import { SALARY_YEARS, YEAR_RATES, calculateSalary, formatManwon, formatPercent, getDefaultYear } from './korean-salary-calculator.service';

// 기대값은 서비스 코드를 쓰지 않고 손으로 센 값. 따로 적지 않으면 본인 1명, 월 식대 20만원 비과세
function calculate(year: SalaryYear, annualSalary: number, { monthlyNonTax = 200_000, dependents = 1 } = {}) {
  return calculateSalary({ year, annualSalary, monthlyNonTax, dependents });
}

describe('korean-salary-calculator', () => {
  describe('2026년', () => {
    it('연봉 3,000만원', () => {
      // 월 과세 급여 2,300,000 / 총급여 27,600,000 - 근로소득공제 9,390,000 - 본인 1,500,000 - 국민연금 1,311,000 = 15,399,000
      // 보험료 1,371,000 까지 빼면 산출세액 844,200 - 세액공제 464,310 = 379,890
      // 표준세액공제면 산출세액 1,049,850 - 세액공제 577,417.5 - 130,000 = 342,433. 적은 쪽이고, 지방소득세 34,243
      expect(calculate(2026, 30_000_000)).toEqual({
        monthlyGross: 2_500_000,
        nationalPension: 109_250, // 2,300,000 x 4.75%
        healthInsurance: 82_685, // 2,300,000 x 3.595%
        longTermCare: 10_865, // 82,685 x 13.14%
        employmentInsurance: 20_700, // 2,300,000 x 0.9%
        incomeTax: 28_536,
        localTax: 2_854,
        totalDeduction: 254_890,
        netMonthly: 2_245_110,
        netAnnual: 26_941_320,
      });
    });

    it('연봉 5,000만원', () => {
      // 월 과세 급여 3,966,667 / 총급여 47,600,000 - 근로소득공제 12,130,000 - 본인 1,500,000
      // - 국민연금 2,261,004 - 건강, 장기요양, 고용 2,364,480 = 과세표준 29,344,516
      // 산출세액 3,141,677 - 세액공제 660,000 = 2,481,677, 지방소득세 248,168
      expect(calculate(2026, 50_000_000)).toEqual({
        monthlyGross: 4_166_667,
        nationalPension: 188_417,
        healthInsurance: 142_602,
        longTermCare: 18_738,
        employmentInsurance: 35_700,
        incomeTax: 206_806,
        localTax: 20_681,
        totalDeduction: 612_944,
        netMonthly: 3_553_723,
        netAnnual: 42_644_676,
      });
    });

    it('연봉 7,000만원', () => {
      // 월 과세 급여 5,633,333 / 과세표준 46,401,056 / 산출세액 5,700,158 - 세액공제 660,000 = 5,040,158
      expect(calculate(2026, 70_000_000)).toEqual({
        monthlyGross: 5_833_333,
        nationalPension: 267_583,
        healthInsurance: 202_518,
        longTermCare: 26_611,
        employmentInsurance: 50_700,
        incomeTax: 420_013,
        localTax: 42_001,
        totalDeduction: 1_009_426,
        netMonthly: 4_823_907,
        netAnnual: 57_886_884,
      });
    });

    it('연봉 1억원: 국민연금은 상한까지만, 연 실수령액은 1~6월과 7~12월 상한을 나눠 계산', () => {
      // 국민연금 1~6월 6,370,000 x 4.75% = 302,575, 7~12월 6,590,000 x 4.75% = 313,025, 한 해 3,693,600
      // 과세표준 72,928,244 / 산출세액 11,742,779 - 세액공제 500,000 = 11,242,779
      expect(calculate(2026, 100_000_000)).toEqual({
        monthlyGross: 8_333_333,
        nationalPension: 313_025,
        healthInsurance: 292_393,
        longTermCare: 38_420,
        employmentInsurance: 73_200,
        incomeTax: 936_898,
        localTax: 93_690,
        totalDeduction: 1_747_626,
        netMonthly: 6_585_707,
        netAnnual: 79_091_184, // 6,585,707 x 12 + (313,025 - 302,575) x 6
      });
    });

    it('국민연금 상한에 딱 걸리는 연봉 8,148만원부터는 국민연금이 같다', () => {
      // (6,590,000 + 식대 200,000) x 12 = 81,480,000
      expect(calculate(2026, 81_480_000)).toMatchObject({ nationalPension: 313_025, netMonthly: 5_485_865, netAnnual: 65_893_080 });
      expect(calculate(2026, 81_360_000)).toMatchObject({ nationalPension: 312_550 }); // 6,580,000 x 4.75%
      expect(calculate(2026, 200_000_000)).toMatchObject({ nationalPension: 313_025 });
    });

    it('월급이 하한보다 적으면 국민연금은 하한으로 계산', () => {
      // 월 과세 급여 300,000 < 하한 410,000. 410,000 x 4.75% = 19,475 (1~6월은 400,000 x 4.75% = 19,000)
      expect(calculate(2026, 6_000_000)).toMatchObject({ nationalPension: 19_475, incomeTax: 0, netMonthly: 465_623, netAnnual: 5_590_326 });
    });

    it('건강보험료는 하한과 상한 안에서 계산하고, 장기요양보험료는 그 금액에 곱한다', () => {
      // 월 과세 급여 300,000 x 3.595% = 10,785, 200,000 x 3.595% = 7,190 < 하한 10,080
      expect(calculate(2026, 6_000_000)).toMatchObject({ healthInsurance: 10_785 });
      expect(calculate(2026, 4_800_000)).toMatchObject({ healthInsurance: 10_080, longTermCare: 1_325 });
      // 상한은 해마다 다름. 월 과세 급여가 2026년에는 127,725,730원, 2027년에는 131,176,356원쯤부터 걸림
      expect(calculate(2026, 1_500_000_000)).toMatchObject({ healthInsurance: 4_486_560 }); // 124,800,000 x 3.595%
      expect(calculate(2026, 2_000_000_000)).toMatchObject({ healthInsurance: 4_591_740, longTermCare: 603_355 });
      expect(calculate(2027, 2_000_000_000)).toMatchObject({ healthInsurance: 4_715_790, longTermCare: 655_495 });
    });

    it('비과세 식대가 있으면 그만큼 보험료와 세금이 줄어든다', () => {
      const withoutMeal = calculate(2026, 50_000_000, { monthlyNonTax: 0 });

      // 월 과세 급여 4,166,667 / 과세표준 31,391,296 / 결정세액 2,788,694
      expect(withoutMeal).toMatchObject({
        nationalPension: 197_917,
        healthInsurance: 149_792,
        longTermCare: 19_683,
        employmentInsurance: 37_500,
        incomeTax: 232_391,
        localTax: 23_239,
        netMonthly: 3_506_145,
      });
      expect(calculate(2026, 50_000_000)!.netMonthly - withoutMeal!.netMonthly).toBe(47_578);
    });

    it('가족이 3명이면 소득세가 줄어든다', () => {
      // 과세표준 29,344,516 - 1,500,000 x 2 = 26,344,516 / 결정세액 2,031,677
      expect(calculate(2026, 50_000_000, { dependents: 3 })).toMatchObject({ incomeTax: 169_306, localTax: 16_931, netMonthly: 3_594_973 });
    });

    it('보험료 공제와 표준세액공제 가운데 세금이 적은 쪽으로 계산', () => {
      // 총급여 21,600,000 - 8,490,000 - 1,500,000 - 1,026,000 = 10,584,000 / 산출세액 635,040 - 349,272 - 130,000 = 155,768
      expect(calculate(2026, 24_000_000)).toMatchObject({ incomeTax: 12_981, localTax: 1_298 });
      // 총급여 12,000,000 이면 산출세액이 아주 적어서 0원
      expect(calculate(2026, 14_400_000)).toMatchObject({ incomeTax: 0, localTax: 0 });
    });

    it('0원이면 결과가 없다', () => {
      expect(calculate(2026, 0)).toBeNull();
    });
  });

  describe('2027년', () => {
    it('연봉 5,000만원', () => {
      // 과세표준 29,164,912 / 산출세액 3,114,737 - 세액공제 660,000 = 2,454,737
      expect(calculate(2027, 50_000_000)).toEqual({
        monthlyGross: 4_166_667,
        nationalPension: 198_333, // 3,966,667 x 5%
        healthInsurance: 142_602, // 2026년과 같음
        longTermCare: 19_822, // 142,602 x 13.90%
        employmentInsurance: 39_667, // 3,966,667 x 1.0%
        incomeTax: 204_561,
        localTax: 20_456,
        totalDeduction: 625_441,
        netMonthly: 3_541_226,
        netAnnual: 42_494_712,
      });
    });

    it('연봉 3,000만원, 7,000만원, 1억원', () => {
      expect(calculate(2027, 30_000_000)).toMatchObject({ nationalPension: 115_000, longTermCare: 11_493, netMonthly: 2_236_859 });
      expect(calculate(2027, 70_000_000)).toMatchObject({ nationalPension: 281_667, longTermCare: 28_150, netMonthly: 4_806_157 });
      expect(calculate(2027, 100_000_000)).toMatchObject({ nationalPension: 329_500, longTermCare: 40_643, netMonthly: 6_567_338 });
    });
  });

  describe('연도 표', () => {
    it('해마다 국민연금 상한을 쓰는 개월 수를 더하면 12개월', () => {
      for (const year of SALARY_YEARS) {
        expect(YEAR_RATES[year].pensionBases.reduce((sum, { months }) => sum + months, 0)).toBe(12);
      }
    });

    it('처음에는 올해를 고르고, 표에 없는 해면 마지막 해를 고른다', () => {
      expect(getDefaultYear(new Date(2026, 11, 22))).toBe(2026);
      expect(getDefaultYear(new Date(2027, 0, 1))).toBe(2027);
      expect(getDefaultYear(new Date(2030, 0, 1))).toBe(2027);
    });
  });

  it('화면에 쓰는 숫자 모양', () => {
    expect(formatPercent(0.0475)).toBe('4.75%');
    expect(formatPercent(0.03595)).toBe('3.595%');
    expect(formatPercent(0.139)).toBe('13.9%');
    expect(formatManwon(6_590_000)).toBe('659만원');
  });
});
