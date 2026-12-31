// 직원의 연말정산. 금액은 소득세법의 표를 보고 손으로 센 것이다
import { describe, expect, it } from 'vitest';
import { differ, monthly, yearTax } from './settle-calc.js';

describe('한 해의 소득세', () => {
  it('차례대로 셈한다', () => {
    // 1,500만 원: 공제 350만 + 1,000만의 40% = 750만, 본인 150만을 빼면 600만, 6% 는 36만, 그 55% 와 13만을 뺀다
    expect(yearTax(15000000)).toEqual({ pay: 15000000, work: 7500000, off: { self: 1500000, family: 0, pension: 0, dues: 0 }, base: 6000000, whole: 360000, credit: 198000, kid: 0, plain: 130000, due: 32000 });
  });

  it('세금보다 많이 빼지는 않는다', () => {
    // 1,000만 원: 공제 550만, 300만의 6% 는 18만, 9만 9천을 빼면 8만 1천이 남아서 표준세액공제도 8만 1천만 뺀다
    expect(yearTax(10000000)).toMatchObject({ work: 5500000, base: 3000000, whole: 180000, credit: 99000, plain: 81000, due: 0 });
  });

  it.each([
    [0, 0],
    [5000000, 0], // 350만을 빼면 150만이고, 본인 공제를 빼면 0
    [10000000, 0], // 세금 매길 돈 300만, 18만 - 9만 9천 - 13만
    [13500000, 7700], // 공제 690만, 510만 → 30만 6천 - 16만 8,300 - 13만
    [30000000, 682500], // 공제 975만, 1,875만 → 155만 2,500 - 한도 74만 - 13만
    [50000000, 3387500], // 공제 1,225만, 3,625만 → 417만 7,500 - 한도 66만 - 13만
    [100000000, 13710000], // 공제 1,475만, 8,375만 → 1,434만 - 한도 50만 - 13만
    [400000000, 125130000], // 공제는 2,000만까지. 3억 7,850만 → 9,406만 + 7,850만의 40% = 1억 2,546만 - 20만 - 13만
  ])('급여 %i원이면 %i원', (pay, due) => {
    expect(yearTax(pay).due).toBe(due);
  });
});

describe('공제신고서를 낸 분', () => {
  const YEAR = 36000000; // 300만 원씩 열두 달. 공제 1,065만, 본인을 빼면 2,385만
  const PAID = { pension: 1710000, dues: 1788240 };

  it('내지 않았으면 본인 공제와 표준세액공제만 넣는다', () => {
    // 84만 + 985만의 15% = 231만 7,500, 한도 74만 - 300만의 0.8% = 71만 6천, 13만
    expect(yearTax(YEAR)).toMatchObject({ base: 23850000, whole: 2317500, credit: 716000, kid: 0, plain: 130000, due: 1471500 });
  });

  it('국민연금은 표준세액공제와 함께 뺀다', () => {
    // 2,385만 - 171만 = 2,214만 → 84만 + 814만의 15% = 206만 1천
    expect(yearTax(YEAR, { pension: 1710000 })).toMatchObject({ off: { self: 1500000, pension: 1710000, dues: 0 }, base: 22140000, whole: 2061000, plain: 130000, due: 1215000 });
  });

  it('보험료를 빼면 표준세액공제가 없다. 세금이 적은 쪽으로 한다', () => {
    // 2,214만 - 178만 8,240 = 2,035만 1,760 → 84만 + 635만 1,760의 15%(95만 2,764) = 179만 2,764 - 71만 6천
    expect(yearTax(YEAR, PAID)).toMatchObject({ off: { dues: 1788240 }, base: 20351760, whole: 1792764, plain: 0, due: 1076764 });
    // 보험료가 적으면 13만 원이 낫다: 80만의 15% 는 12만
    expect(yearTax(YEAR, { dues: 800000 })).toMatchObject({ off: { dues: 0 }, plain: 130000, due: 1471500 });
    // 87만의 15% 는 13만 500
    expect(yearTax(YEAR, { dues: 870000 })).toMatchObject({ off: { dues: 870000 }, plain: 0, due: 1471000 });
  });

  it('가족은 한 명에 150만 원이고, 자녀는 세금에서 더 뺀다', () => {
    // 2,385만 - 450만 = 1,935만 → 84만 + 535만의 15% = 164만 2,500 - 71만 6천 = 92만 6,500
    expect(yearTax(YEAR, { family: 3 })).toMatchObject({ off: { family: 4500000 }, base: 19350000, whole: 1642500, due: 796500 });
    expect([1, 2, 3, 4].map(kids => yearTax(YEAR * 2, { family: 4, kids }).kid)).toEqual([250000, 550000, 950000, 1350000]);
    expect(yearTax(YEAR, { family: 3, kids: 2 })).toMatchObject({ kid: 550000, plain: 130000, due: 246500 });
    expect(yearTax(YEAR, { family: 4, kids: 3 })).toMatchObject({ kid: 701500, plain: 0, due: 0 }); // 남은 세금까지만 뺀다: 1,785만 → 141만 7,500 - 71만 6천 = 70만 1,500
  });

  it('남은 돈보다 많이 빼지 않는다', () => {
    // 600만: 공제 390만, 남은 210만에서 본인 150만을 빼면 60만
    expect(yearTax(6000000, { family: 2, pension: 300000, dues: 200000 })).toMatchObject({ off: { self: 1500000, family: 600000, pension: 0, dues: 0 }, base: 0, due: 0 });
  });
});

