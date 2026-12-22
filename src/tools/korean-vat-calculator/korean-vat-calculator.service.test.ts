import { describe, expect, it } from 'vitest';
import { calcFromSupply, calcFromTotal, parseAmount } from './korean-vat-calculator.service';

describe('부가세 계산기', () => {
  it('여러 가지로 적은 금액을 읽는다', () => {
    const cases: Record<string, number> = {
      '1,000,000원': 1000000,
      '₩10,000': 10000,
      '금 10,000원정': 10000,
      '5,000-': 5000,
      '100,000원(부가세 별도)': 100000,
      '110만': 1100000,
      '1.5만': 15000,
      '3만 5000': 35000,
      '3만 5천': 35000,
      '1억 2,000만': 120000000,
      '1억2천만원': 120000000,
      '2천5백만': 25000000,
      '5천': 5000,
      '천만원': 10000000,
      '만원': 10000,
      '3백5십': 350,
      '직원 급여 3,000,000원.': 3000000,
    };
    Object.entries(cases).forEach(([text, amount]) => expect(parseAmount(text), text).toBe(amount));
  });

  it('한글로 적은 금액을 읽는다', () => {
    const cases: Record<string, number> = {
      '이백만원': 2000000,
      '오만원': 50000,
      '오 만 원': 50000,
      '만 오천원': 15000,
      '십일만원': 110000,
      '삼천육백만원': 36000000,
      '일억 이천만원': 120000000,
      '일금 이백이십만원정': 2200000,
      '오만오천오백오십오원': 55555,
      '오만오천오백오십오': 55555,
      '구십팔만칠천육백오십사원': 987654,
      '100,000원 이상': 100000,
      '100,000원이': 100000,
    };
    Object.entries(cases).forEach(([text, amount]) => expect(parseAmount(text), text).toBe(amount));
  });

  it('억 뒤에 만을 빼고 적어도 읽는다', () => {
    const cases: Record<string, number> = {
      '1억 5천': 150000000,
      '1억 5천원': 150000000,
      '1억 2천5백': 125000000,
      '일억오천': 150000000,
      '1억 5000': 150000000,
      '1억 5,000': 150000000,
      '1억 5,000원': 100005000,
      '1억 50,000': 100050000,
      '1억': 100000000,
    };
    Object.entries(cases).forEach(([text, amount]) => expect(parseAmount(text), text).toBe(amount));
  });

  it('못 읽는 글은 0으로 본다', () => {
    ['', '없음', '-5000', '1만 2억', '1.2.3', '100-200'].forEach(text => expect(parseAmount(text), text).toBe(0));
  });

  it('전각 숫자를 읽고, 세 자리마다 찍은 점은 쉼표로 본다', () => {
    const cases = { '５０만원': 500000, '１，１００，０００': 1100000, '400.000': 400000, '1.200.000원': 1200000, '1.5만': 15000, '2.75': 3, '1200.50': 1201 };
    Object.entries(cases).forEach(([text, amount]) => expect(parseAmount(text), text).toBe(amount));
  });

  it('금액이 둘 적힌 글은 읽지 않는다', () => {
    ['100,000원 (부가세 10,000원)', '100,000원(부가세 10% 별도)', '일금 이백이십만원정 (₩2,200,000)', '220만 (2,200,000)', '2,200,000원 (이백이십만원)'].forEach(text => expect(parseAmount(text), text).toBe(0));
  });

  it('날짜나 횟수가 섞인 글은 읽지 않는다', () => {
    ['1월 50만원', '3회 50만원', '50만 3회', '12/28 40만원', '2명 30만원', '10% 1,000,000', '1,100,000VAT10%'].forEach(text => expect(parseAmount(text), text).toBe(0));
    const cases: Record<string, number> = { '월 1,100,000원': 1100000, '1,100,000원/월': 1100000, '30만/명': 300000, '1,000,000 입금': 1000000, '1,100,000 (VAT 포함)': 1100000, '1 000 000': 1000000 };
    Object.entries(cases).forEach(([text, amount]) => expect(parseAmount(text), text).toBe(amount));
  });

  it('부가세를 나누고 더한다', () => {
    expect(calcFromTotal(1000000)).toEqual({ supply: 909091, vat: 90909, total: 1000000 });
    expect(calcFromSupply(12345)).toEqual({ supply: 12345, vat: 1235, total: 13580 });
  });
});
