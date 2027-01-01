import { describe, expect, it } from 'vitest';
import demo from '../../demo.json';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { comma } from '../core/money.js';
import { paper } from '../core/paper.js';
import { example } from './example.js';
import { MAX, newCustomer, sums } from './model.js';
import { letters } from './seal.js';
import { sheet } from './sheet.js';

const WIDTH = 1654;
const me = { ...example.me, seal: '' }; // 도장은 진짜 캔버스가 있어야 그린다

// 쪽마다 그린 글의 목록. 어느 쪽에서든 글자가 너무 작거나 칸을 넘으면 틀린 것이다
function draw(data, who = '0', options) {
  const ctx = fakeCanvas();
  const p = paper(ctx, WIDTH);
  const s = sums(data, '2026-12').get(who);
  return sheet(p, s, data.me, options).map((page) => {
    ctx.drawn.length = 0;
    page();
    const drawn = ctx.drawn.filter(({ str }) => str);
    for (const { str, width, max, size } of drawn) {
      expect(size / p.k / 25.4 * 72, str).toBeGreaterThanOrEqual(6.49);
      expect(width, str).toBeLessThanOrEqual(max + 0.5);
    }
    return drawn.map(({ str }) => str.replace(/\u00A0/g, ' '));
  });
}
const of = (change = {}, mine = {}) => ({ ...example, rows: example.rows, ...change, me: { ...me, ...mine } });
const paid = (day, got, memo = '') => ({ who: '0', day, got, memo });
const sales = n => Array.from({ length: n }, (_, i) => ({ who: '0', day: `2026-12-${String(1 + i % 25).padStart(2, '0')}`, item: `품목${i}`, spec: '', qty: 1, price: 1000, free: false, memo: '' }));