describe('달마다 같은 급여를 받은 분에게서 그동안 뗀 것', () => {
  it('국민연금은 그달의 상한과 하한으로 셈한다. 상한은 2026년 7월에 637만 원에서 659만 원이 되었다', () => {
    const pension = (pay, many, last) => monthly({ pay, many, last, year: 2026 }).pension;
    expect(pension(7000000, 6, 6)).toBe(302570 * 6); // 6,370,000의 4.75%
    expect(pension(7000000, 6, 12)).toBe(313020 * 6); // 6,590,000의 4.75%
    expect(pension(7000000, 12)).toBe(302570 * 6 + 313020 * 6); // 달을 적지 않으면 12월까지다
    expect(pension(7000000, 2, 7)).toBe(302570 + 313020);
    expect(pension(300000, 2, 7)).toBe(19000 + 19470); // 하한 40만 원과 41만 원
    expect(pension(3000000, 12)).toBe(142500 * 12); // 상한과 하한 사이면 그대로다
  });

  it('마지막 달의 급여가 다르면 세금과 고용보험은 그 급여로 셈한다', () => {
    const [whole, part] = [3000000, 1500000].map(end => monthly({ pay: 3000000, many: 3, last: 5, end, year: 2027 }));
    expect(whole).toMatchObject({ won: 9000000, tax: 74350 * 3, local: 7430 * 3, pension: 450000 });
    expect(part).toMatchObject({ won: 7500000, pension: 450000 }); // 국민연금은 신고한 급여로 뗀다
    expect(whole.dues - part.dues).toBe(15000); // 고용보험 1%
  });
});

describe('그동안 뗀 것과 견주기', () => {
  it('많이 뗐으면 돌려준다', () => {
    expect(differ(32000, { tax: 213600, local: 21360 })).toEqual({ tax: -181600, local: -18160 });
    expect(differ(0, { tax: 0, local: 0 })).toEqual({ tax: 0, local: 0 });
  });

  it('10원 미만은 버린다', () => {
    expect(differ(32017, { tax: 213600, local: 21360 })).toEqual({ tax: -181580, local: -18150 });
  });

  it('더 뗄 소득세가 1,000원이 안 되면 떼지 않는다', () => {
    expect(differ(100000, { tax: 99010, local: 9900 })).toEqual({ tax: 0, local: 0 });
    expect(differ(100000, { tax: 99000, local: 9900 })).toEqual({ tax: 1000, local: 100 });
  });

  it('소득세를 돌려주면서 지방소득세 몇십 원을 더 떼지는 않는다. 지방소득세를 덜 뗐으면 그만큼 더 뗀다', () => {
    expect(differ(100000, { tax: 100100, local: 9940 })).toEqual({ tax: -100, local: 0 });
    expect(differ(100000, { tax: 200000, local: 9010 })).toEqual({ tax: -100000, local: 0 });
    expect(differ(100000, { tax: 200000, local: 9000 })).toEqual({ tax: -100000, local: 1000 });
    expect(differ(100000, { tax: 99500, local: 0 })).toEqual({ tax: 0, local: 10000 });
  });
});
