// 급여대장 그림. 이름과 금액이 길어도 잘리는 글이 없는지, 합계가 혼자 다음 쪽으로 넘어가지 않는지
import { describe, expect, it } from 'vitest';
import { FLAT } from '../core/bind.js';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import { MADE, WHEN, example } from './example.js';
import { gridOf, ledger, workText } from './ledger.js';
import { MANY, MAX, clean, monthOf, newPerson, newTerms } from './model.js';

const ruler = () => paper(fakeCanvas(), 1000, FLAT);
function draw(data, when = WHEN, made = MADE) {
  const { pages } = ledger(ruler(), data, when, made);
  return Promise.all(pages.map(async (page) => {
    const ctx = fakeCanvas();
    await page(paper(ctx, 1754, FLAT));
    return { texts: ctx.drawn, all: ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ').replaceAll('\u00A0', ' ') };
  }));
}
const over = ({ texts }) => texts.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * FLAT.w / 1754 > FLAT.h).map(({ str }) => str);
const hours = (...list) => list.map(x => x * 60);
function big(n, more = {}) {
  return clean({
    shop: '가'.repeat(MAX.shop),
    rules: [{ from: '2026-12', five: true, split: 6 }],
    people: Array.from({ length: n }, (_, i) => newPerson({ id: `x${i}`, name: '나'.repeat(MAX.name), marks: { '2027-01-06': { kind: 'work', minutes: 720 }, '2027-01-31': { kind: 'work', minutes: 720 } }, terms: [{ ...newTerms('2026-12'), pay: 250000, hours: hours(12, 12, 12, 12, 12, 12, 0), meal: 999999, ...more }] })),
    months: { '2027-01': { who: Object.fromEntries(Array.from({ length: n }, (_, i) => [`x${i}`, { night: 6000, more: [{ what: '상여', won: 99999999 }], less: [{ what: '미리 준 돈', won: 99999999 }] }])) } },
  });
}

describe('급여대장 그림', () => {
  it('적은 것과 합계가 모두 있고, 없는 항목은 칸이 없다', async () => {
    const [{ all }, ...rest] = await draw(example);
    const { net, gross, boss, own } = monthOf(example, WHEN);
    const won = n => n.toLocaleString('en-US');
    expect(rest).toEqual([]);
    expect(all).toContain('이름 지급 공제 기본급 (월급) 주휴수당 식대 지급액 계 국민연금 건강보험 장기요양보험 고용보험 소득세 지방소득세 공제액 계 실지급액');
    expect(all).toContain('정바다 13일, 65시간 695,500 160,500 856,000 41,800 30,080 4,180 8,560 84,620 771,380');
    expect(all).toContain('합계 3명');
    [gross, net].forEach(n => expect(all).toContain(won(n)));
    expect(all).toContain(`4대보험: 직원 몫 ${won(own)}원, 사장님 몫 ${won(boss)}원(산재보험료는 넣지 않았습니다)`);
    expect(all).toContain('2027년 1월 급여대장 보기카페 급여 주는 날 2027년 2월 10일, 2027년 2월 8일에 만듦');
    expect(all).not.toMatch(/그 밖에|연장수당|야간|휴일/);
    expect(all).toContain('too-liz.com');
    expect((await draw({ ...example, foot: false }))[0].all).not.toContain('too-liz.com');
  });

  it('가장 긴 이름과 가장 큰 금액이 모두 있어도 잘리는 글이 없다', async () => {
    const data = big(MANY.people);
    expect(gridOf(data, WHEN).earn.map(([key]) => key)).toEqual(['base', 'rest', 'paid', 'over', 'night', 'red', 'meal', 'plus']);
    const pages = await draw(data);
    expect(pages.flatMap(over)).toEqual([]);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.map(x => x.all).join(' ').match(/나{20}/g)).toHaveLength(MANY.people);
    pages.forEach(x => expect(x.all).toContain('실지급액')); // 쪽마다 표의 머리가 다시 나온다
    const [last] = pages.slice(-1);
    expect(last.all).toMatch(/나{20}.*합계 20명/); // 합계만 넘어가지 않는다
  });

  it('연말정산을 넣으면 돌려준 세금이 빼기로 나온다. 모두 넣어도 잘리는 글이 없다', async () => {
    const data = big(MANY.people);
    data.people.forEach(x => Object.assign(x, { last: '2027-01-31', quit: { settle: { tax: -88888888, local: -8888888 } } }));
    expect(gridOf(data, WHEN).cut.map(([key]) => key)).toEqual(['pension', 'health', 'care', 'job', 'tax', 'local', 'again', 'againLocal', 'minus']);
    const pages = await draw(data);
    expect(pages.flatMap(over)).toEqual([]);
    const all = pages.map(x => x.all).join(' ');
    expect(all).toContain('-88,888,888 -8,888,888');
    expect(all).toContain(`연말정산으로 돌려주거나 더 뗀 세금(${'나'.repeat(20)} 외 19명, 모두 -1,955,555,520원)을 넣지 않았습니다.`);
  });

  it('몇 분이든 잘리는 글이 없고 합계 앞에 적어도 한 분이 있다', async () => {
    for (let n = 1; n <= MANY.people; n++) {
      const pages = await draw(big(n));
      expect(pages.flatMap(over)).toEqual([]);
      const at = pages.findIndex(x => x.all.includes(`합계 ${n}명`));
      expect(pages[at].all).toMatch(/나{20}/);
    }
  });

  it('이름 아래에는 일한 날과 시간을 적는다', () => {
    expect([workText({ way: 'hour', sums: { days: 2, work: 570 } }), workText({ way: 'month', sums: { days: 0, work: 0 } }), workText({ way: 'sum', sums: { days: 0, work: 0 } })]).toEqual(['2일, 9시간 30분', '일한 날 없음', '']);
  });
});
