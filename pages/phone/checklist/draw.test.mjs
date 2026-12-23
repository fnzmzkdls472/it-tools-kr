// A4 점검표: 적은 것이 다 나오는지, 길게 적어도 잘리는 글이 없는지, 종이 밖으로 나가지 않는지, 빈 표가 한 장에 꼭 맞는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { checkPaper } from './draw.js';
import { examples } from './example.js';
import { KINDS, MANY, MAX, newItem, newList } from './model.js';

const flat = text => text.replaceAll('\u00A0', ' ');
async function look(one, months) {
  const { height, sheet = A4, pages } = checkPaper(paper(fakeCanvas(), 1000, A4), one, months);
  expect(height).toBe(Number.POSITIVE_INFINITY); // 늘 A4 로 나눈다
  const wide = Math.round(1654 * sheet.w / A4.w);
  return Promise.all(pages.map(async (draw) => {
    const ctx = fakeCanvas();
    await draw(paper(ctx, wide, sheet));
    const mm = sheet.w / wide;
    return {
      lying: sheet.w > sheet.h,
      all: flat(ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ')),
      over: ctx.drawn.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > sheet.h - 5).map(({ str }) => str),
      red: ctx.drawn.filter(({ color }) => /c43328|c8102e|a8322a/i.test(color)).map(({ str }) => str),
    };
  }));
}
const joined = pages => pages.map(({ all }) => all).join(' ').replace(/\s/g, '');
const count = (text, word) => text.split(word).length - 1;
const blank = (key, more) => ({ shop: '', foot: true, list: newList(key), runs: [], span: '2027-01', blank: true, ...more });
const fill = (text, most) => text.repeat(40).slice(0, most);

describe('점검한 표', () => {
  it.each(Object.keys(examples))('예시 %s: 한 장이고 잘린 글이 없다', async (key) => {
    const [, one] = examples[key];
    const pages = await look(one);
    expect(pages.length).toBe(1);
    const [{ all, over, lying }] = pages;
    expect(over).toEqual([]);
    expect(lying).toBe(['fridge', 'forklift'].includes(key));
    expect(all).toContain(`${one.list.name} 2027년 1월`);
    expect(all).toContain(one.shop);
    expect(all).toContain('too-liz.com에서 만든 서류입니다');
    const squeezed = joined(pages);
    one.runs.flatMap(({ says, memo }) => [...Object.values(says), memo]).forEach(text => expect(squeezed).toContain(text.replace(/\s/g, '')));
  });

  it('달력처럼 놓은 표에는 날마다 온도와 이름이 있고, 벗어난 온도는 빨갛다', async () => {
    const [{ all, red }] = await look(examples.fridge[1]);
    expect(all).toContain('1 냉장고 1 (0~10℃) 4 3 4 3.5'); // 3일은 쉬어서 빈칸이다
    expect(red).toContain('12.5');
    expect(red).not.toContain('-19.5');
    expect(all).toContain('김 보 기'); // 좁은 칸에 세로로
    expect(all).toContain('13일 냉장고 2 12.5℃ 문이 덜 닫혀 있었습니다.');
  });

  it('한 줄씩 적은 표에는 점검한 때마다 한 줄이 있고, 이상과 조치가 비고에 있다', async () => {
    const [, one] = examples.toilet;
    const [{ all, red }] = await look(one);
    expect(count(all, '○')).toBe(one.runs.length * 7 - 2 + 2); // 이상 둘을 빼고, 머리와 아래 글의 ○ 를 더한다
    expect(red.filter(str => str === '×').length).toBe(2);
    expect(all).toContain('5 (화) 14:13 박바다');
    expect(joined([{ all }])).toContain('바닥물기:세면대아래에서물이새어닦고수리를불렀습니다');
  });

  it('작은 글씨를 빼면 나오지 않는다', async () => {
    expect((await look({ ...examples.vending[1], foot: false }))[0].all).not.toContain('too-liz');
  });

  it('늦게 적은 것은 언제 적었는지 나온다', async () => {
    const late = key => ({ ...examples[key][1], runs: examples[key][1].runs.map((run, i) => (i ? run : { ...run, wrote: '2027-01-29' })) });
    expect(joined(await look(late('fridge')))).toContain('늦게적음1월29일에적거나고침');
    expect(joined(await look(late('vending')))).toContain('1월29일에적거나고침');
  });

  it.each(['grid', 'lines'])('%s: 가장 길게 적어도 잘리는 글이 없고, 다음 쪽에 머리와 쪽 번호가 나온다', async (kind) => {
    const items = Array.from({ length: MANY.items }, (_, i) => newItem(i + 1, i % 4 === 3 ? { name: fill('지하 창고 냉동고 온도와 문 ', MAX.item), unit: '℃', low: -30, high: -18 } : fill('바닥과 배수구와 벽을 솔로 닦기 ', MAX.item)));
    const list = { ...newList('own'), id: 'l', name: fill('주방과 창고 위생 점검표 ', MAX.name), place: fill('지하 이층 창고 안쪽 ', MAX.place), lead: fill('이름이 아주 긴 사람 ', MAX.lead), look: kind, items };
    const runs = Array.from({ length: 31 }, (_, i) => ({ id: `${i}`, list: 'l', day: `2027-01-${`${i + 1}`.padStart(2, '0')}`, at: '09:10', who: i % 3 ? '김보기' : '알렉산더 그레이엄 벨 주니어', marks: Object.fromEntries(items.map(({ id, unit }) => [id, unit ? -12.5 : Number(id) === i % 20 + 1 ? 'x' : 'o'])), says: { [i % 20 + 1]: fill('솔로 닦고 물기를 없앤 다음 사장님께 알림 ', MAX.say) }, memo: i === 7 ? fill('남길 말도 길게 적어 본다 ', MAX.memo) : '', wrote: '2027-01-31' }));
    const pages = await look({ shop: fill('가나다라식당 ', MAX.shop), foot: true, list, runs, span: '2027-01' });
    expect(pages.flatMap(({ over }) => over)).toEqual([]);
    expect(pages.length).toBeGreaterThan(1);
    pages.forEach((page, i) => expect(page.all).toContain(`${i + 1} / ${pages.length}`));
    const all = joined(pages);
    expect(all).toContain(runs[7].memo.replace(/\s/g, ''));
    expect(count(all, runs[0].says[1].replace(/\s/g, ''))).toBeGreaterThanOrEqual(24); // 숫자 칸에 붙은 말은 빼고 센다
  });
});

