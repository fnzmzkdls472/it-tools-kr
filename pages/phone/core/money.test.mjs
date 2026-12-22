import { describe, expect, it } from 'vitest';
import { comma, cut, read, round, tax } from './money.js';

describe('money', () => {
  it('반올림은 0 에서 먼 쪽으로 간다', () => {
    expect([2.5, -2.5, 2.4, -2.4, 0.5, -0.5].map(round)).toEqual([3, -3, 2, -2, 1, -1]);
    expect(Object.is(round(-0.2), 0)).toBe(true);
  });

  it('버림은 0 쪽으로 간다', () => {
    expect([2.9, -2.9, 0.9, 7].map(cut)).toEqual([2, -2, 0, 7]);
    expect(Object.is(cut(-0.9), 0)).toBe(true);
  });

  it('소수 계산의 꼬리를 15자리에서 끊는다', () => {
    expect(round(1.005 * 1000)).toBe(1005);
    expect(round(0.285 * 100)).toBe(29); // 28.499999999999996
    expect(cut(4.35 * 100)).toBe(435); // 434.99999999999994
    expect(round(-1.005 * 100)).toBe(-101);
  });

  it('부가세 별도, 포함, 적지 않음', () => {
    expect(tax(98000, { vat: 'out' })).toEqual({ supply: 98000, tax: 9800, total: 107800 });
    expect(tax(11000, { vat: 'in' })).toEqual({ supply: 10000, tax: 1000, total: 11000 });
    expect(tax(98000, { vat: 'none' })).toEqual({ supply: 98000, tax: 0, total: 98000 });
  });

  it('면세는 세액이 0 이다', () => {
    expect(tax(27000, { vat: 'out', free: true })).toEqual({ supply: 27000, tax: 0, total: 27000 });
    expect(tax(27000, { vat: 'in', free: true })).toEqual({ supply: 27000, tax: 0, total: 27000 });
  });

  it('세액의 원 미만을 버리거나 반올림한다. 반품도 같다', () => {
    expect(tax(1235, { vat: 'out' }).tax).toBe(123);
    expect(tax(1235, { vat: 'out', up: true }).tax).toBe(124);
    expect(tax(-1235, { vat: 'out' }).tax).toBe(-123);
    expect(tax(-1235, { vat: 'out', up: true }).tax).toBe(-124);
    expect(tax(1000, { vat: 'in' })).toEqual({ supply: 910, tax: 90, total: 1000 });
    expect(tax(1000, { vat: 'in', up: true })).toEqual({ supply: 909, tax: 91, total: 1000 });
  });

  it('사람이 적은 숫자를 읽는다', () => {
    expect(['1,200', ' 1200원 ', '0.5', '.5', '12.', '-3', '１２', '0'].map(read)).toEqual([1200, 1200, 0.5, 0.5, 12, -3, 12, 0]);
    expect(read('1.23456')).toBe(1.235);
    expect([read(''), read('  '), read(null), read(undefined)]).toEqual([null, null, null, null]);
    expect(['세 개', '1.2.3', '12a', '-', '.'].map(read)).toEqual([Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN]);
  });

  it('말하듯 적은 만과 천도 읽는다', () => {
    expect(['18만원', '18만 원', '3만5천', '3만 5,500원', '1.5만', '5천원', '1억2000만', '-2만'].map(read)).toEqual([180000, 180000, 35000, 35500, 15000, 5000, 120000000, -20000]);
    // 잘못 읽느니 못 읽었다고 한다
    expect(['만원', '2천만', '3백만', '5천3만', '십만', '18만원정'].map(read)).toEqual(Array(6).fill(Number.NaN));
  });

  it('쉼표를 넣는다', () => {
    expect([0, 999, 1000, 1234567, -6450, 1234.5, -0.375].map(comma)).toEqual(['0', '999', '1,000', '1,234,567', '-6,450', '1,234.5', '-0.375']);
  });
});
