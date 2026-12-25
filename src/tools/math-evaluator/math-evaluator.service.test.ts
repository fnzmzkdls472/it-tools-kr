import { describe, expect, it } from 'vitest';
import { solve, tidy } from './math-evaluator.service';

const answer = (text: string) => solve(text).at(-1)?.answer;

describe('수식 계산기', () => {
  it('한국에서 적는 대로 적어도 계산한다', () => {
    expect(answer('1,250,000 × 3')).toBe('3,750,000');
    expect(answer('1,250,000원 × 3개 =')).toBe('3,750,000');
    expect(answer('₩35,000 ÷ 7')).toBe('5,000');
    expect(answer('（４５００＋３８００）× 12')).toBe('99,600');
    expect(answer('3x4')).toBe('12');
    expect(answer('5² + 3³')).toBe('52');
    expect(answer('√16 + √(9)')).toBe('7');
  });

  it('퍼센트를 더하고 뺀다', () => {
    expect(answer('30000 + 10%')).toBe('33,000');
    expect(answer('35000 - 20%')).toBe('28,000');
    expect(answer('250000 * 15%')).toBe('37,500');
    expect(answer('132000 / 1.1')).toBe('120,000');
  });

  it('쪽에 적어 둔 다른 예도 그대로 나온다', () => {
    expect(answer('2^10')).toBe('1,024');
    expect(answer('sqrt(2)')).toBe('1.4142135623731');
    expect(answer('sin(30 deg)')).toBe('0.5');
    expect(answer('5.4 inch to cm')).toBe('13.716 cm');
  });

  it('뒷자리에 부스러기가 남지 않고, 큰 정수는 한 자리도 바뀌지 않는다', () => {
    expect(answer('0.1 + 0.2')).toBe('0.3');
    expect(answer('123456789012345 + 0')).toBe('123,456,789,012,345');
    expect(answer('9007199254740991')).toBe('9,007,199,254,740,991');
    expect(answer('-1234567.5')).toBe('-1,234,567.5');
  });

  it('함수 안의 쉼표는 두 수를 가르는 것으로 읽는다', () => {
    expect(tidy('max(1,250)')).toBe('max(1,250)');
    expect(answer('max(1,250)')).toBe('250');
    expect(answer('round(1234.567, 1)')).toBe('1,234.6');
    expect(answer('0x1F')).toBe('31');
  });

  it('줄마다 답을 내고 앞줄의 이름을 다음 줄에서 쓴다', () => {
    expect(solve('a = 4500\na * 12\n\n').map(line => line.answer)).toEqual(['4,500', '54,000']);
    expect(solve('')).toEqual([]);
  });

  it('계산할 수 없는 식에서 멈추지 않는다', () => {
    expect(solve('3 +').map(line => line.answer)).toEqual(['']);
    expect(answer('100 / 0')).toBe('0으로 나눌 수 없습니다');
    expect(answer('0 / 0')).toBe('답이 정해지지 않는 식입니다');
    expect(answer('f(x) = x')).toBe('');
    expect(solve('가나다\n1+1').map(line => line.answer)).toEqual(['', '2']);
  });
});
