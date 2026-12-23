import { describe, expect, it } from 'vitest';
import { calc } from './calc.js';
import { clean } from './doc.js';
import { build } from './form.js';
import { cellsOf, roomFor, sheets } from './layout.js';
import { tiny } from './tiny.mjs';

const lines = (count, more) => ({ lines: '떡', at: [10, 10], cols: [[50, '이름', '{이름}']], row: 8, count, ...more });
const form = (pages, fields = []) => build(tiny([...fields, { name: '떡', type: 'rows', cols: [{ name: '이름', type: 'text' }] }], [], { pages }));
// 줄을 n 개 적었을 때 장마다 [첫 줄, 줄이 더 남았는지]
const pagesOf = (made, n, more) => sheets(made, calc(made, clean(made, { 떡: Array.from({ length: n }, (_, i) => ({ 이름: `떡${i}` })), ...more }))).map(({ start, more: left }) => [start['떡'], left]);

describe('장 나누기', () => {
  const long = form([{ draw: [lines(3)] }, { again: '떡', draw: [lines(5)] }]);

  it('줄이 넘치면 이어지는 장이 생긴다', () => {
    expect(pagesOf(long, 0)).toEqual([[0, false]]);
    expect(pagesOf(long, 3)).toEqual([[0, false]]);
    expect(pagesOf(long, 4)).toEqual([[0, true], [3, false]]);
    expect(pagesOf(long, 8)).toEqual([[0, true], [3, false]]);
    expect(pagesOf(long, 14)).toEqual([[0, true], [3, true], [8, true], [13, false]]);
  });

  it('첫 장이 되풀이되는 양식도 빈 종이가 한 장 나온다', () => {
    const one = form([{ again: '떡', draw: [lines(4)] }]);
    expect([0, 4, 5, 9].map(n => pagesOf(one, n).length)).toEqual([1, 1, 2, 3]);
  });

  it('나란히 놓은 표는 줄을 나눠 갖는다', () => {
    const pair = form([{ draw: [lines(3), lines(3, { from: 4 })] }]);
    expect(roomFor(pair.pages, '떡')).toBe(6);
    expect(pagesOf(pair, 6)).toEqual([[0, false]]);
    const gap = form([{ draw: [lines(3), lines(3, { from: 5 })] }]); // 넷째 줄을 그릴 표가 없다
    expect(roomFor(gap.pages, '떡')).toBe(3);
    expect(() => pagesOf(gap, 6)).toThrow('종이보다 3줄 많습니다');
  });

  it('한 장짜리에 줄이 넘치면 말없이 버리지 않고 알린다', () => {
    expect(() => pagesOf(form([{ draw: [lines(3)] }]), 5)).toThrow('\'떡\' 에 적은 줄이 종이보다 2줄 많습니다');
  });

  // 넷째 줄까지 적은 서류. 사진은 줄마다 n 장
  const album = { image: '떡.사진', at: [10, 10, 100, 100], each: 4 };
  const withPhotos = build(tiny([{ name: '떡', type: 'rows', cols: [{ name: '이름', type: 'text' }, { name: '사진', type: 'photo' }] }], [], { pages: [{ draw: [lines(3)] }, { again: '떡', draw: [lines(5)] }, { again: '떡.사진', draw: [album] }] }));
  const photoPages = (...counts) => sheets(withPhotos, calc(withPhotos, clean(withPhotos, { 떡: counts.map(n => ({ 이름: '떡', 사진: Array.from({ length: n }, () => 'data:image/png;base64,AA==') })) }))).map(({ start, more }) => [start['떡'], start['떡.사진'], more]);

  it('사진이 있을 때만 사진을 놓는 장이 생기고, 남는 동안 되풀이한다', () => {
    expect(photoPages(0, 0)).toEqual([[0, 0, false]]);
    expect(photoPages(1, 0, 3)).toEqual([[0, 0, false], [3, 0, false]]);
    expect(photoPages(2, 3, 4)).toEqual([[0, 0, false], [3, 0, false], [3, 4, false], [3, 8, false]]);
    expect(photoPages(1, 1, 1, 2)).toEqual([[0, 0, true], [3, 0, false], [8, 0, false], [8, 4, false]]); // 이어짐은 줄이 남았을 때만 참이다
    expect(roomFor(withPhotos.pages, '떡.사진')).toBe(Number.POSITIVE_INFINITY);
  });

  it('되풀이하지 않는 장에 사진이 넘치면 말없이 버리지 않고 알린다', () => {
    const single = build(tiny([{ name: '사진', type: 'photo', max: 9 }], [{ image: '사진', at: [10, 10, 100, 100], each: 4 }]));
    const of = n => sheets(single, calc(single, clean(single, { 사진: Array.from({ length: n }, () => 'data:image/png;base64,AA==') })));
    expect(of(4)).toHaveLength(1);
    expect(roomFor(single.pages, '사진')).toBe(4);
    expect(() => of(6)).toThrow('\'사진\' 의 사진이 종이보다 2장 많습니다');
  });

  it('조건이 맞는 장만 나온다', () => {
    const extra = form([{ draw: [lines(3)] }, { when: { 메모: true }, draw: [] }], [{ name: '메모', type: 'text' }]);
    expect(pagesOf(extra, 1)).toHaveLength(1);
    expect(pagesOf(extra, 1, { 메모: '있음' })).toHaveLength(2);
  });

  it('적을 수 있는 줄 수를 종이에서 센다', () => {
    const swap = [{ name: '꼴', type: 'pick', options: ['가', '나'] }];
    const either = form([{ draw: [lines(10, { when: { 꼴: '가' } }), lines(13, { when: { 꼴: '나' } })] }], swap);
    expect(either.map['떡'].max).toBe(10); // 어느 모양으로 바꿔도 들어가는 만큼
    expect(long.map['떡'].max).toBe(200);
    const two = build(tiny(['떡', '술'].map(name => ({ name, type: 'rows', cols: [{ name: '이름', type: 'text' }] })), [], { pages: [{ draw: [lines(3), lines(2, { lines: '술' })] }, { again: '떡', draw: [lines(5), lines(4, { lines: '술' })] }] }));
    expect(two.map['술'].max).toBe(2); // 둘째 장은 떡이 넘칠 때만 나온다
  });
});

