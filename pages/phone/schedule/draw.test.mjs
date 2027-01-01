// 근무표 그림. 사람이 많고 이름이 길어도 잘리는 글이 없는지, A4 에 다 들어가는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import { WIDTH, layout, wall } from './draw.js';
import { FROM, example } from './example.js';
import { MANY, empty, week } from './model.js';

const DPI = 1103;
const ruler = () => paper(fakeCanvas(), DPI, { w: WIDTH, h: WIDTH });
// 그림 한 장에 적힌 글들
function drawn(data, look, part) {
  const ctx = fakeCanvas();
  const one = layout(ruler(), data, FROM, look, part);
  one.draw(paper(ctx, DPI, { w: WIDTH, h: one.height }));
  return { ...one, texts: ctx.drawn, all: ctx.drawn.map(({ str }) => str).join(' ') };
}

// 서른 명, 근무 여덟 가지, 이름은 모두 가장 긴 열 글자
function crowd() {
  const people = Array.from({ length: MANY.people }, (_, i) => ({ id: `p${i}`, name: `${'가나다라마바사아자차카타파하'[i % 14]}${String(i).padStart(2, '0')}민준(주말반)`.slice(0, 10), gone: false }));
  const shifts = Array.from({ length: MANY.shifts }, (_, i) => ({ id: `s${i}`, name: `${i}교육근무자`, from: '09:30', to: '18:45', rest: 0, color: i, old: '' }));
  const days = Object.fromEntries(['2026-12-28', '2026-12-29', '2027-01-03'].map((day, d) => [day, Object.fromEntries(people.map(({ id }, i) => [id, i % 9 === 8 ? '10:30-14:45' : `s${(i + d) % 8}`]))]));
  return { ...empty(), shop: '가'.repeat(20), hours: true, people, shifts, days, notes: { [FROM]: '알릴 말 '.repeat(30) } };
}

it('예시의 두 모양에 적힌 것', () => {
  const who = drawn(example, { view: 'who', when: '12월 23일 14시 40분' });
  expect(who.all).toMatch(/^가나카페 근무표 12월 28일~1월 3일 월 28 화 29 수 30 목 31 금 1\/1 토 2 일 3 민지 오픈 9~15시 오픈 9~15시 휴무 /);
  expect(who.all).toContain('하늘 17~ 21시 마감 15~21시');
  expect(who.all).toContain('12월 23일 14시 40분에 만듦 too-liz.com에서 만든 근무표입니다');
  const shift = drawn(example, { view: 'shift' });
  expect(shift.all).toContain('오픈 9~15시 민지 민지 서연 민지 민지 서연 서연 마감 15~21시 준호 준호 준호 서연 준호 하늘 민지 하늘 다른 시간 하늘 17~21시');
  expect(shift.all).not.toContain('휴무');
});

it('일요일과 공휴일은 빨간색, 토요일은 파란색', () => {
  const { texts } = drawn(example, {});
  const color = str => texts.find(text => text.str === str).color;
  expect(['목', '금', '토', '일', '1/1'].map(color)).toEqual(['#15233C', '#C43328', '#1B4C9E', '#C43328', '#C43328']);
});

it('가게 이름과 작은 글씨와 알릴 말은 있을 때만 나온다', () => {
  const { all, height } = drawn({ ...example, shop: '', foot: false, notes: {} }, {});
  expect(all.startsWith('근무표 12월')).toBe(true);
  expect([all.includes('too-liz'), all.includes('엽니다')]).toEqual([false, false]);
  expect(height).toBeLessThan(drawn(example, {}).height);
});

it('알릴 말의 줄바꿈을 그대로 지킨다', () => {
  const { texts } = drawn({ ...example, notes: { [FROM]: '첫째 줄\n\n둘째 줄' } }, {});
  const at = str => texts.find(text => text.str === str).y;
  expect(at('둘째 줄') - at('첫째 줄')).toBeCloseTo(2 * 12.5 * 25.4 / 72 * 1.28 * DPI / WIDTH, 0);
});

describe('사람이 많아도', () => {
  const data = crowd();
  for (const view of ['who', 'shift']) {
    it(`이름과 근무가 하나도 빠지거나 잘리지 않는다: ${view}`, () => {
      const { texts, all } = drawn(data, { view });
      const joined = all.replace(/ /g, '');
      expect(all).not.toContain('…');
      for (const { name } of [...data.people, ...data.shifts]) {
        expect(joined).toContain(name);
      }
      // 칸보다 넓은 글은 눌러 담느라 찌그러진다
      expect(texts.filter(({ width, max }) => width > max * 1.02).map(({ str }) => str)).toEqual([]);
    });
    it(`A4 는 읽을 만한 크기로 나누고, 나눈 쪽에 모두 들어간다: ${view}`, () => {
      const { sheet, plan } = wall(ruler(), data, FROM, { view });
      const ctx = fakeCanvas();
      const brush = paper(ctx, 1654, sheet);
      const pages = plan(brush);
      pages.forEach(draw => draw());
      expect([sheet, pages.length]).toEqual([{ w: 210, h: 297 }, 2]);
      const px = 1654 / 210;
      expect(ctx.drawn.filter(({ x, y }) => x < 0 || x > 210 * px || y < 0 || y > 297 * px)).toEqual([]);
      const names = ctx.drawn.map(({ str }) => str).join('').replace(/ /g, '');
      data.people.forEach(({ name }) => expect(names).toContain(name));
      expect(names).toContain(`${'가'.repeat(20)}근무표2/2`);
      expect(brush.links.map(link => link[4])).toEqual(Array(2).fill('https://too-liz.com/phone/staff-schedule?from=doc'));
    });
  }
});

it('적은 사람은 눕힌 A4 에 크게 들어간다', () => {
  const { sheet, plan } = wall(ruler(), example, FROM, { view: 'who' });
  expect([sheet, plan(ruler()).length]).toEqual([{ w: 297, h: 210 }, 1]);
});

it('근무 없이 휴무만 적었어도 표가 비지 않는다', () => {
  const data = { ...example, days: { [FROM]: { 0: 'off' } } };
  expect(week(data, FROM).some).toBe(true);
  expect(drawn(data, { view: 'shift' }).all).toContain('휴무');
});
