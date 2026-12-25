// 임금명세서 한 장: 법에 나온 것이 모두 적히는지, 종이와 칸 밖으로 나가지 않는지, 여러 사람 것을 묶을 때 섞이지 않는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../phone/core/fake-canvas.mjs';
import { A4, paper } from '../phone/core/paper.js';
import { forMonth, isShort, pagesOf } from './draw.js';
import { dice } from './ledger.mjs';
import { namesOf, pairs } from './make.js';

const plain = text => text.replaceAll('\u00A0', ' ');
const mm = A4.w / 1654;
function brush() {
  const ctx = fakeCanvas();
  const lines = [];
  const quiet = new Proxy({ ...ctx, moveTo: (x, y) => lines.push(y * mm), lineTo: (x, y) => lines.push(y * mm) }, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => Reflect.set(all, key, value) });
  return { p: paper(quiet, 1654, A4), ctx, lines };
}
// 그린 쪽마다 { 글, 넘친 글, 가장 아래 }
function look(make) {
  const { p, ctx, lines } = brush();
  return make(p).map((draw) => {
    ctx.drawn.length = 0;
    lines.length = 0;
    draw();
    return {
      all: plain(ctx.drawn.map(x => x.str).filter(Boolean).join(' ')),
      drawn: ctx.drawn.map(x => ({ str: plain(x.str), y: x.y * mm })),
      over: ctx.drawn.filter(({ width, max, y, str }) => str && (width > max + 0.5 || y < 0 || y * mm > A4.h - 4)).map(x => x.str),
      low: Math.max(0, ...ctx.drawn.map(x => x.y * mm), ...lines),
    };
  });
}
const SLIP = {
  month: '2026-12',
  kind: '',
  payday: '2027-01-08',
  firm: '별빛국밥',
  facts: [['성명', '김보기'], ['생년월일', '1990년 1월 5일'], ['부서', '홀'], ['직급', '매니저']],
  earn: [['기본급', 2800600], ['식대', 200000], ['연장근로수당', 241200]],
  cut: [['국민연금', 133000], ['건강보험', 100680], ['소득세', 78170]],
  gross: 3241800,
  cuts: 311850,
  net: 2929950,
  work: ['근무일수 22일', '연장 12시간'],
  ways: [['연장근로수당', '12시간 × 13,400원 × 1.5', 241200]],
  note: '',
  foot: true,
  example: false,
};

describe('한 장', () => {
  it('성명, 지급일, 항목마다 금액, 합계, 계산방법, 실지급액이 모두 있다', () => {
    const [{ all, over }, ...rest] = look(p => pagesOf(p, SLIP));
    expect([rest, over]).toEqual([[], []]);
    ['임 금 명 세 서', '2026년 12월분', '별빛국밥', '지급일 2027년 1월 8일', '김보기', '1990년 1월 5일', '매니저', '기본급', '2,800,600', '연장근로수당', '12시간 × 13,400원 × 1.5', '국민연금', '133,000', '지급액 계', '3,241,800', '공제액 계', '311,850', '실지급액', '2,929,950원', '근무일수 22일', 'too-liz.com에서 만든 서류입니다']
      .forEach(x => expect(all).toContain(x));
    expect(all).not.toMatch(/예시|undefined|NaN|null/);
  });
  it('본보기에는 예시라고 적고, 비운 것은 빈자리로 둔다', () => {
    expect(look(p => pagesOf(p, { ...SLIP, example: true }))[0].all).toContain('이름과 금액은 모두 예시입니다.');
    const [{ all, over }] = look(p => pagesOf(p, { ...SLIP, month: '', payday: '', firm: '', work: [], ways: [], foot: false }));
    expect(over).toEqual([]);
    expect(all).not.toMatch(/지급일|too-liz|계산방법|년 .*월분/);
  });
  it('몇 월분인지와 상여', () => {
    expect([forMonth({ month: '2026-12', kind: '' }), forMonth({ month: '2026-12', kind: '상여' }), forMonth({ month: '', kind: '' })]).toEqual(['2026년 12월분', '2026년 12월 상여', '']);
  });
  it('돌려주는 돈은 앞에 -를 적는다', () => {
    const [{ all }] = look(p => pagesOf(p, { ...SLIP, cut: [['연말정산 소득세', -210000]], cuts: -210000, net: 3451800 }));
    expect(all.split('-210,000').length).toBe(3);
  });
  it('이름과 항목과 셈한 말이 아주 길어도 칸 안에 들어간다', () => {
    const [{ over, all }] = look(p => pagesOf(p, { ...SLIP, firm: '주식회사 별빛달빛햇빛은하수유통물류상사 하늘지점', facts: [['성명', 'NGUYEN THI PHUONG HANEUL BYEOL'], ['사번', '2026-0001-0002-0003']], earn: [['미사용연차휴가근로수당(전년도 정산분)', 123456789]], ways: [['미사용연차휴가근로수당(전년도 정산분)', '남은 날수 12.5일 × 하루 통상임금 128,640원에 회사 규정에 따라 더 얹어 준 금액까지 합한 것', 123456789]] }));
    expect(over).toEqual([]);
    expect(all).toContain('123,456,789');
  });
});

