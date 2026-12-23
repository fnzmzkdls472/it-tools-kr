// 운행기록부 그림. 한 달은 A4 한 쪽에 들어가는지, 길게 적어도 잘리거나 빠지는 글이 없는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { log } from './draw.js';
import { example } from './example.js';
import { MAX } from './model.js';

const [car] = example.cars;
function look(data, range = '2027-01', one = car) {
  const { height, pages } = log(paper(fakeCanvas(), 1000, A4), data, one, range, '2027년 1월 31일');
  expect(height).toBe(Number.POSITIVE_INFINITY); // 늘 A4 로 나눈다
  return pages.map((draw) => {
    const ctx = fakeCanvas();
    draw(paper(ctx, 1654, A4));
    const mm = A4.w / 1654;
    return {
      all: ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ').replaceAll('\u00A0', ' '),
      over: ctx.drawn.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > A4.h - 5).map(({ str }) => str),
    };
  });
}
const trip = (i, more) => ({ id: `t${i}`, car: car.id, day: `2027-01-${String(1 + i % 31).padStart(2, '0')}`, wrote: i, who: '김하늘', from: 1000 + i * 10, to: 1010 + i * 10, go: 0, work: 10, by: 'odo', memo: `운행${i}번`, ...more });
const many = (count, more) => ({ ...example, trips: Array.from({ length: count }, (_, i) => trip(i, more)) });

describe('운행기록부', () => {
  it('한 달치가 한 쪽에 들어가고, 고시에서 정한 항목과 합계가 모두 있다', () => {
    const pages = look(example);
    expect(pages.length).toBe(1);
    const [{ all, over }] = pages;
    expect(over).toEqual([]);
    expect(all).toContain('업무용승용차 운행기록부 담당 대표 사용 기간 2027. 1. 1. ~ 1. 31. 상호(법인명) 보기상사 사업자등록번호 000-00-00000 차종 승용차(가솔린) 자동차등록번호 00가 0000 업무사용비율 91.7%');
    expect(all).toContain('1월 4일 (월) 45,120 45,144 24 24 김하늘 출퇴근');
    expect(all).toContain('1월 13일 (수) 45,522 45,573 51 24 27 김하늘 퇴근길에 한빛기계 견적 상담');
    expect(all).toContain('합계 (운행 27개) 1,074 456 529 총 주행 거리 1,074 km 업무용 사용거리 985 km 업무사용비율 91.7%');
    expect(all).toContain('2027년 1월 31일에 뽑음');
    expect(all).toContain('too-liz.com에서 만든 서류입니다');
    expect(all).not.toContain('1 / 1');
  });

  it('줄을 낮추면 한 쪽에 들어갈 때는 낮춰서 담고, 넘치면 다음 쪽에 표 머리를 다시 적는다', () => {
    const short = look(many(34));
    expect([short.length, short[0].over]).toEqual([1, []]);
    const long = look(many(100));
    expect(long.length).toBeGreaterThan(2);
    long.forEach(({ all, over }, i) => {
      expect(over).toEqual([]);
      expect(all).toContain('사용일자(요일)');
      expect(all).toContain(`${i + 1} / ${long.length}`);
      expect(all.includes('합계 (운행 100개)')).toBe(i === long.length - 1);
      expect(all.includes('업무용승용차 운행기록부, 00가 0000, 2027. 1. 1. ~ 1. 31.')).toBe(i > 0);
    });
    for (let i = 0; i < 100; i++) {
      expect(long.filter(({ all }) => all.includes(`운행${i}번`)).length).toBe(1);
    }
  });

  it('가장 길게 적어도 잘리는 글이 없다', () => {
    const big = { from: 9999990.5, to: 9999999.9, go: 4.2, work: 4.2, who: '가'.repeat(MAX.who), memo: '천안 거래처 두 곳 방문, 신제품 설명과 다음 달 계약 이야기, 저녁 식사까지 '.repeat(3).slice(0, MAX.memo) };
    const data = { ...many(12, big), name: '나'.repeat(MAX.name), no: '0'.repeat(MAX.no), sign: '담당자,팀장,본부장,대표이사', title: 'log' };
    const pages = look(data, '2027-01-01~2027-12-31', { ...car, plate: '다'.repeat(MAX.plate), kind: '라'.repeat(MAX.kind) });
    const all = pages.map(one => one.all).join(' ').replace(/\s/g, '');
    expect(pages.flatMap(({ over }) => over)).toEqual([]);
    for (const text of [data.name, data.no, big.who, big.memo, '다'.repeat(MAX.plate), '라'.repeat(MAX.kind), '9,999,990.5', '본부장', '차량운행일지']) {
      expect(all).toContain(text.replace(/\s/g, ''));
    }
  });

  it('결재 칸과 작은 글씨를 빼고, 회사 이름과 차종이 없어도 만든다', () => {
    const [{ all }] = look({ ...example, sign: '', foot: false, name: '', no: '' }, '2027-01', { ...car, kind: '' });
    expect(all).not.toMatch(/담당|too-liz/);
    expect(all).toContain('상호(법인명) 사업자등록번호 차종 자동차등록번호 00가 0000');
  });

  it('업무용이 조금도 없으면 0%, 개인 용무는 업무용 칸을 비운다', () => {
    const [{ all }] = look(many(1, { work: 0, memo: '개인 용무' }));
    expect(all).toContain('1월 1일 (금) 1,000 1,010 10 김하늘 개인 용무 합계 (운행 1개) 10 0 0');
    expect(all).toContain('업무사용비율 0%');
  });
});
