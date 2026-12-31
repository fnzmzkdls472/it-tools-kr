import { describe, expect, it } from 'vitest';
import { readAmount, today } from './shared.js';

describe('금액 읽기', () => {
  it.each([
    ['1,500,000', 1500000],
    ['1500000', 1500000],
    ['1,500,000원', 1500000],
    ['１００００', 10000],
    ['150만', 1500000],
    ['5 만원', 50000],
    ['3만 5천', 35000],
    ['1.5백만', 1500000],
    ['2백 50만원', 2500000],
    ['30만 5백원', 300500],
    ['500천원', 500000],
    ['백만원', 1000000],
    ['천만원', 10000000],
    ['이백만원', 2000000],
    ['오십만원', 500000],
    ['삼만오천원', 35000],
    ['5천만', 50000000],
    ['1억 2천', 120000000],
    ['1억 2천만원', 120000000],
    ['1억 5000', 150000000],
    ['1억 5,000원', 100005000],
    ['₩400,000', 400000],
    ['\\400,000', 400000],
    ['400,000원정', 400000],
    ['0', 0],
    ['', 0],
    ['  ', 0],
    ['원', 0],
  ])('%s 은 %i', (text, amount) => {
    expect(readAmount(text)).toBe(amount);
  });

  // 짐작해서 틀린 금액을 보내게 하느니 다시 적어 달라고 한다
  it.each([
    '1월 50만원', '3회 50만원', '50만원 (3회)', '50만원 (세후)', '12/28 40만원', '12.28 400000',
    '3 500000', '500 000', '400.000', '1,000.5', '-50000', '0.5', '약 50만', '50만~60만', '$500', '만원만', '수업비',
  ])('%s 은 읽지 않는다', (text) => {
    expect(readAmount(text)).toBeNaN();
  });
});

describe('한국의 오늘', () => {
  it.each([
    ['2026-12-31T14:59:00Z', '2026-12-31'],
    ['2026-12-31T15:00:00Z', '2027-01-01'],
    ['2027-01-01T14:59:59Z', '2027-01-01'],
    ['2028-02-28T15:00:00Z', '2028-02-29'],
  ])('세계 표준시 %s 는 한국의 %s', (now, day) => {
    expect(today(Date.parse(now))).toBe(day);
  });
});

describe('답을 화면 아래에 붙이는 계산 쪽', () => {
  it('답을 감싼 것이 calc.css 에서 없는 셈 친 것뿐이다. 다른 것으로 감싸면 붙지 않는다', async () => {
    for (const name of ['car', 'young', 'vat', 'severance', 'settlement', 'leave', 'academy', 'refund']) {
      const { page } = await import(`./${name}.mjs`);
      const box = new DOMParser().parseFromString(await page(), 'text/html').querySelector('.float');
      const outer = [];
      for (let el = box.querySelector('.answer').parentElement; el !== box; el = el.parentElement) {
        outer.push(el.id);
      }
      expect(outer.filter(id => id !== 'out' && id !== 'result'), name).toEqual([]);
    }
  });
});
