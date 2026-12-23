import { describe, expect, it } from 'vitest';
import { FREE, JOBS, about, cut, general, said, simple } from './vat-calc.js';

const pay = sum => cut(sum.due);

describe('일반과세자', () => {
  it.each([
    ['옷가게', { sales: 66e6, card: 55e6, cost: 33e6, notice: 800e3 }, 1485000],
    ['식당', { sales: 66e6, card: 60.5e6, cost: 22e6, notice: 500e3, food: 12e6 }, 1722670],
    ['식당이 식재료를 비움', { sales: 66e6, card: 60.5e6, cost: 22e6, notice: 500e3 }, 2713500],
    ['우리 예시 장부', { sales: 61146000, card: 38460000, cost: 27797760, food: 4950400 }, 2122930],
    ['우리 예시 장부가 식재료를 비움', { sales: 61146000, card: 38460000, cost: 27797760 }, 2531670],
    ['거래처에만 납품', { sales: 110e6, cost: 77e6, notice: 1200e3 }, 1800000],
    ['식재료 한도 75%', { sales: 110e6, card: 99e6, cost: 22e6, food: 80e6 }, 520340],
    ['식재료 한도 70%', { sales: 110000011, card: 99e6, cost: 22e6, food: 80e6 }, 933180],
    ['식재료 109분의 9', { sales: 220e6, card: 198e6, cost: 55e6, food: 100e6 }, 4169120],
    ['식재료 108분의 8', { sales: 220000011, card: 198e6, cost: 55e6, food: 100e6 }, 5018590],
    ['카드 몫이 1,000만 원에 1원 모자람', { sales: 880e6, card: 769230769, cost: 550e6 }, 20000000],
    ['카드 몫이 꼭 1,000만 원', { sales: 880e6, card: 769230770, cost: 550e6 }, 20000000],
    ['카드 몫이 1,000만 원을 넘음', { sales: 880e6, card: 800e6, cost: 550e6 }, 20000000],
    ['판 것이 없음', { sales: 0 }, 0],
    ['끝수를 버림', { sales: 12345678 }, 1122330],
  ])('%s', (_, input, answer) => {
    expect(pay(general(input))).toBe(answer);
  });

  it('빼는 차례대로 원 단위까지 나눠 준다', () => {
    expect(general({ sales: 66e6, card: 60.5e6, cost: 22e6, notice: 500e3, food: 12e6 })).toEqual({
      out: 6000000, paid: 2000000, meal: 990825, tax: 3009175, card: 786500, notice: 500000, due: 1722675, foodCut: false, cardCut: false,
    });
  });

  it('카드 몫은 이번 세금까지만 빼고, 고지서가 더 많으면 0보다 작게 나온다', () => {
    const sum = general({ sales: 88e6, card: 88e6, cost: 77e6, notice: 600e3 });
    expect([sum.tax, sum.card, sum.cardCut, pay(sum)]).toEqual([1000000, 1000000, true, -600000]);
  });

  it('산 것이 더 많으면 세금이 0보다 작고 카드 몫은 빼지 않는다', () => {
    const sum = general({ sales: 22e6, card: 22e6, cost: 55e6 });
    expect([sum.tax, sum.card, pay(sum)]).toEqual([-3000000, 0, -3000000]);
  });

  it('식재료를 한도까지만 넣었는지 알려 준다', () => {
    expect([80e6, 75e6].map(food => general({ sales: 110e6, food }).foodCut)).toEqual([true, false]);
  });
});

describe('간이과세자', () => {
  it.each([
    ['음식점', { rate: 15, sales: 80e6, card: 70e6, cost: 30e6 }, 140000],
    ['미용실, 7월에 낸 돈이 있음', { rate: 30, sales: 90e6, card: 60e6, cost: 20e6, paid: 600e3 }, 1220000],
    ['꼭 4,800만 원', { rate: 15, sales: 48e6, card: 40e6, cost: 10e6 }, 150000],
    ['4,800만 원에 1원 모자람', { rate: 15, sales: 47999999, card: 40e6, cost: 10e6 }, 0],
    ['7월에 열어 2,400만 원', { rate: 15, sales: 24e6, card: 20e6, cost: 5e6, opened: 7 }, 75000],
    ['7월에 열어 2,400만 원에 1원 모자람', { rate: 15, sales: 23999999, card: 20e6, cost: 5e6, opened: 7 }, 0],
    ['7월에 열어 3,000만 원', { rate: 15, sales: 30e6, card: 20e6, cost: 5e6, opened: 7 }, 165000],
    ['12월에 열어 400만 원', { rate: 15, sales: 4e6, opened: 12 }, 60000],
    ['빼는 돈이 세금보다 많음', { rate: 15, sales: 50e6, card: 50e6, cost: 40e6 }, 0],
    ['7월에 낸 돈이 더 많음', { rate: 15, sales: 55e6, card: 50e6, cost: 10e6, paid: 500e3 }, -375000],
  ])('%s', (_, input, answer) => {
    expect(pay(simple(input))).toBe(answer);
  });

  it('1년이 안 되면 1년 치로 늘려 4,800만 원과 견준다', () => {
    const sum = simple({ rate: 15, sales: 23999999, opened: 7 });
    expect([sum.free, sum.year]).toEqual([true, 47999998]);
    expect(simple({ rate: 15, sales: FREE }).free).toBe(false);
  });

  it('빼는 돈은 세금까지만이라, 보이는 줄을 더하고 빼면 답이 된다', () => {
    for (const { rate } of JOBS) {
      const sum = simple({ rate, sales: 50e6, card: 50e6, cost: 45e6 });
      expect(sum.out - sum.paid - sum.card - sum.notice).toBe(sum.due);
      expect(sum.due).toBeGreaterThanOrEqual(0);
    }
    expect(simple({ rate: 15, sales: 50e6, card: 50e6, cost: 40e6 })).toMatchObject({ out: 750000, paid: 200000, card: 550000, cardCut: true });
  });

  it('7월부터 12월 사이에 열었거나 바뀌었으면 7월에 낸 돈을 빼지 않는다', () => {
    const at = opened => simple({ rate: 30, sales: 90e6, paid: 600e3, opened }).notice;
    expect([0, 6, 7, 12].map(at)).toEqual([600000, 600000, 0, 0]);
  });
});

describe('금액을 말로', () => {
  it.each([
    [66e6, '6,600만 원'],
    [61146000, '6,114만 6,000원'],
    [120e6, '1억 2,000만 원'],
    [100e6, '1억 원'],
    [100000500, '1억 500원'],
    [9500, '9,500원'],
    [0, '0원'],
  ])('%s', (n, words) => {
    expect(said(n)).toBe(words);
  });

  it.each([
    [990, '1,000원 미만'],
    [1000, '약 1,000원'],
    [75000, '약 7만 5,000원'],
    [99490, '약 9만 9,000원'],
    [99500, '약 10만 원'],
    [1485000, '약 149만 원'],
    [1722670, '약 172만 원'],
    [123456780, '약 1억 2,346만 원'],
  ])('어림 %s', (n, words) => {
    expect(about(n)).toBe(words);
  });

  it('10원 미만을 버릴 때 -0 이 나오지 않는다', () => {
    expect([-9, 9, -375005].map(cut)).toEqual([0, 0, -375000]);
  });
});
