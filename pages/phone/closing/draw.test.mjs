// 마감 그림 둘. 글이 길어도 잘리거나 빠지는 것이 없는지, 한 달이 A4 한 쪽에 들어가는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { WIDE, WIDTH, monthly, report } from './draw.js';
import { DAY, example } from './example.js';
import { COINS, MANY, MAX, newDay } from './model.js';

const ruler = width => paper(fakeCanvas(), 1000, { w: width, h: width });
function look(draw, w, h) {
  const ctx = fakeCanvas();
  draw(paper(ctx, 1654, { w, h }));
  return { texts: ctx.drawn, all: ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ').replaceAll('\u00A0', ' '), mm: w / 1654 };
}
const today = example.days.find(({ day }) => day === DAY);
function dayOf(one, { shop = '보기카페', foot = true } = {}) {
  const made = report(ruler(WIDTH), one, { shop, foot });
  return { ...made, ...look(made.draw, WIDTH, made.height) };
}
function monthOf(data, month = '2027-01') {
  const made = monthly(ruler(WIDE), data, month, { when: '1월 31일 22시 5분' });
  return { ...made, ...look(made.draw, WIDE, made.height), sheets: made.pages.map(draw => look(draw, A4.w, A4.h)) };
}
const over = ({ texts, mm }, height) => texts.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > height).map(({ str }) => str);

const long = {
  ...today,
  who: '가'.repeat(MAX.who),
  counts: Object.fromEntries(COINS.map(won => [won, 99999])),
  check: 9999999999,
  start: 9999999999,
  cash: 9999999999,
  moves: Array.from({ length: MANY.moves }, (_, i) => ({ what: `${i}번째로 꺼내 쓴 재료값과 배달비와 퀵비와 그 밖의 자잘한 돈`.slice(0, MAX.what), money: 9999999999, put: i % 2 > 0 })),
  sales: Array.from({ length: MANY.ways }, (_, i) => ({ way: `${i}번결제방법이름긴것`.slice(0, MAX.way), money: 9999999999 })),
  left: 0,
  memo: '원두가 두 봉지 남았습니다.\n내일 주문해 주세요. '.repeat(20).slice(0, MAX.memo),
};

describe('하루 정산표', () => {
  it('적은 것과 셈한 것이 모두 있다', () => {
    expect(dayOf(today).all).toBe('보기카페 마감 정산표 1월 8일 금요일 김하늘, 오후 10시 10분에 적음 금고의 돈 3,000원 모자람 매출 1,761,000원 현금 318,500 카드 1,184,000 계좌이체 46,000 배달앱 212,500 금고에 있는 돈 503,500원 5만원 3장 150,000 1만원 24장 240,000 5천원 9장 45,000 1천원 52장 52,000 500원 23개 11,500 100원 47개 4,700 50원 4개 200 10원 10개 100 있어야 할 돈 506,500원 처음 있던 돈 200,000 현금으로 판 돈 + 318,500 꺼내 쓴 돈: 우유 − 12,000 내일 쓸 돈 200,000원 금고에서 303,500원을 뺐습니다. 5만원 3장, 1만원 15장, 1천원 3장, 500원 1개 메모 원두가 두 봉지 남았습니다. 내일 주문해 주세요. too-liz.com에서 만든 마감 정산표입니다');
  });

  it('적지 않은 것은 그림에도 없다', () => {
    expect(dayOf({ ...newDay(), day: DAY, sales: [{ way: '카드', money: 5000 }] }, { shop: '', foot: false }).all).toBe('마감 정산표 1월 8일 금요일 매출 5,000원 카드 5,000');
    expect(dayOf({ ...newDay(), day: DAY, counts: { 10000: 3 }, moves: [{ what: '우유', money: 5000, put: false }] }, { shop: '', foot: false }).all).toBe('마감 정산표 1월 8일 금요일 금고에 있는 돈 30,000원 1만원 3장 30,000 꺼내거나 넣은 돈 꺼내 쓴 돈: 우유 − 5,000');
  });

  it('맞으면 딱 맞음, 많으면 남음이라고 적는다', () => {
    expect(dayOf({ ...today, cash: 315500 }).all).toContain('금고의 돈 딱 맞음 매출');
    expect(dayOf({ ...today, cash: 315000 }).all).toContain('금고의 돈 500원 남음 매출');
  });

  it('가장 길게 적어도 잘리는 글이 없다', () => {
    const one = dayOf(long, { shop: '가'.repeat(MAX.shop) });
    expect(over(one, one.height)).toEqual([]);
    for (const text of [long.who, long.memo, ...long.moves.map(({ what }) => what), ...long.sales.map(({ way }) => way)]) {
      expect(one.all.replace(/\s/g, '')).toContain(text.replace(/\s/g, ''));
    }
  });
});

