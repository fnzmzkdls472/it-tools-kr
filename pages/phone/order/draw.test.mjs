// 주문 그림 둘. 글이 길어도 잘리거나 빠지는 것이 없는지, A4 로 나눌 때 한 주문이 두 쪽에 걸치지 않는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { WIDE, WIDTH, slip, wall } from './draw.js';
import { DAY, example } from './example.js';
import { MANY, MAX, empty } from './model.js';

const ruler = width => paper(fakeCanvas(), 1000, { w: width, h: width });
// 그린 글들. 줄이 나뉜 글도 이어서 볼 수 있게 붙인 것이 all 이다
function look(draw, w, h) {
  const ctx = fakeCanvas();
  draw(paper(ctx, 1654, { w, h }));
  return { texts: ctx.drawn, all: ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ').replaceAll('\u00A0', ' '), mm: w / 1654 };
}
function slipOf(order, shop = example.shop, when = '1월 25일') {
  const one = slip(ruler(WIDTH), order, shop, { when });
  return { ...one, ...look(one.draw, WIDTH, one.height) };
}
function wallOf(orders, shop = example.shop) {
  const one = wall(ruler(WIDE), DAY, orders, shop, { when: '2월 4일 18시 10분' });
  return { ...one, ...look(one.draw, WIDE, one.height), sheets: one.pages.map(draw => look(draw, A4.w, A4.h)) };
}
// 칸을 넘친 글과 종이를 벗어난 글
const over = ({ texts, mm }, height) => texts.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > height).map(({ str }) => str);

const long = {
  ...example.orders[2],
  name: '가나다라마바사아자차카타파하가나다라마바',
  phone: '010-0000-0000 (남편)',
  place: '보기시 보기구 보기로 123번길 45, 보기아파트 1234동 5678호 '.repeat(3).slice(0, MAX.place),
  memo: '한 개씩 낱개로 싸 주세요.\n스티커에 이름을 적어 주세요. '.repeat(12).slice(0, MAX.memo),
  items: Array.from({ length: MANY.items }, (_, i) => ({ name: `${i}번 견과류 듬뿍 넣은 영양찰떡과 두텁떡 모둠 선물 세트 특대`.slice(0, MAX.item), qty: 1234.5, unit: '선물상자세', price: 98765 })),
  got: 0,
};
const longShop = { name: '가'.repeat(MAX.name), phone: '031-000-0000', account: '보기은행 000000-00-000000 예금주 보기떡집 홍길동 '.repeat(2).slice(0, MAX.account), words: '찾으러 오실 때 이 그림을 보여 주세요. '.repeat(9).slice(0, MAX.words), foot: true };

describe('손님에게 보낼 확인', () => {
  it('손님이 볼 것이 모두 있다', () => {
    expect(slipOf(example.orders[1]).all).toBe('보기떡집 주문 확인 찾으실 때 2월 5일 금요일 오전 10시 주문하신 분 박서준 님 품목 수량 금액 백설기 1말 80,000 합계 80,000원 미리 내신 돈 30,000원 남은 돈 50,000원 부탁하신 말 한 개씩 낱개로 싸 주세요. 스티커에 "하늘이 백일" 문의 031-000-0000 1월 25일 주문 too-liz.com에서 만든 주문 확인입니다');
  });

  it('배달이면 배달할 곳과 배달비가 나온다', () => {
    expect(slipOf(example.orders[2]).all).toContain('배달해 드릴 때 2월 5일 금요일 오전 11시 주문하신 분 가나유치원 님 배달할 곳 후문 급식실 품목 수량 금액 꿀떡 3되 48,000 떡국떡 10kg 70,000 배달비 5,000 합계 123,000원 미리 내신 돈 123,000원 모두 내셨습니다 문의');
  });

  it('입금할 곳은 남은 돈이 있을 때만 나온다', () => {
    const shop = { ...example.shop, account: '보기은행 000-0000' };
    expect(slipOf(example.orders[1], shop).all).toContain('입금하실 곳 보기은행 000-0000');
    expect(slipOf(example.orders[2], shop).all).not.toContain('입금');
  });

  it('받은 돈이 없으면 합계만 나온다', () => {
    const { all } = slipOf({ ...example.orders[1], got: 0, memo: '' });
    expect(all).toContain('80,000 합계 80,000원 문의');
    expect(all).not.toMatch(/남은|내신/);
  });

  it('값을 다 적지 않았으면 합계를 말하지 않는다', () => {
    const cake = { name: '케이크', qty: 1, unit: '개', price: null };
    const some = slipOf({ ...example.orders[1], items: [cake, { name: '초', qty: 3, unit: '개', price: 500 }], memo: '' }).all;
    expect(some).toContain('품목 수량 금액 케이크 1개 초 3개 1,500 미리 내신 돈 30,000원 문의');
    expect(some).not.toMatch(/합계|남은/);
    expect(slipOf({ ...example.orders[1], items: [cake], got: 0, memo: '' }).all).toContain('품목 수량 케이크 1개 문의');
  });

  it('가게 정보를 비워도 그려진다', () => {
    const { all } = slipOf({ ...example.orders[1], name: '', memo: '' }, { ...empty().shop, foot: false }, '');
    expect(all).toBe('주문 확인 찾으실 때 2월 5일 금요일 오전 10시 품목 수량 금액 백설기 1말 80,000 합계 80,000원 미리 내신 돈 30,000원 남은 돈 50,000원');
  });

  it('가장 길게 적어도 잘리는 글이 없다', () => {
    const one = slipOf(long, longShop);
    expect(over(one, one.height)).toEqual([]);
    for (const text of [long.name, long.place, long.memo, longShop.name, longShop.account, longShop.words, ...long.items.map(({ name }) => name)]) {
      expect(one.all.replace(/\s/g, '')).toContain(text.replace(/\s/g, ''));
    }
    expect(one.all).toContain('121,925,393'); // 1234.5 × 98,765 = 121,925,392.5
  });
});

