import { describe, expect, it } from 'vitest';
import { pdf } from './pdf.js';

function bytes(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.readAsArrayBuffer(blob);
  });
}
// 바이트 하나를 글자 하나로 보아야 자리를 셀 수 있다
const latin = data => Array.from(data, b => String.fromCharCode(b)).join('');

describe('pdf', () => {
  it('자리표가 물건마다 맞고, 그림이 바이트 그대로 들어간다', async () => {
    const jpgs = [new Uint8Array([0xFF, 0xD8, 0, 1, 2, 0xFF, 0xD9]), new Uint8Array([0xFF, 0xD8, 9, 0xFF, 0xD9])];
    const blob = pdf(jpgs, [1654, 2339]);
    expect(blob.type).toBe('application/pdf');
    const text = latin(await bytes(blob));
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text).toContain('/MediaBox[0 0 595.28 841.89]');
    jpgs.forEach(jpg => expect(text).toContain(`stream\n${latin(jpg)}\nendstream`));

    const table = Number(text.match(/startxref\n(\d+)/)[1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    const starts = [...text.slice(table).matchAll(/(\d{10}) 00000 n/g)].map(m => Number(m[1]));
    expect(starts.length).toBe(8);
    starts.forEach((at, i) => expect(text.slice(at, at + 8)).toBe(`${i + 1} 0 obj\n`.slice(0, 8)));
  });
});