describe('손으로 적을 빈 표', () => {
  it.each(Object.keys(KINDS).filter(key => key !== 'own'))('%s: 달을 넣어도 비워도 한 장에 꼭 맞는다', async (key) => {
    for (const span of [KINDS[key].often === 'some' ? '2027' : '2027-01', '']) {
      const pages = await look(blank(key, { span }));
      expect(pages.length).toBe(1);
      expect(pages[0].over).toEqual([]);
      const all = joined(pages);
      newList(key).items.forEach(({ name }) => expect(all).toContain(name.replace(/\s/g, '')));
    }
  });

  it('달을 넣으면 날과 요일이 있고 쉬는 날이 빨갛다. 비우면 31일까지 숫자만 있다', async () => {
    const [{ all, red }] = await look(blank('fridge', { span: '2027-02' }));
    expect(all).toContain('2027년 2월');
    expect(all).toContain('28 일');
    expect(all).not.toContain('29 월');
    expect(red).toEqual(expect.arrayContaining(['8', '월'])); // 설날 다음 날
    const [empty] = await look(blank('fridge', { span: '' }));
    expect(empty.all).toContain('29 30 31');
    expect(empty.all).not.toMatch(/2027|화 수/);
    expect((await look(blank('vending')))[0].all).toContain('1 (금)');
  });

  it('여러 달 치를 이어 뽑는다', async () => {
    const pages = await look(blank('vending', { span: '2027-11' }), 3);
    expect(pages.map(({ all }) => all.match(/\d{4}년 \d+월/)[0])).toEqual(['2027년 11월', '2027년 12월', '2028년 1월']);
    expect(pages.flatMap(({ over }) => over)).toEqual([]);
  });

  it('점검한 것이 있어도 빈 표에는 나오지 않고, 뺀 것도 나오지 않는다', async () => {
    const [, one] = examples.fridge;
    const list = { ...one.list, items: one.list.items.map((item, i) => ({ ...item, gone: i === 1 })) };
    const [{ all }] = await look({ ...one, list, blank: true });
    expect(all).not.toMatch(/김 보 기|12\.5|냉장고 2/);
    expect((await look({ ...one, list }))[0].all).toContain('냉장고 2'); // 지난 표에는 남아 있다
  });
});
