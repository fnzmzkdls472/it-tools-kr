// A4 세부점검표: 법에 나온 글이 한 자도 빠지지 않는지, 적은 것이 제자리에 나오는지, 종이 밖으로 나가거나 겹치지 않는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { firePaper } from './draw.js';
import { examples } from './example.js';
import { LAW, PAPER } from './form.js';
import { GROUPS, MARKS, MAX, POINTS, empty } from './model.js';

const flat = text => text.replaceAll('\u00A0', ' ');
async function look(one) {
  const { height, pages } = firePaper(paper(fakeCanvas(), 1000, A4), one);
  expect(height).toBe(Number.POSITIVE_INFINITY); // 늘 A4 로 나눈다
  return Promise.all(pages.map(async (draw) => {
    // 서명과 표의 선은 그리는 시늉만 한다
    const ctx = fakeCanvas();
    const quiet = new Proxy(ctx, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => Reflect.set(all, key, value) });
    await draw(paper(quiet, 1654, A4));
    const mm = A4.w / 1654;
    return {
      all: flat(ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ')),
      drawn: ctx.drawn.map(one => ({ ...one, str: flat(one.str), top: one.y * mm })),
      over: ctx.drawn.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > A4.h - 5).map(({ str }) => str),
    };
  }));
}
const tight = text => text.replace(/\s/g, '');
const joined = pages => tight(pages.map(({ all }) => all).join(' '));
const blank = { shop: empty().shop, foot: true, sheet: { day: '', who: '', marks: {}, fixes: {}, until: '', ink: null } };

describe('법에 나온 양식', () => {
  it('빈 양식에 법의 글이 모두 있고, 우리가 붙인 말은 섞이지 않는다', async () => {
    const pages = await look(blank);
    expect(pages.length).toBe(1);
    const [{ all, over }] = pages;
    expect(over).toEqual([]);
    const official = [LAW, '안전시설등 세부점검표', '1. 점검대상', '대 상 명', '전화번호', '소 재 지', '주 용 도', '건물구조', '대표자', '소방안전관리자', '2. 점검사항', '점검사항', '점검결과', '조치사항', ...GROUPS.flatMap(({ no, text, points }) => [`${no} ${text}`, ...points.map(({ text }) => text).filter(Boolean)]), '점검일자 :', '점검자 :', '(서명 또는 인)', PAPER];
    expect(official.filter(text => !tight(all).includes(tight(text)))).toEqual([]);
    expect(GROUPS.flatMap(({ only, points }) => [only, ...points.flatMap(({ look, help, only }) => [look, help, only])]).filter(text => text && tight(all).includes(tight(text)))).toEqual([]);
    Object.values(MARKS).forEach(mark => expect(all).not.toContain(mark));
  });

  it('작은 글씨를 빼면 우리 주소가 나오지 않는다', async () => {
    const [on, off] = [await look(blank), await look({ ...blank, foot: false })];
    expect(joined(on)).toContain('too-liz.com');
    expect(joined(off)).not.toContain('too-liz');
  });
});

describe('적은 점검표', () => {
  it.each(Object.entries(examples))('예시 %s: 한 장이고, 적은 것이 모두 나온다', async (key, [, one]) => {
    const pages = await look(one);
    expect(pages.length).toBe(1);
    const [{ all, over }] = pages;
    expect(over).toEqual([]);
    [...Object.values(one.shop), ...Object.values(one.sheet.fixes), one.sheet.who].forEach(text => expect(tight(all), text).toContain(tight(text)));
    const count = mark => Object.values(one.sheet.marks).filter(x => x === mark).length;
    Object.entries(MARKS).forEach(([mark, say]) => expect(all.split(say).length - 1, say).toBe(count(mark)));
    expect(all).toContain('까지');
  });

  it('점검결과는 그 점검사항과 같은 높이에 나온다', async () => {
    for (const { id, text, title } of POINTS) {
      const marks = { ...Object.fromEntries(POINTS.map(({ id }) => [id, 'o'])), [id]: 'n' };
      const [{ drawn }] = await look({ ...blank, sheet: { ...blank.sheet, marks } });
      const none = drawn.find(({ str }) => str === MARKS.n);
      const [start] = tight(text ?? title).match(/^.{6}/);
      const near = drawn.filter(({ str }) => tight(str).includes(start)).map(({ top }) => Math.abs(top - none.top));
      expect(Math.min(...near), id).toBeLessThan(4.6);
    }
  });

  it('칸을 가득 채워 길게 적어도 잘리는 글이 없다. 넘치면 두 장이 되고 표 머리가 다시 나온다', async () => {
    const fill = (text, most) => text.repeat(40).slice(0, most);
    const shop = { name: fill('보기노래연습장', MAX.name), tel: '02-1234-5678', addr: fill('서울특별시 보기구 보기동로 12길 ', MAX.addr), use: fill('제2종근린생활시설', MAX.use), build: fill('철근콘크리트구조', MAX.build), owner: fill('김보기', MAX.owner), guard: fill('이하늘', MAX.guard) };
    const fixes = Object.fromEntries(POINTS.map(({ id }) => [id, fill('바늘이 노란 칸에 있어 새것으로 바꾸고 ', MAX.fix)]));
    const pages = await look({ shop, foot: true, sheet: { day: '2026-12-24', who: fill('박바다', MAX.who), marks: Object.fromEntries(POINTS.map(({ id }) => [id, 'x'])), fixes, until: '', ink: null } });
    expect(pages.length).toBe(2);
    pages.forEach(({ all, over }) => {
      expect(over).toEqual([]);
      expect(all).toContain('조치사항');
    });
    expect(joined(pages).split('불량').length - 1).toBe(25);
    expect(joined(pages)).toContain('점검자');
  });
});
