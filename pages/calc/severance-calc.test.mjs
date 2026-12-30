// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { quarter, retireTax, severance, yearsOf } from './severance-calc.js';

const spans = last => quarter(last).map(x => `${x.from}~${x.to} ${x.days}/${x.of}`);
const FULL = { first: '2026-01-05', last: '2027-01-31', way: 'hour', wage: 10700, week: 40 };

describe('석 달', () => {
  it('마지막으로 일한 날에서 거꾸로 세고 달마다 나눈다', () => {
    expect(spans('2027-01-15')).toEqual(['2026-10-16~2026-10-31 16/31', '2026-11-01~2026-11-30 30/30', '2026-12-01~2026-12-31 31/31', '2027-01-01~2027-01-15 15/31']);
    expect(spans('2027-01-31')).toEqual(['2026-11-01~2026-11-30 30/30', '2026-12-01~2026-12-31 31/31', '2027-01-01~2027-01-31 31/31']);
  });

  it('석 달 앞에 같은 날이 없으면 그달의 말일부터다', () => {
    // 고용노동부 답변: 퇴직일이 5월 31일이면 2월 28일(윤년은 29일)부터다
    expect(spans('2027-05-30')).toEqual(['2027-02-28~2027-02-28 1/28', '2027-03-01~2027-03-31 31/31', '2027-04-01~2027-04-30 30/30', '2027-05-01~2027-05-30 30/31']);
    expect(spans('2028-05-30')[0]).toBe('2028-02-29~2028-02-29 1/29');
    expect(spans('2027-05-29')[0]).toBe('2027-02-28~2027-02-28 1/28');
  });
});

describe('고용노동부의 예제', () => {
  // https://www.moel.go.kr/retirementpayCal.do 의 예제: 기본급 200만 원, 수당 36만 원, 상여금 한 해 400만 원, 연차수당 6만 원씩 5일
  const official = { first: '2014-10-02', last: '2017-09-15', way: 'month', wage: 2360000, week: 40, bonus: 4000000, loose: true, leave: 300000 };

  it('1,080일을 다닌 분의 퇴직금 7,868,434원이 그대로 나온다', () => {
    const r = severance(official);
    expect([r.days, r.span, r.sum, r.average.toFixed(2), r.byUsual, r.pay]).toEqual([1080, 92, 8155000, '88641.30', true, 8018772]);
    expect(Math.ceil(r.average * 30 * r.days / 365)).toBe(7868434);
  });

  it('월급을 한 달 시간으로 나눈 통상임금이 더 적으면 평균임금으로 센다', () => {
    const r = severance({ ...official, week: 48 }); // 한 주 48시간의 몫이 월급에 모두 들어 있으면
    expect([r.month, Math.round(r.usual), r.byUsual, r.pay]).toEqual([243, 77695, false, 7868434]);
  });
});

describe('하루치', () => {
  const day = (more = {}) => {
    const { one, usual, average, byUsual, pay } = severance({ ...FULL, ...more });
    return [one, Math.round(usual * 100) / 100, Math.round(average * 100) / 100, byUsual, pay];
  };

  it('더 얹어 준 돈이 없으면 통상임금이 더 많아서 그것으로 센다', () => {
    // 392일. 평균은 48시간 × 10,700원 ÷ 7일, 통상은 8시간 × 10,700원. 석 달치는 달마다 원 미만을 올려서 아주 조금 많다
    expect(day()).toEqual([480, 85600, 73371.45, true, 2757962]);
    expect(day({ way: 'month', wage: 3000000 })).toEqual([480, 114832.54, 97826.09, true, 3699810]);
  });

  it('짧게 일하면 한 주 시간을 닷새로 나눈다. 엿새 나오면 여섯으로 나눈다', () => {
    expect(day({ week: 20 }).slice(0, 2)).toEqual([240, 42800]);
    expect(day({ week: 15 }).slice(0, 2)).toEqual([180, 32100]);
    expect(day({ week: 33, six: true }).slice(0, 2)).toEqual([330, 58850]);
    expect(day({ week: 20, way: 'month', wage: 1200000 }).slice(0, 2)).toEqual([240, 46153.85]); // 한 달 104시간
  });

  it('주휴수당이 든 시급은 그만큼 빼고 센다', () => {
    expect(day({ week: 20, wage: 12840, packed: true })).toEqual(day({ week: 20 }));
  });

  it('한 주 40시간을 넘겨 정했으면 하루치는 8시간이고, 평균임금이 더 많아진다', () => {
    // 54시간 + 주휴 8시간 = 62시간치를 7로 나눈다
    expect(day({ week: 54, six: true })).toEqual([480, 85600, 94771.45, false, 3053459]);
    // 5명 이상이면 넘은 14시간의 절반을 더 얹어 준다
    expect(day({ week: 54, six: true, five: true })[2]).toBe(105471.45);
    // 월급에 54시간의 몫이 모두 들어 있으면 한 달 269시간, 5명 이상이면 300시간으로 나눈다
    const month = { way: 'month', wage: 2800000, week: 54, six: true };
    expect([severance({ ...FULL, ...month }).month, day(month)]).toEqual([269, [480, 83271.38, 91304.35, false, 2941752]]);
    expect(severance({ ...FULL, ...month, five: true }).month).toBe(300);
  });

  it('준 금액을 적은 달은 그 금액으로, 적지 않은 달은 정한 대로 센다', () => {
    const r = severance({ ...FULL, way: 'month', wage: 3000000, paid: { '2026-12-01': 5000000, '2027-01-01': 0 } });
    expect(r.list.map(x => [x.from, x.plain, x.own, x.won])).toEqual([['2026-11-01', 3000000, false, 3000000], ['2026-12-01', 3000000, true, 5000000], ['2027-01-01', 3000000, true, 0]]);
    expect([r.sum, r.span]).toEqual([8000000, 92]);
  });

  it('달의 일부는 월급이면 그달 날수로, 시급이면 한 주치를 7로 나눠 센다', () => {
    expect(severance({ ...FULL, last: '2027-01-15', way: 'month', wage: 3100000 }).list.map(x => x.plain)).toEqual([1600000, 3100000, 3100000, 1500000]);
    expect(severance({ ...FULL, last: '2027-01-15' }).list.map(x => x.plain)).toEqual([1173943, 2201143, 2274515, 1100572]);
  });

  it('정해 놓고 주는 상여금은 두 쪽에 다 들어가고, 실적에 따라 달라지는 것과 연차수당은 평균임금에만 들어간다', () => {
    const plus = more => day({ way: 'month', wage: 3000000, ...more }).slice(1, 3);
    expect(plus({ bonus: 1200000 })).toEqual([118660.29, 101086.96]); // 10만 원 ÷ 209 × 8, 30만 원 ÷ 92
    expect(plus({ bonus: 1200000, loose: true })).toEqual([114832.54, 101086.96]);
    expect(plus({ leave: 1200000 })).toEqual([114832.54, 101086.96]);
    // 40시간보다 길게 일해도 상여금은 209시간으로 나눈다
    expect(severance({ ...FULL, week: 54, bonus: 2508000 }).hour).toBe(11700);
  });
});

