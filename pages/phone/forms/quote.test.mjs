import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import { calc } from '../form/calc.js';
import { unprinted } from '../form/check-paper.js';
import { check, read } from '../form/check.js';
import { clean, copy } from '../form/doc.js';
import { plan } from '../form/paint.js';
import quote from './quote.js';

const form = read(quote);
const items = list => list.map(([수량, 단가, 과세 = '과세'], i) => ({ 품명: `품목 ${i + 1}`, 규격: '', 단위: '', 수량, 단가, 과세 }));
const run = (방식, list, more) => calc(form, { ...form.example, '부가세 방식': 방식, '품목': items(list), ...more });
const sums = all => ['공급가액', '부가세', '합계'].map(name => all[name]);
const free = { '면세 품목': ['함께 팝니다'] };

// 종이에 적힌 글을 장마다 모은다. 칸에 다 들어가지 않은 글이 있으면 멈춘다
function words(values) {
  const lines = ['save', 'restore', 'translate', 'scale', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'stroke', 'arc', 'ellipse', 'drawImage'];
  const ctx = Object.assign(fakeCanvas(), Object.fromEntries(lines.map(name => [name, () => {}])));
  const pages = plan(paper(ctx, 1654, form.paper), form, clean(form, values), new Map(), (text) => {
    throw new Error(`칸이 좁습니다: ${text}`);
  });
  return pages.map((page) => {
    const from = ctx.drawn.length;
    page();
    return ctx.drawn.slice(from).map(({ str }) => str);
  });
}

it('정의에 고칠 곳이 없고, 종이에 빠진 칸도 없다', () => {
  expect(check(quote)).toEqual([]);
  expect(unprinted(form)).toEqual([]);
});

// 답은 사이트에 올린 엑셀 견적서(quote-blank.xlsx)에 같은 품목을 적고 LibreOffice 로 계산해 얻었다. 할인은 단가를 음수로 적은 줄이다
describe('엑셀 견적서와 같은 답', () => {
  const paint = [[10, 40000], [2, 225000], [1, 150000]]; // 안내 글의 사무실 도배
  const chairs = [[6, 129000], [4, 185000], [4, 74000], [5, 24500], [1, 40000]]; // 엑셀에 든 예시
  const odd = [[1, 12345], [1, 12345], [1.5, 33333], [1.15, 1010], [0.333, 10005]]; // 다 더한 다음에 반올림하면 답이 달라진다
  it.each([
    ['별도', paint, null, [1000000, 100000, 1100000]],
    ['별도', paint, 50000, [950000, 95000, 1045000]],
    ['별도', chairs, 50000, [1922500, 192250, 2114750]],
    ['별도', odd, null, [79184, 7919, 87103]],
    ['별도', odd, 12345, [66839, 6684, 73523]],
    ['포함', [[1, 1000000]], null, [909091, 90909, 1000000]],
    ['포함', paint, 50000, [863636, 86364, 950000]],
    ['포함', odd, null, [71986, 7198, 79184]],
    ['포함', odd, 12345, [60763, 6076, 66839]],
    ['없음', paint, 50000, [null, null, 950000]],
    ['없음', odd, null, [null, null, 79184]],
  ])('%s %j, 할인 %s', (방식, list, 할인, answer) => {
    expect(sums(run(방식, list, { 할인 }))).toEqual(answer);
  });
});

// 답은 안내 글 '거래명세서 쓰는 법' 에 적은 금액이다
it('반품은 수량을 빼는 수로, 덤은 단가를 0원으로 적는다', () => {
  const cups = [[10, 42000], [5, 31000], [4, 9500], [-1, 42000], [1, 0]];
  expect(sums(run('별도', cups, { 할인: 20000 }))).toEqual([551000, 55100, 606100]);
  expect(sums(run('별도', [[-1, 42000]]))).toEqual([-42000, -4200, -46200]);
});

describe('면세가 섞인 품목', () => {
  const mixed = [[1, 100000], [1, 50000, '면세']];

  it('면세 줄에는 부가세가 붙지 않고, 깎아 준 품목이 과세일 때만 부가세가 줄어든다', () => {
    const four = (more) => {
      const all = run('별도', mixed, { ...free, ...more });
      return [...sums(all), all['그중 면세']];
    };
    expect(four()).toEqual([150000, 10000, 160000, 50000]);
    expect(four({ '할인': 10000, '할인 과세': '과세' })).toEqual([140000, 9000, 149000, 50000]);
    expect(four({ '할인': 10000, '할인 과세': '면세' })).toEqual([140000, 10000, 150000, 40000]);
    expect(sums(run('포함', [[1, 110000], [1, 50000, '면세']], free))).toEqual([150000, 10000, 160000]);
  });

  it('모두 면세이면 부가세 줄이 없고, 우리 정보에서 면세를 꺼도 전에 적은 금액은 그대로다', () => {
    expect(sums(run('별도', [[1, 50000, '면세']], { ...free, 할인: 5000 }))).toEqual([null, null, 45000]);
    expect(sums(run('별도', mixed))).toEqual([150000, 10000, 160000]);
  });

  it('종이의 품목 옆에 면세라고 적힌다', () => {
    const [page] = words({ ...form.example, ...free, 품목: items(mixed) });
    expect(page).toEqual(expect.arrayContaining(['품목 1', '품목 2 (면세)', '그중 면세', '160,000원']));
  });
});

describe('거래명세서로 바꾸면', () => {
  const bill = { ...copy(form, form.example, {}, new Date(2027, 0, 20)), 서류: '거래명세서' };
  const all = more => calc(form, { ...form.example, ...bill, ...more });

  it('품목과 합계는 그대로이고, 견적서에만 있던 칸은 빠진다', () => {
    expect(all()).toMatchObject({ '받는 곳': '보기카페', '날짜': '2027-01-20', '메모': '', '합계': 1100000, '유효 기간': '', '계약금': null, '잔금': null, '돈을 받는 날': '', '내실 금액': null });
    const [[before], [after]] = [words(form.example), words({ ...form.example, ...bill })];
    expect(before).toEqual(expect.arrayContaining(['1,100,000원', '일금 백십만원정', '유효 기간', '2027년 1월 15일까지', '아래와 같이 견적합니다.', '계약할 때 300,000원, 일이 끝난 날 800,000원']));
    expect(after).toEqual(expect.arrayContaining(['1,100,000원', '40,000', '45,000', '15,000', '아래와 같이 거래했습니다.', '이 거래명세서는 세금계산서를 대신하지 않습니다.']));
    expect(after.filter(text => /견적|유효 기간|계약할 때|내실 금액/.test(text))).toEqual([]);
  });

  it('이전 잔액을 더하고 받은 돈을 뺀 것이 내실 금액이다', () => {
    expect(all({ '이번 입금': 300000 })['내실 금액']).toBe(800000);
    expect(all({ '이전 잔액': 220000, '이번 입금': 300000 })['내실 금액']).toBe(1020000);
    expect(words({ ...form.example, ...bill, '이번 입금': 1200000 })[0]).toContain('더 내신 돈 100,000원');
  });
});

it('품목이 많으면 다음 장에 이어진다', () => {
  const pages = count => words({ ...form.example, 품목: items(Array.from({ length: count }, () => [1, 1000])) }).length;
  expect([0, 12, 13, 43, 44].map(pages)).toEqual([1, 1, 2, 2, 3]);
});