describe('한 달 모음', () => {
  it('날마다 한 줄, 맨 아래에 합계가 있다', () => {
    const { all, pages } = monthOf(example);
    expect(all).toContain('2027년 1월 마감 모음 보기카페 마감 7번, 매출 8,199,500원, 모자란 돈 4,000원, 남은 돈 500원 날짜 현금 카드 계좌이체 배달앱 매출 차이 뺀 돈');
    expect(all).toContain('8 금 김하늘 318,500 1,184,000 46,000 212,500 1,761,000 −3,000 303,500');
    expect(all).toContain('4 월 박서준 121,000 584,000 0 98,000 803,000 +500 121,500');
    expect(all).toContain('합계 1,310,500 5,688,500 141,000 1,059,500 8,199,500 −3,500 1,295,000 1월 31일 22시 5분에 만듦');
    expect(pages).toHaveLength(1);
  });

  it('하루도 빠짐없이 31번이 A4 한 쪽에 들어간다', () => {
    const month = { ...example, days: Array.from({ length: 31 }, (_, i) => ({ ...example.days[i % 7], id: String(i), day: `2027-01-${String(i + 1).padStart(2, '0')}` })) };
    const { sheets } = monthOf(month);
    expect(sheets).toHaveLength(1);
    expect(over(sheets[0], A4.h)).toEqual([]);
    expect(sheets[0].all.match(/김하늘|박서준|이민지/g)).toHaveLength(31);
  });

  it('하루에 두 번씩이면 쪽을 나누고, 합계는 마지막 쪽에만 있다', () => {
    const month = { ...example, days: Array.from({ length: 124 }, (_, i) => ({ ...example.days[i % 7], id: String(i), wrote: i, at: i % 2 ? '22:10' : '15:00', day: `2027-01-${String((i >> 2) + 1).padStart(2, '0')}` })) };
    const { sheets } = monthOf(month);
    expect(sheets.length).toBeGreaterThan(1);
    expect(sheets.map(({ all }) => all.includes('합계'))).toEqual(sheets.map((_, i) => i === sheets.length - 1));
    expect(sheets.flatMap(({ all }) => all.match(/\d\d:\d\d/g) ?? [])).toHaveLength(124); // 여러 번이면 시각도 적는다
    expect(sheets.flatMap(sheet => over(sheet, A4.h))).toEqual([]);
    expect(sheets[0].all).toContain(`1 / ${sheets.length}쪽`);
  });

  it('결제 방법이 아주 많으면 뒤의 것은 그 밖으로 더한다', () => {
    const sales = Array.from({ length: 8 }, (_, i) => ({ way: `방법${i}`, money: 1000 * (i + 1) }));
    const { all } = monthOf({ ...example, ways: [], days: [{ ...today, sales }] });
    expect(all).toContain('날짜 현금 방법0 방법1 방법2 방법3 그 밖 매출');
    expect(all).toContain('1,000 2,000 3,000 4,000 26,000 354,500'); // 5+6+7+8천 원
  });

  const busy = (money, ways) => monthOf({
    ...example,
    ways,
    days: Array.from({ length: 31 }, (_, i) => ({ ...long, who: '김하늘 22:10', id: String(i), day: `2027-01-${String(i + 1).padStart(2, '0')}`, start: 200000, cash: money, counts: { 100: money / 100 }, check: 200000, left: 200000, moves: [], sales: ways.map(way => ({ way, money })) })),
  });
  it('결제 방법이 다섯 가지이고 한 달에 5억을 팔아도 칸을 넘치지 않는다', () => {
    const one = busy(2900000, ['카드', '계좌이체', '배달앱', '간편결제', '상품권']);
    expect(one.all).toContain('합계 89,900,000 89,900,000 89,900,000 89,900,000 89,900,000 89,900,000 539,400,000 0 89,900,000');
    expect(over(one, one.height)).toEqual([]);
    expect(one.sheets.flatMap(sheet => over(sheet, A4.h))).toEqual([]);
  });

  it('더 큰 금액은 좁혀 적되 반보다 좁아지지 않는다', () => {
    const { texts } = busy(99999900, long.sales.map(({ way }) => way));
    expect(texts.filter(({ width, max }) => width > max * 2)).toEqual([]);
  });
});