describe('다닌 날', () => {
  it('마지막으로 일한 날까지 세고, 1년이 되는 날을 안다', () => {
    const r = severance({ ...FULL, first: '2026-04-01', last: '2027-03-31' });
    expect([r.days, r.turn, r.pay, r.years, r.until]).toEqual([365, '2027-03-31', 2568000, 1, '2027-04-14']);
    expect(severance({ ...FULL, first: '2024-02-29', last: '2025-02-28' })).toMatchObject({ days: 366, turn: '2025-02-28', years: 1 });
  });

  it('14일은 그만둔 날부터 센다', () => {
    // 고용노동부 답변: 12월 15일까지 일했으면 12월 29일까지
    expect(severance({ ...FULL, last: '2026-12-15' }).until).toBe('2026-12-29');
  });

  it('5명이 안 되던 가게는 2010년 12월부터, 2012년까지는 절반으로 센다', () => {
    const old = { ...FULL, first: '2010-01-01' };
    expect(severance({ ...old, small: true })).toMatchObject({ days: 6240, counted: 381 + 5144, years: 17 });
    expect(severance(old)).toMatchObject({ days: 6240, counted: 6240, years: 18 });
    expect(severance({ ...FULL, first: '2012-12-31', small: true }).counted).toBe(5144.5);
    expect(severance({ ...FULL, first: '2013-01-01', small: true }).counted).toBe(5144);
  });

  it('세금에서 쓰는 햇수는 하루만 넘어도 한 해를 더한다', () => {
    expect([yearsOf('2026-01-01', '2026-12-31'), yearsOf('2026-01-01', '2027-01-01'), yearsOf('2026-01-31', '2027-01-30'), yearsOf('2016-03-02', '2027-01-31')]).toEqual([1, 2, 1, 11]);
  });
});

describe('퇴직소득세', () => {
  it('국세청의 예제: 20년을 다니고 1억 원이면 112만 원', () => {
    // https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7880
    expect(retireTax(1e8, 20)).toEqual({ tax: 1120000, local: 112000 });
  });

  it('손으로 셈한 것과 같다', () => {
    // 256만 8천 원, 1년: 한 해치 18,816,000 - 공제 14,489,600 = 4,326,400 × 6% = 259,584 ÷ 12 = 21,632
    expect(retireTax(2568000, 1)).toEqual({ tax: 21630, local: 2160 });
    // 1억 원, 10년: (1억 - 1,500만) ÷ 10 × 12 = 1억 200만 - 6,260만 = 3,940만 → 465만 ÷ 12 × 10
    expect(retireTax(1e8, 10)).toEqual({ tax: 3875000, local: 387500 });
    // 5억 원, 5년: 4억 9,500만 ÷ 5 × 12 = 11억 8,800만 - (1억 5,170만 + 3억 1,080만) = 7억 2,550만 → 2억 6,877만 ÷ 12 × 5
    expect(retireTax(5e8, 5)).toEqual({ tax: 111987500, local: 11198750 });
  });

  it('다닌 햇수로 빼 주는 돈보다 적거나, 세금이 1,000원이 안 되면 떼지 않는다', () => {
    expect(retireTax(900000, 1)).toEqual({ tax: 0, local: 0 });
    expect(retireTax(1666000, 1)).toEqual({ tax: 0, local: 0 });
    // 한 해치 8,400,000 - 공제 8,240,000 = 160,000 × 6% = 9,600 ÷ 12 = 800
    expect(retireTax(1700000, 1)).toEqual({ tax: 0, local: 0 });
    // 한 해치 8,640,000 - 8,384,000 = 256,000 × 6% = 15,360 ÷ 12 = 1,280
    expect(retireTax(1720000, 1)).toEqual({ tax: 1280, local: 120 });
  });
});
