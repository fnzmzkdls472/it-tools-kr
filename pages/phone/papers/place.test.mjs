// 적은 것이 칸에 들어가는지. 글자 너비는 어림한다
import { describe, expect, it } from 'vitest';
import PLACES from '../../papers-own.json';
import { MAX, empty } from './model.js';
import { fit } from './place.js';

const measure = (str, bold) => [...str].reduce((sum, c) => sum + (c > '\u1100' ? 0.95 : ' ,.'.includes(c) ? 0.3 : 0.6), 0) * (bold ? 1.05 : 1);
const own = { ...empty(), name: '보기세탁소', tel: '02-123-4567', addr: '보기시 보기구 보기로 12, 1층' };
const lines = found => found.lines.map(line => line.map(({ str }) => str));
const place = { what: 'name', w: 60, h: 6, size: 4 };

describe('적은 것을 칸에 맞추기', () => {
  it('적은 것이 없으면 찍지 않는다', () => {
    expect(fit(place, empty(), measure)).toBe(null);
    expect(fit({ ...place, what: 'all' }, empty(), measure)).toBe(null);
    expect(fit({ ...place, what: 'name owner' }, { ...empty(), tel: '02' }, measure)).toBe(null);
  });

  it('자리가 넉넉하면 정해진 크기로 한 줄에 적고, 가게 이름만 굵다', () => {
    expect(fit(place, own, measure)).toMatchObject({ size: 4, tight: 1, lines: [[{ str: '보기세탁소', bold: true }]] });
    expect(fit({ ...place, what: 'tel' }, own, measure).lines).toEqual([[{ str: '02-123-4567', bold: false }]]);
  });

  it('여럿을 적는 칸은 이름과 전화번호를 한 줄에, 주소를 다음 줄에 적는다', () => {
    const all = { what: 'all', w: 60, h: 11, size: 3.4 };
    expect(lines(fit(all, own, measure))).toEqual([['보기세탁소', '02-123-4567'], ['보기시 보기구 보기로 12, 1층']]);
    expect(lines(fit(all, { ...own, tel: '', name: '' }, measure))).toEqual([['보기시 보기구 보기로 12, 1층']]);
    expect(lines(fit({ ...all, w: 34, h: 15 }, { ...own, addr: '' }, measure))).toEqual([['보기세탁소'], ['02-123-4567']]); // 좁으면 줄을 나눈다
  });

  it('주소가 길면 띄어쓴 곳에서 줄을 나눈다. 가게 이름은 글자부터 줄인다', () => {
    const addr = '보기도 보기시 보기구 아주긴보기로 123, 보기빌딩 지하 1층 105호';
    const wrapped = fit({ what: 'addr', w: 60, h: 12, size: 3.4 }, { ...own, addr }, measure);
    expect(wrapped.size).toBeCloseTo(3.4);
    expect(lines(wrapped).flat().join(' ')).toBe(addr);
    expect(wrapped.lines).toHaveLength(2);
    const named = fit({ ...place, w: 40, h: 12 }, { ...own, name: '보기동 네거리 옆 옛날 세탁소' }, measure);
    expect(named.size).toBeLessThan(4);
    expect(lines(named)).toEqual([['보기동 네거리 옆 옛날 세탁소']]);
  });

  it('어느 양식의 어느 칸이든, 적을 수 있는 만큼 길게 적어도 칸 밖으로 나가지 않는다', () => {
    const long = Object.fromEntries(Object.entries(MAX).map(([key, most]) => [key, (key === 'mail' ? 'long.name@example.com'.padEnd(most, 'x') : key === 'tel' || key === 'bizno' ? '010-1234-5678-9012-34' : '가나다라마 '.repeat(20)).slice(0, most).trim()]));
    const whole = Object.fromEntries(Object.entries(MAX).map(([key, most]) => [key, '뷁'.repeat(most)])); // 띄어쓴 곳이 없을 때
    for (const [name, { places }] of Object.entries(PLACES)) {
      for (const one of places) {
        for (const text of [own, long, whole]) {
          const found = fit(one, text, measure);
          if (!found) {
            continue;
          }
          const { size, tight, long: wide, lines: rows } = found;
          const about = `${name} ${one.what}`;
          const longest = Math.max(...rows.map(line => line.reduce((sum, { str, bold }) => sum + measure(str, bold), (line.length - 1) * 0.9)));
          expect(longest * size * tight, about).toBeLessThanOrEqual(one.w + 0.01);
          expect(((rows.length - 1) * 1.28 + 1) * size, about).toBeLessThanOrEqual(one.h + 0.01);
          expect(wide, about).toBeLessThanOrEqual(one.w + 0.01);
          expect(size, about).toBeGreaterThanOrEqual(1.9);
          expect(tight, about).toBeGreaterThanOrEqual(0.35);
        }
      }
    }
  });
});