describe('항목이 많은 사람', () => {
  const many = (n, m, k) => ({ ...SLIP, earn: Array.from({ length: n }, (_, i) => [`지급 항목 ${i + 1}`, 10000 + i]), cut: Array.from({ length: m }, (_, i) => [`공제 항목 ${i + 1}`, 20000 + i]), ways: Array.from({ length: k }, (_, i) => [`지급 항목 ${i + 1}`, `${i + 1}시간 × 10,000원`, 10000 + i]) });
  it('줄을 줄여서 한 장에 담고, 그래도 넘치면 계산방법을 다음 쪽으로 넘긴다', () => {
    const counts = [[5, 5, 3], [14, 10, 8], [20, 14, 16], [30, 20, 30]].map(([n, m, k]) => {
      const pages = look(p => pagesOf(p, many(n, m, k)));
      const all = pages.map(x => x.all).join(' ');
      pages.forEach(x => expect([x.over, x.low < A4.h - 3]).toEqual([[], true]));
      Array.from({ length: n }, (_, i) => expect(all).toContain(`${(10000 + i).toLocaleString('ko-KR')}`));
      Array.from({ length: k }, (_, i) => expect(all).toContain(` ${i + 1}시간 × 10,000원`));
      return pages.length;
    });
    expect([counts[0], counts[1], counts[3]]).toEqual([1, 1, 2]);
  });
  it('둘째 쪽에도 누구의 것인지 적는다', () => {
    const [first, second] = look(p => pagesOf(p, many(30, 20, 30)));
    expect(first.all).toContain('계산방법은 다음 쪽에 있습니다.');
    expect(second.all).toContain('2026년 12월분 임금명세서 계산방법');
    expect(second.all).toContain('별빛국밥 · 김보기');
  });
  it('적을 계산방법이 없으면 항목이 아무리 많아도 한 쪽이고, 다음 쪽에 있다고 하지 않는다', () => {
    [[20, 14], [30, 20], [34, 26]].forEach(([n, m]) => {
      const pages = look(p => pagesOf(p, many(n, m, 0)));
      expect([n, pages.length, pages[0].over, pages[0].low < A4.h - 3, pages[0].all.includes('다음 쪽')]).toEqual([n, 1, [], true, false]);
    });
  });
  it('맨 아래에 적는 말이 실지급액과 겹치지 않는다', () => {
    for (let n = 1; n <= 34; n++) {
      [0, 3, n].forEach((k) => {
        const [first] = look(p => pagesOf(p, many(n, Math.min(n, 26), Math.min(k, n))));
        const at = word => first.drawn.find(x => x.str.includes(word))?.y;
        const [net, said, foot] = ['실지급액', '다음 쪽에 있습니다', 'too-liz.com에서'].map(at);
        expect([n, k, (said ?? net + 9) > net + 3, (foot ?? 999) > (said ?? net) + 3]).toEqual([n, k, true, true]);
      });
    }
  });
  it('아무 개수나 넣어도 종이 밖으로 나가지 않는다', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { int, chance } = dice(seed);
      const one = { ...many(int(1, 34), int(0, 26), 0), note: chance(0.3) ? '궁금한 것은 사무실로 물어보세요. '.repeat(int(1, 5)) : '', work: chance(0.5) ? Array.from({ length: int(1, 9) }, (_, i) => `시간 ${i} 12.5시간`) : [] };
      one.ways = one.earn.slice(0, int(0, one.earn.length)).map(([label, n]) => [label, chance(0.2) ? '아주 길게 적은 계산방법입니다 '.repeat(5) : '3시간 × 12,000원', n]);
      look(p => pagesOf(p, one)).forEach(x => expect([seed, x.over, x.low < A4.h - 3]).toEqual([seed, [], true]));
    }
  });
});

describe('한 장에 두 분씩', () => {
  const people = ['김보기', '이하늘', '박구름', '최나무', '정바다'].map((name, i) => ({ ...SLIP, facts: [['성명', name]], net: 1000000 + i }));
  it('두 분이 위아래로 나뉘고 겹치지 않는다. 홀수이면 마지막 장에 한 분', () => {
    const pages = look(p => pairs(p, people).flat());
    expect(pages.map(x => ['김보기', '이하늘', '박구름', '최나무', '정바다'].filter(y => x.all.includes(y)))).toEqual([['김보기', '이하늘'], ['박구름', '최나무'], ['정바다']]);
    const at = (name, page) => page.drawn.find(x => x.str === name).y;
    expect(at('김보기', pages[0])).toBeLessThan(A4.h / 2);
    expect(at('이하늘', pages[0])).toBeGreaterThan(A4.h / 2);
    const last = pages[0].drawn.filter(x => x.str.includes('1,000,000원')).map(x => x.y);
    expect(last).toHaveLength(1);
    expect(last[0]).toBeLessThan(A4.h / 2);
    pages.forEach(x => expect(x.over).toEqual([]));
  });
  it('항목이 많아 반 장에 안 들어가는 분은 한 장에 따로 담는다', () => {
    const long = { ...people[1], earn: Array.from({ length: 24 }, (_, i) => [`수당 ${i}`, 1000]), ways: [] };
    const { p } = brush();
    expect([isShort(p, people[0]), isShort(p, long)]).toEqual([true, false]);
    const pages = look(q => pairs(q, [people[0], long, people[2], people[3]]).flat());
    expect(pages.map(x => ['김보기', '이하늘', '박구름', '최나무'].filter(y => x.all.includes(y)))).toEqual([['김보기'], ['이하늘'], ['박구름', '최나무']]);
  });
  it('받는 파일의 이름이 겹치면 번호를 붙인다', () => {
    expect(namesOf(['송아리', '김보기', '송아리', '송아리'])).toEqual(['송아리.pdf', '김보기.pdf', '송아리 2.pdf', '송아리 3.pdf']);
  });
});