describe('칸 펴기', () => {
  it('span 과 down 으로 합친 칸의 자리', () => {
    const table = { table: [10, 20], cols: [5, 10, 20], rows: [[4, ['가', { down: 2 }], ['나', { span: 2 }]], [6, '다', '라']] };
    expect(cellsOf(table).map(({ text, at }) => [text, ...at])).toEqual([['가', 10, 20, 5, 10], ['나', 15, 20, 30, 4], ['다', 15, 24, 10, 6], ['라', 25, 24, 20, 6]]);
  });

  it('모양은 뒤에 적은 것이 앞을 덮는다', () => {
    const styles = { cell: { size: 9 }, label: { bold: true, color: '#111111' } };
    const [a, b] = cellsOf({ table: [0, 0], cols: [[5, 'label'], 5], rows: [[4, ['가', { color: '#222222' }], '나']] }, styles);
    expect(a.s).toMatchObject({ size: 9, bold: true, color: '#222222' });
    expect(b.s).toMatchObject({ size: 9, line: '#1F2933' });
    expect(b.s.bold).toBe(undefined);
  });

  it('적은 줄 아래 가장 넓은 칸에 끝을 알린다', () => {
    const el = lines(4, { cols: [[10, '번호', '{#}'], [50, '이름', '{이름}']], end: '이하 여백' });
    const ends = n => cellsOf(el, {}, { 떡: Array.from({ length: n }, () => ({})) }).filter(({ text }) => text === '이하 여백').map(({ at }) => at);
    expect(ends(2)).toEqual([[20, 26, 50, 8]]);
    expect(ends(0)).toEqual([]);
    expect(ends(4)).toEqual([]);
  });
});