describe('하루치 주문표', () => {
  it('만들 것을 더하고 주문을 적는다', () => {
    const { all, pages } = wallOf(example.orders);
    expect(all).toBe('2월 5일 금요일 주문표 보기떡집 만들 것 꿀떡 5되 떡국떡 14kg 백설기 1말 인절미 3되 주문 4건 오전 8시 30분 김민지 010-0000-0001 꿀떡 2되, 인절미 1되 남은 돈 27,000 오전 10시 박서준 010-0000-0002 백설기 1말 한 개씩 낱개로 싸 주세요. 스티커에 "하늘이 백일" 남은 돈 50,000 오전 11시 가나유치원 031-000-0003 꿀떡 3되, 떡국떡 10kg 배달: 후문 급식실 다 받음 오후 3시 30분 이하늘 010-0000-0004 떡국떡 4kg, 인절미 2되 남은 돈 58,000 2월 4일 18시 10분에 만듦, 남은 돈 모두 135,000원 too-liz.com에서 만든 주문표입니다');
    expect(pages).toHaveLength(1);
  });

  it('드린 것은 만들 것에서 빠지고 드림이라고 적힌다', () => {
    const { all } = wallOf(example.orders.map(order => ({ ...order, given: DAY })));
    expect(all).not.toContain('만들 것');
    expect(all).toContain('박서준 010-0000-0002 (드림) 백설기 1말');
    expect(all).toContain('남은 돈 모두 135,000원');
  });

  it('시각과 배달할 곳을 적지 않은 주문', () => {
    expect(wallOf([{ ...example.orders[2], time: '', place: '' }]).all).toMatch(/시각 없음 가나유치원 031-000-0003 꿀떡 3되, 떡국떡 10kg 배달 다 받음/);
  });

  it('가장 길게 적은 주문이 있어도 잘리는 글이 없다', () => {
    const one = wallOf([long, ...example.orders], longShop);
    expect(over(one, one.height)).toEqual([]);
    one.sheets.forEach(sheet => expect(over(sheet, A4.h - 4)).toEqual([]));
    const words = one.sheets.map(({ all }) => all).join(' ').replace(/\s/g, '');
    long.items.forEach(({ name }) => expect(words).toContain(name.replace(/\s/g, '')));
    expect(words.match(/이어서/g).length).toBeGreaterThan(1);
  });

  it('주문이 많으면 쪽을 나누고, 빠지거나 두 번 나오는 주문이 없다', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...example.orders[i % 4], name: `손님${String(i).padStart(2, '0')}` }));
    const { sheets } = wallOf(many);
    expect(sheets.length).toBeGreaterThan(3);
    expect(sheets.flatMap(({ all }) => all.match(/손님\d\d/g))).toEqual(many.map(({ name }) => name));
    sheets.forEach((sheet, i) => {
      expect(sheet.all).toContain(`보기떡집 ${i + 1} / ${sheets.length}쪽`);
      expect(over(sheet, A4.h - 4)).toEqual([]);
    });
  });
});
