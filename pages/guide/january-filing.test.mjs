// 1월에 많이 찾는 글 셋(간이과세자 부가세, 알바 근로계약서, 4대보험 취득신고)에 나온 금액과 날짜를 손으로 센 것과 맞춘다
// @vitest-environment node
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { guide } from '../guide.mjs';
import { GUIDES } from '../guides.mjs';
import { PEOPLE, weekOf, work } from './part-time-contract.mjs';

const page = slug => new JSDOM(guide(GUIDES.find(g => g.slug === slug))).window.document;
const read = doc => doc.querySelector('main').textContent.replace(/[\s\u00A0]+/g, ' ');
const rows = (doc, id) => [...doc.querySelectorAll(`#${id} ~ figure tr, #${id} tr`)].map(tr => [...tr.children].map(x => x.textContent.replace(/\u00A0/g, ' ')));

describe('간이과세자 부가세 신고', () => {
  const doc = page('simple-vat-return');
  const text = read(doc);
  it('낼 돈은 손으로 센 것과 같다', () => {
    // 6,240만 × 15% × 10% = 936,000. 2,310만 × 0.5% = 115,500. 5,480만 × 1.3% = 712,400. 936,000 - 115,500 - 5,000 - 712,400
    for (const part of ['936,000원입니다', '115,500원을 뺍니다', '712,400원을 뺍니다', '5,000원을 더 뺍니다', '낼 돈은 103,100원입니다']) {
      expect(text).toContain(part);
    }
  });
  it('중간에 문을 연 가게의 기준은 4,800만 원을 달로 나눈 것이다', () => {
    const list = rows(doc, 'opened').map(row => row.join(' '));
    for (const line of ['3월 10달 4,000만 원', '6월 7달 2,800만 원', '9월 4달 1,600만 원', '11월 2달 800만 원']) {
      expect(list).toContain(line);
    }
    expect(text).toContain('1,700만 원을 팔았으면 4,800만 원에 한참 못 미치지만, 1년치로 늘리면 5,100만 원');
  });
  it('마감 날과 계산기로 가는 길이 있다', () => {
    expect(text).toContain('2026년 1월부터 12월까지 판 것을 1월 25일(월)까지');
    expect(text).toContain('무실적신고 단추');
    expect(doc.querySelector('main a[href="/calc/vat"]')).toBeTruthy();
  });
});

describe('알바 근로계약서', () => {
  const doc = page('part-time-contract');
  const text = read(doc);
  it('쉬는 시간을 뺀 한 주 시간과 주휴수당이 맞는다', () => {
    expect(PEOPLE.mixed.map(work)).toEqual([3.5, 3.5, 3.5, 8]);
    expect(Object.values(PEOPLE).map(weekOf)).toEqual([15, 18.5, 12]);
    // 15 ÷ 5 × 10,700, 18.5 ÷ 5 × 10,700
    expect(text).toContain('3시간치 32,100원');
    expect(text).toContain('3.7시간치 39,590원');
    expect(text).toContain('시급 12,840원(기본 시급 10,700원 + 주휴수당 2,140원)');
  });
  it('보기의 쉬는 시간은 법에서 정한 것보다 짧지 않다', () => {
    for (const one of Object.values(PEOPLE).flat()) {
      expect(one[3]).toBeGreaterThanOrEqual(work(one) >= 8 ? 60 : work(one) >= 4 ? 30 : 0);
    }
  });
  it('글 앞에서 양식을 받고 가게 이름도 넣을 수 있다', () => {
    expect(doc.querySelector('.paper a[href^="/s/files/hire-part-time-blank.pdf"]')).toBeTruthy();
    expect(doc.querySelector('.paper a[href="/forms#hire"]').textContent).toBe('가게 이름 넣어서 받기');
  });
});

describe('4대보험 취득신고', () => {
  const doc = page('insurance-for-new-staff');
  const text = read(doc);
  it('들어온 날마다의 마감이 달력과 맞는다', () => {
    const list = rows(doc, 'when').map(row => row.join(' | '));
    expect(list).toContain('1월 4일(월) | 1월 18일(월) | 2월 15일(월)');
    expect(list).toContain('1월 20일(수) | 2월 3일(수) | 2월 15일(월)');
    expect(list).toContain('2월 1일(월) | 2월 15일(월) | 3월 15일(월)');
    expect(text).toContain('1월 20일(수)까지 나온 직원이면 상실일은 1월 21일(목)이고, 건강보험은 2월 4일(목)까지, 나머지 셋은 2월 15일(월)까지');
  });
  it('80만 원을 넘는지 손으로 센 것과 같다', () => {
    // 10,700 × 18 × 365 ÷ 84 = 836,892.9, 10,700 × 13 × 365 ÷ 84 = 604,422.6. 80만 ÷ (13 × 365 ÷ 84) = 14,162
    for (const part of ['한 달 평균 836,893원', '주휴수당이 없어 604,423원', '시급 14,200원쯤부터']) {
      expect(text).toContain(part);
    }
  });
});
