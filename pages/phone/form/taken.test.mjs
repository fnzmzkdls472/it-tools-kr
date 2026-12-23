import { Blob } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import { takenOn } from './taken.js';

// 찍은 때가 적힌 사진 파일의 앞부분. little 은 낮은 자리부터 적는 휴대폰, before 는 그 앞에 든 다른 자료
function photo({ when = '2026:12:15 08:12:00', little = false, before = [] } = {}) {
  const [n2, n4] = [v => [v >> 8, v & 255], v => [v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255]].map(of => v => (little ? of(v).reverse() : of(v)));
  const letters = text => [...text].map(c => c.charCodeAt(0));
  const entry = (id, type, count, value) => [...n2(id), ...n2(type), ...n4(count), ...n4(value)];
  const tiff = [
    ...letters(little ? 'II' : 'MM'), ...n2(42), ...n4(8), // 표는 8번째 자리부터
    ...n2(2), ...entry(0x0110, 2, 4, 0), ...entry(0x8769, 4, 1, 38), ...n4(0), // 38번째 자리에 표가 하나 더 있다
    ...n2(1), ...entry(0x9003, 2, 20, 56), ...n4(0),
    ...letters(when), 0,
  ];
  const own = [...letters('Exif'), 0, 0, ...tiff];
  const size = own.length + 2;
  return [0xFF, 0xD8, ...before, 0xFF, 0xE1, size >> 8, size & 255, ...own, 0xFF, 0xDA, 0, 2];
}
const read = bytes => takenOn(new Blob([new Uint8Array(bytes)]));

describe('사진을 찍은 날', () => {
  it('높은 자리부터 적은 파일도, 낮은 자리부터 적은 파일도 읽는다', async () => {
    expect(await read(photo())).toBe('2026-12-15');
    expect(await read(photo({ little: true }))).toBe('2026-12-15');
  });

  it('다른 자료가 앞에 있어도 찾는다', async () => {
    expect(await read(photo({ before: [0xFF, 0xE0, 0, 6, 1, 2, 3, 4, 0xFF, 0xE1, 0, 8, 104, 116, 116, 112, 58, 47] }))).toBe('2026-12-15');
  });

  it('적혀 있지 않거나 날짜가 아니면 빈 글이다', async () => {
    expect(await read([0xFF, 0xD8, 0xFF, 0xDA, 0, 2])).toBe('');
    expect(await read(photo({ when: '0000:00:00 00:00:00' }))).toBe('');
    expect(await read(photo({ when: '2026:13:40 00:00:00' }))).toBe('');
    expect(await read([1, 2, 3])).toBe('');
    expect(await read([])).toBe('');
    expect(await read(photo().slice(0, 40))).toBe('');
  });
});
