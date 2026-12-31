// @vitest-environment node
import { describe, expect, it } from 'vitest';
import corrected from './corrected-tax-invoice.mjs';
import late, { DUES } from './tax-invoice-deadline.mjs';

const texts = guide => guide.blocks.map(x => x.html).join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('세금계산서 글 둘', () => {
  it('마감은 다음 달 10일이고, 쉬는 날이면 그다음 날이다', () => {
    expect(DUES[0]).toEqual(['2026-12', '2027-01-11']); // 10일이 일요일
    expect(DUES[3]).toEqual(['2027-03', '2027-04-12']); // 10일이 토요일
    expect(DUES[9]).toEqual(['2027-09', '2027-10-12']); // 일요일, 11일은 한글날의 대체공휴일
    expect(DUES).toHaveLength(12);
  });
  it('가산세의 보기는 300만 원에 1%, 2%, 0.5%를 곱한 것이다', () => {
    const text = texts(late);
    ['1월 11일까지 없음 없음', '1월 25일까지 1% 30,000원 0.5% 15,000원', '그 뒤 2% 60,000원'].forEach(x => expect(text).toContain(x));
  });
  it('수정세금계산서는 까닭마다 날짜가 다르다', () => {
    const text = texts(corrected);
    expect(text).toContain('모두 빼는 것 한 장 깨진 날 다음 달 10일');
    expect(text).toContain('빼는 것 한 장, 바른 것 한 장 처음 날짜 알게 되면 바로');
  });
});
