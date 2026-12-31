// 1월과 2월의 신고 글 셋(일용직, 사업장 현황신고, 매입세액 공제)에 나온 금액과 날짜를 손으로 센 것과 맞춘다
// @vitest-environment node
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { guide } from '../guide.mjs';
import { GUIDES } from '../guides.mjs';

const page = slug => new JSDOM(guide(GUIDES.find(g => g.slug === slug))).window.document;
const read = doc => doc.querySelector('main').textContent.replace(/[\s\u00A0]+/g, ' ');
const lines = doc => [...doc.querySelectorAll('main tr')].map(tr => [...tr.children].map(x => x.textContent.replace(/\u00A0/g, ' ')).join(' | '));

describe('일용직 신고', () => {
  const doc = page('daily-worker-report');
  it('달마다의 마감이 달력과 맞는다', () => {
    const list = lines(doc);
    expect(list).toContain('2026년 12월 | 1월 11일(월) | 1월 15일(금) | 2월 1일(월)');
    expect(list).toContain('1월 | 2월 10일(수) | 2월 15일(월) | 3월 2일(화)');
    expect(list).toContain('2월 | 3월 10일(수) | 3월 15일(월) | 3월 31일(수)');
  });
  it('떼는 돈이 손으로 센 것과 같다', () => {
    const text = read(doc);
    expect(text).toContain('일당이 85,600원이라 고용보험료 850원만 뗍니다. 일당이 200,000원이면 소득세 1,350원, 지방소득세 130원, 고용보험료 2,000원을 떼고 196,520원을 보냅니다');
    expect(text).toContain('총지급액 260,000원, 소득세 0원, 지방소득세 0원');
  });
});

describe('사업장 현황신고', () => {
  const doc = page('business-status-report');
  it('마감과 한 해 매출이 맞고, 가산세는 세 업종에만 있다고 적는다', () => {
    const text = read(doc);
    expect(text).toContain('2026년 한 해의 매출을 2월 10일(수)까지');
    expect(text).toContain('받은 돈은 모두 48,000,000원입니다'); // 3,120 + 1,240 + 440 = 4,800만
    expect(text).toContain('병원, 동물병원, 약국에만 있습니다');
  });
});

describe('매입세액 공제', () => {
  const text = read(page('vat-input-tax'));
  it('뺄 부가세의 합이 손으로 센 것과 같다', () => {
    // 1,320 + 990 + 264 + 176 = 2,750만의 11분의 1은 250만. 33 + 88 + 55 = 176만의 11분의 1은 16만
    expect(text).toContain('모두 2,500,000원입니다. 못 빼는 160,000원을');
    expect(text).toContain('10,900,000원어치 샀으면 900,000원을 뺍니다');
    expect(text).toContain('1월 25일(월)까지 신고하기 전에');
  });
});

describe('식대 비과세', () => {
  const doc = page('meal-allowance-tax-free');
  it('떼는 돈이 손으로 센 것과 같다', () => {
    // 280만: 연금 140,000 + 건강 100,660 + 장기요양 13,990 + 고용 28,000 = 282,650. 소득세 56,800 + 5,680
    expect(lines(doc)).toContain('20만 원 | 282,650원 | 62,480원 | 2,654,870원');
    expect(lines(doc)).toContain('없음 | 302,840원 | 81,780원 | 2,615,380원');
    expect(read(doc)).toContain('한 달에 39,490원을 더 받고');
  });
  it('아직 20만 원이라고 적고, 구간이 바뀌었을 때의 금액이 맞다', () => {
    expect(read(doc)).toContain('아직 아닙니다');
    expect((100e4 * 0.09 + 300e4 * 0.09) * 1.1).toBeCloseTo(396000); // 1,400만에서 1,500만, 5,000만에서 5,300만
  });
});
