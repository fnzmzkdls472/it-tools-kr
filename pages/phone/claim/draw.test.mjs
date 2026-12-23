// 손님에게 보낼 접수증. 빠지는 것이 없는지, 글이 길어도 칸을 넘지 않는지, 사진이 어디에 놓이는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import { WIDTH, slip } from './draw.js';
import { examples } from './example.js';
import { MANY, MAX, TRADES } from './model.js';

const ruler = paper(fakeCanvas(), 1000, { w: WIDTH, h: WIDTH });
// 그린 글들과 사진들. drawImage 는 붓이 부르는 대로 적어 둔다
function look(ticket, shop, photos = []) {
  const one = slip(ruler, ticket, shop, photos);
  const ctx = fakeCanvas();
  const images = [];
  one.draw(paper(Object.assign(ctx, { drawImage: (img, ...rest) => images.push([img.name, ...rest.slice(-4)]) }), 1000, { w: WIDTH, h: one.height }));
  const mm = WIDTH / 1000;
  return {
    height: one.height,
    all: ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ').replaceAll('\u00A0', ' '),
    over: ctx.drawn.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > one.height).map(({ str }) => str),
    images: images.map(([name, x, y, w, h]) => ({ name, x: x * mm, y: y * mm, w: w * mm, h: h * mm })),
  };
}
const shot = (name, width, height) => ({ name, width, height, naturalWidth: width, naturalHeight: height });

describe('손님에게 보낼 접수증', () => {
  it('세탁소 인수증에 약관이 적으라는 것이 모두 있다', () => {
    const { ticket, shop } = examples.wash;
    const { all } = look(ticket, { ...shop, place: '보기시 보기로 12, 1층' });
    expect(all).toBe(`보기세탁소 세탁물 인수증 128번 찾으실 날 1월 15일 금요일 맡기신 분 김민지 님 010-0000-0001 맡은 것 수량 금액 코트 드라이 1개 18,000 와이셔츠 물세탁 3개 7,500 합계 25,500원 내신 돈 10,000원 찾으실 때 내실 돈 15,500원 맡기실 때 살펴본 것 코트 왼쪽 소매에 커피 얼룩. 지워지지 않을 수 있다고 알려 드림 산 값과 산 때 코트 35만 원, 2025년 11월 ${TRADES.wash.rules} 평일 8시~20시, 일요일은 쉽니다 보기시 보기로 12, 1층 문의 031-000-0000 1월 11일에 맡음 too-liz.com에서 만든 인수증입니다`);
  });

  it('값도 찾는 날도 모르는 수리 접수증', () => {
    const { all } = look(examples.fix.ticket, { ...examples.fix.shop, foot: false });
    expect(all).toContain('수리 접수증 A-07번 찾으실 날 다 되면 연락드리겠습니다 맡기신 분');
    expect(all).toContain('맡은 것 수량 노트북 화면 교체 1개 값은 살펴보고 알려 드리겠습니다 맡기실 때');
    expect(all).not.toMatch(/금액|합계|too-liz/);
  });

  it('살펴보지 않은 것은 흠이 없다고 말하지 않는다', () => {
    const { ticket, shop } = examples.mend;
    expect(look({ ...ticket, flaw: '' }, shop).all).not.toContain('살펴본');
    expect(look({ ...ticket, flaw: '', clear: true }, shop).all).toContain('맡기실 때 살펴본 것 흠이 없는 것을 확인했습니다');
  });

  it('가장 길게 적어도 잘리거나 겹치지 않는다', () => {
    const items = Array.from({ length: MANY.items }, (_, i) => ({ name: `${i}번 안감까지 두껍게 누빈 긴 겨울 외투와 모자 세트 특대`.slice(0, MAX.item), work: '얼룩 빼기와 보풀 없애기, 단추 달기, 안감 꿰매기까지'.slice(0, MAX.work), qty: 1234, price: 98765 }));
    const long = { ...examples.wash.ticket, no: 'AB-99999', name: '가'.repeat(MAX.name), items, flaw: '왼쪽 소매에 얼룩, 안감 터짐. '.repeat(20).slice(0, MAX.flaw), worth: '코트 35만 원, 2025년 11월. '.repeat(9).slice(0, MAX.worth), memo: '단추를 느슨하지 않게 달아 주세요.\n'.repeat(20).slice(0, MAX.memo) };
    const shop = { ...examples.wash.shop, name: '나'.repeat(MAX.name), place: '보기시 보기구 보기로 '.repeat(9).slice(0, MAX.place), hours: '평일 8시~20시, 토요일은 '.repeat(9).slice(0, MAX.hours), rules: '다 됐다고 알려 드리면 한 달 안에 찾아가 주세요. '.repeat(20).slice(0, MAX.rules) };
    const { over, all } = look(long, shop);
    expect(over).toEqual([]);
    expect(all).toContain('19번 안감까지');
  });
});

describe('사진', () => {
  const { ticket, shop } = examples.wash;

  it('한 장이면 넓게, 여러 장이면 둘씩 나란히 놓는다. 사진은 잘리지 않는다', () => {
    const [one] = look(ticket, shop, [shot('하나', 1000, 750)]).images;
    expect(one.w / one.h).toBeCloseTo(4 / 3, 1);
    expect(one.w).toBeGreaterThan(100);
    const { images, height } = look(ticket, shop, [shot('가', 750, 1000), shot('나', 1000, 750), shot('다', 800, 800)]);
    const [a, b, c] = images;
    expect([a.w / a.h, b.w / b.h, c.w / c.h].map(n => Math.round(n * 100) / 100)).toEqual([0.75, 1.33, 1]);
    expect(a.x + a.w).toBeLessThanOrEqual(b.x);
    expect(c.y).toBeGreaterThan(Math.max(a.y + a.h, b.y + b.h));
    expect(c.y + c.h).toBeLessThan(height);
  });

  it('사진이 없으면 그만큼 짧다', () => {
    expect(look(ticket, shop).height).toBeLessThan(look(ticket, shop, [shot('하나', 1000, 750)]).height - 70);
  });
});