describe('명세서', () => {
  it('예시 세 곳은 한 장에 들어가고, 받을 돈이 엑셀과 같다', () => {
    for (const [i, { due }] of demo.customers.entries()) {
      const pages = draw(of(), `${i}`);
      expect(pages).toHaveLength(1);
      expect(pages[0]).toContain(comma(due));
      expect(pages[0]).toContain('이하 여백');
    }
  });

  it('맨 아래 작은 글을 누르면 명세서를 만드는 쪽이 열리고, 글을 빼면 없다', () => {
    const links = (foot) => {
      const p = paper(fakeCanvas(), WIDTH);
      sheet(p, sums(example, '2026-12').get('0'), { ...me, foot }).forEach(page => page());
      return p.links.map(([, y,, h, url]) => [y > 275 && y + h < 297, url]);
    };
    expect(links(true)).toEqual([[true, 'https://too-liz.com/phone/monthly-statement?from=doc']]);
    expect(links(false)).toEqual([]);
  });

  it('150줄은 네 쪽이다. 표 머리와 쪽 번호는 쪽마다, 합계는 마지막 쪽에만 있다', () => {
    const pages = draw(of({ rows: sales(150) }));
    expect(pages).toHaveLength(4);
    pages.forEach((texts, i) => {
      expect(texts).toContain(`${i + 1} / 4쪽`);
      expect(texts).toContain('공급가액');
      expect(texts.includes('합계 150줄')).toBe(i === 3);
      expect(texts.includes('다음 쪽에 이어집니다')).toBe(i < 3);
    });
    const items = pages.flat().filter(str => str.startsWith('품목') && str !== '품목');
    expect(new Set(items).size).toBe(150);
    expect(items).toHaveLength(150);
  });

  it('줄이 몇이든 합계만 혼자 다음 쪽으로 가지 않는다', () => {
    for (let n = 1; n <= 90; n++) {
      const last = draw(of({ rows: sales(n) })).at(-1);
      expect(last.some(str => /^품목\d/.test(str)), `${n}줄`).toBe(true);
    }
  });

  it('가장 긴 글과 큰 숫자도 칸을 넘지 않는다', () => {
    const long = key => '긴글자를띄어쓰지않고'.repeat(6).slice(0, MAX[key]);
    const texts = Object.fromEntries(['name', 'owner', 'number', 'address', 'trade', 'goods', 'phone', 'account'].map(key => [key, long(key)]));
    const customers = [{ ...example.customers[0], ...texts, first: -987654321098 }];
    const rows = [
      { who: '0', day: '2026-12-01', item: long('item'), spec: long('spec'), qty: -1234.56, price: 12345678.5, free: false, memo: long('memo') },
      ...Array.from({ length: 40 }, () => ({ who: '0', day: '2026-12-05', got: 123456789, memo: long('memo') })),
    ];
    draw(of({ customers, rows }, texts));
  });

  it('적지 않은 칸은 줄째 빠진다', () => {
    const bare = { ...example.customers[0], owner: '', number: '', address: '', trade: '', goods: '', phone: '' };
    const [texts] = draw(of({ customers: [bare] }, { owner: '', number: '', address: '', trade: '', goods: '', phone: '', account: '', foot: false }));
    for (const gone of ['대표자', '등록번호', '주소', '업태/종목', '전화', '입금 계좌', 'too-liz.com에서 만든 명세서입니다']) {
      expect(texts).not.toContain(gone);
    }
    expect(texts.filter(str => str === '상호')).toHaveLength(2);
  });

  it('부가세를 적지 않으면 세액 칸이 없고 금액 칸만 있다', () => {
    const [texts] = draw(of({}, { vat: 'none' }));
    expect(texts).toContain('금액');
    expect(texts).not.toContain('세액');
    expect(texts).not.toContain('공급가액');
  });

  it('네 칸의 이름은 엑셀과 같고, 받는 사람이 읽는 말이다', () => {
    const names = texts => texts.filter(str => /^(이전 잔액|[＋－＝] )/.test(str));
    expect(names(draw(of())[0])).toEqual(['이전 잔액', '＋ 이번 기간 합계', '－ 이번 기간 입금', '＝ 내실 금액']);
    // 미리 받아 둔 돈은 빼기로, 더 낸 돈은 이름을 바꾸고 빼기 없이 적는다
    const [texts] = draw(of({ customers: [{ ...example.customers[0], first: -50000 }], rows: [paid('2026-12-03', 100000), paid('2026-12-10', 250000)] }));
    expect(names(texts)).toEqual(['이전 잔액', '＋ 이번 기간 합계', '－ 이번 기간 입금', '＝ 더 내신 금액']);
    expect(texts).toEqual(expect.arrayContaining(['-50,000', '350,000', '400,000', '이 기간에는 납품이 없습니다']));
    expect(texts.join(' ')).toContain('12-03 100,000원, 12-10 250,000원');
  });

  it('기간이 끝난 뒤에 받은 돈은 칸을 하나 더 두어 빼고, 언제 얼마인지 적는다', () => {
    const first = { ...example.customers[0], first: 0 };
    const [texts] = draw(of({ customers: [first], rows: [...sales(1), paid('2027-01-05', 400), paid('2027-01-09', 5000, '현금')] }));
    expect(texts).toEqual(expect.arrayContaining(['－ 그 뒤 입금', '1,100', '＝ 내실 금액', '0', '입금 내역']));
    expect(texts.join(' ')).toContain('01-05 400원, 01-09 5,000원 가운데 700원(현금)');
    expect(texts.filter(str => str.includes('내실 금액'))).toHaveLength(1); // 낼 돈이 없으면 계좌 옆에 금액을 적지 않는다
  });

  it('입금 계좌 옆에 내실 금액을 적고, 여러 쪽이면 첫 쪽에도 둔다', () => {
    const pays = texts => [texts.includes('입금 계좌'), texts.includes(me.account), texts.filter(str => str === `${comma(demo.customers[0].due)}원`).length];
    expect(draw(of()).map(pays)).toEqual([[true, true, 1]]);
    const money = `${comma(example.customers[0].first + 60 * 1100)}원`;
    const pages = draw(of({ rows: sales(60) }));
    expect(pages.map(texts => texts.filter(str => str === money || str === me.account))).toEqual([[money, me.account], [money, me.account]]);
  });

  it('받는 곳을 상호만 적었으면 빈 줄 대신 상호를 크게 적는다', () => {
    const only = { ...newCustomer('가나카페'), id: '0' };
    const [texts] = draw(of({ customers: [only] }));
    expect(texts).toContain('가나카페 귀하');
    expect(texts.filter(str => str === '등록번호')).toHaveLength(1);
    expect(draw(of({ customers: [{ ...only, phone: '010-0000-0001' }] }))[0].filter(str => str === '등록번호')).toHaveLength(2);
  });

  it('규격은 끝까지 다 나온다', () => {
    const long = ['A4 스테인리스M8x25 수입산', '가나다라마바사아자차카타파하거너더러머버', '스테인리스 M8x25 100개입'];
    const rows = long.map((spec, i) => ({ ...sales(1)[0], item: `나사${i}`, spec }));
    const all = draw(of({ rows }))[0].join('').replace(/ /g, '');
    for (const spec of long) {
      expect(all).toContain(spec.replace(/ /g, ''));
    }
    expect(all).not.toContain('…');
  });

  it('만든 날은 알려 주었을 때만 적는다', () => {
    expect(draw(of())[0].join()).not.toContain('만든 날');
    expect(draw(of(), '0', { today: '2027-01-02' })[0]).toContain('만든 날 2027년 1월 2일');
  });
});

describe('이름으로 만든 도장', () => {
  it('글자를 네모로 떨어지게 나눈다', () => {
    const read = name => letters(name).map(row => row.join('')).join('/');
    expect(read('김예시')).toBe('김예/시인');
    expect(read('가나')).toBe('가나/의인');
    expect(read('남궁예시')).toBe('남궁/예시');
    expect(read('주식회사 예시상사')).toBe('예시/상사');
    expect(read('예시유통사')).toBe('예시유/통사인');
    expect(read('(주)가나다라마바사')).toBe('가나다/라마바/사의인');
    expect(read('김')).toBe('김');
    expect(read('')).toBe('');
  });
});
