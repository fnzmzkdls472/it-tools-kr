// @vitest-environment node
// 사진이 없는 쪽을 작게 담기: 풀었을 때 빛깔이 눈에 띄게 달라지지 않는지, PDF 가 제대로 된 꼴인지
import { Buffer } from 'node:buffer';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { flat, isFlat, nearest, palette } from './flat.js';
import { pdf } from './pdf.js';

const table = palette.match(/<([0-9a-f]+)>/)[1].match(/.{6}/g).map(x => x.match(/../g).map(y => Number.parseInt(y, 16)));

describe('빛깔 줄이기', () => {
  it('빛깔표는 256가지이고 흰색과 검은색이 그대로 있다', () => {
    expect(table).toHaveLength(256);
    expect([table[nearest(255, 255, 255)], table[nearest(0, 0, 0)]]).toEqual([[255, 255, 255], [0, 0, 0]]);
  });
  it('회색은 조금만, 나머지 빛깔은 눈에 띄지 않을 만큼만 달라진다', () => {
    for (let n = 0; n < 256; n++) {
      expect(Math.abs(table[nearest(n, n, n)][0] - n)).toBeLessThanOrEqual(4);
    }
    [[196, 51, 40], [27, 76, 158], [255, 240, 161], [120, 200, 90]].forEach((color) => {
      table[nearest(...color)].forEach((n, i) => expect(Math.abs(n - color[i])).toBeLessThanOrEqual(26));
    });
  });
  it('압축한 것을 풀면 점의 수와 차례가 그대로다', async () => {
    const dots = [[255, 255, 255], [0, 0, 0], [0, 0, 0], [196, 51, 40]];
    const one = await flat(Uint8ClampedArray.from(dots.flatMap(x => [...x, 255])));
    expect(isFlat(one)).toBe(true);
    expect([...inflateSync(Buffer.from(one.flat))]).toEqual(dots.map(x => nearest(...x)));
  });
  it('압축할 수 없는 브라우저이면 아무것도 주지 않아서 사진 그림으로 담긴다', async () => {
    const { CompressionStream } = globalThis;
    delete globalThis.CompressionStream;
    expect(await flat(new Uint8ClampedArray(4))).toBeUndefined();
    globalThis.CompressionStream = CompressionStream;
  });
});

describe('PDF', () => {
  it('작게 담은 쪽과 사진으로 담은 쪽이 섞여도 자리표가 맞는다', async () => {
    const one = await flat(new Uint8ClampedArray(2 * 3 * 4).fill(255));
    const bytes = Buffer.from(await pdf([one, new Uint8Array([1, 2, 3])], [2, 3]).arrayBuffer());
    const text = bytes.toString('latin1');
    expect(text.match(/\/Type\/Page\//g)).toHaveLength(2);
    expect([text.match(/\/FlateDecode/g).length, text.match(/\/DCTDecode/g).length]).toEqual([1, 1]);
    expect(text).toContain('/ColorSpace[/Indexed/DeviceRGB 255 <');
    const start = Number(text.match(/startxref\n(\d+)/)[1]);
    expect(text.slice(start, start + 4)).toBe('xref');
    [...text.slice(start).matchAll(/(\d{10}) 00000 n /g)].forEach(([, at], i) => expect(text.slice(Number(at)).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
});
