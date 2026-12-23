// 이름을 찍은 PDF 가 성한 파일인지. 그린 모습은 브라우저와 PDF 를 그리는 도구로 따로 본다
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import PLACES from '../../papers-own.json';
import { picture, squeeze, stamp } from './stamp.js';

// PDF 를 읽는 쪽이 하는 대로 푼다
function loosen(bytes) {
  const out = [];
  for (let at = 0; bytes[at] !== 128;) {
    const n = bytes[at];
    if (n < 128) {
      out.push(...bytes.subarray(at + 1, at + 2 + n));
      at += n + 2;
    }
    else {
      out.push(...Array.from({ length: 257 - n }).fill(bytes[at + 1]));
      at += 2;
    }
  }
  return out;
}
const open = name => new Uint8Array(readFileSync(new URL(`../../assets/files/${name}`, import.meta.url)));
const latin = bytes => Buffer.from(bytes).toString('latin1');

// 맨 끝의 차례표부터 거슬러 올라가며 번호마다 어디에 적혀 있는지 모은다. 뒤에 적은 것이 이긴다
function spotsOf(text) {
  const spots = new Map();
  let at = Number(text.match(/startxref\s+(\d+)\s+%%EOF\s*$/)[1]);
  while (at) {
    const table = text.slice(at, text.indexOf('startxref', at));
    expect(table.startsWith('xref\n')).toBe(true);
    for (const [, first, , rows] of table.matchAll(/(\d+) (\d+) ?\r?\n((?:\d{10} \d{5} [nf][ \r]\n)+)/g)) {
      rows.match(/\d{10} \d{5} [nf]/g).forEach((row, i) => {
        const id = Number(first) + i;
        if (row.endsWith('n') && !spots.has(id)) {
          spots.set(id, Number(row.slice(0, 10)));
        }
      });
    }
    at = Number(table.match(/\/Prev (\d+)/)?.[1] ?? 0);
  }
  return spots;
}
const dots = (width, height, ink) => ({ width, height, data: Uint8Array.from({ length: width * height * 4 }, (_, i) => (ink(Math.floor(i / 4) % width, Math.floor(i / 4 / width)) ? 0 : 255)) });
const one = picture(dots(9, 4, (x, y) => x === y), [26, 26, 26]);
const mark = (page, words = '보기') => ({ page, x: 10, y: 20, w: 30, h: 5, picture: one, words });

describe('이름을 찍은 PDF', () => {
  it('줄여 적은 그림을 풀면 처음과 같다', () => {
    const long = Array.from({ length: 700 }, (_, i) => (i % 5 ? i % 251 : 7));
    for (const bytes of [[], [1], [1, 1], [1, 2], [0, 0, 0, 5, 5, 1, 2, 3, 3], Array.from({ length: 300 }).fill(0), long, [...long, ...Array.from({ length: 129 }).fill(9), 1]]) {
      expect(loosen(squeeze(Uint8Array.from(bytes)))).toEqual(bytes);
    }
    expect(squeeze(new Uint8Array(100_000)).length).toBeLessThan(1700);
  });

  it('두 점을 한 바이트에 담고, 너비가 홀수면 줄 끝을 비워 둔다', () => {
    expect(loosen(one.body)).toEqual([0xF0, 0, 0, 0, 0, 0x0F, 0, 0, 0, 0, 0, 0xF0, 0, 0, 0, 0, 0x0F, 0, 0, 0]);
    expect(one.shades.slice(0, 6)).toBe('FFFFFF');
    expect(one.shades.slice(-6)).toBe('1A1A1A');
    expect(one.shades).toHaveLength(16 * 6);
  });

  it('모든 양식에서 받은 파일은 그대로 두고 뒤에만 붙이며, 차례표가 가리키는 자리가 맞다', () => {
    for (const [name, { pages, places }] of Object.entries(PLACES)) {
      if (!places.length) {
        continue;
      }
      const blank = open(name);
      const own = stamp(blank, places.map(({ page }) => mark(page, '보기 세탁소 02')));
      expect(own.subarray(0, blank.length)).toEqual(blank);
      const before = latin(blank);
      const text = latin(own);
      const spots = spotsOf(text);
      for (const [id, at] of spots) {
        expect(text.startsWith(`${id} 0 obj`, at), `${name} ${id}`).toBe(true);
      }
      const size = Number(text.match(/\/Size (\d+)[^%]*%%EOF\s*$/)[1]);
      expect(Math.max(...spots.keys())).toBe(size - 1);
      expect(text.match(/\/Prev (\d+)>>\nstartxref\n\d+\n%%EOF\n$/)[1]).toBe(before.match(/startxref\s+(\d+)\s+%%EOF\s*$/)[1]);

      // 쪽마다 처음 그림의 앞뒤에 하나씩 붙고, 나머지는 처음과 같다
      const made = [...spots].filter(([, at]) => at >= blank.length).map(([id, at]) => [id, text.slice(at, text.indexOf('endobj', at))]);
      const sheets = made.filter(([, body]) => /\/Type \/Page\b/.test(body));
      expect(sheets).toHaveLength(new Set(places.map(({ page }) => page)).size);
      expect(before.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(pages);
      for (const [id, body] of sheets) {
        const first = body.match(/\/Contents \[(\d+) 0 R (\d+) 0 R (\d+) 0 R\]/).slice(1).map(Number);
        const old = before.slice(before.indexOf(`\n${id} 0 obj`) + 1);
        const [, middle] = old.match(/\/Contents (\d+) 0 R/);
        expect(first[1]).toBe(Number(middle));
        expect(body.replace(/\/Contents \[.*?\]/, `/Contents ${middle} 0 R`).replace(/\/XObject <<\/Own\d+ \d+ 0 R>>\n/, '')).toBe(old.slice(0, old.indexOf('endobj')));
      }
      expect(text.slice(blank.length).match(/\/Subtype \/Image/g)).toHaveLength(1); // 같은 그림은 한 번만 담는다
      expect(text.slice(blank.length).match(/ Do Q/g)).toHaveLength(places.length);
      expect(text).toContain('/ActualText <FEFFBCF4AE300020C138D0C1C18C002000300032>');
    }
  });

  it('남이 만든 PDF 읽는 도구로도 열리고 쪽 수가 그대로다', async () => {
    for (const [name, { pages, places }] of Object.entries(PLACES)) {
      const doc = await PDFDocument.load(places.length ? stamp(open(name), places.map(({ page }) => mark(page))) : open(name));
      expect(doc.getPageCount(), name).toBe(pages);
      doc.getPages().forEach((page, at) => {
        const own = places.filter(one => one.page === at);
        expect(page.node.Resources().toString().includes('/Own'), `${name} ${at}`).toBe(own.length > 0);
      });
    }
  });

  it('자리는 왼쪽 위에서 잰 mm 를 왼쪽 아래에서 재는 pt 로 바꾼다', () => {
    const [name] = Object.entries(PLACES).find(([, { places }]) => places.length);
    const text = latin(stamp(open(name), [mark(0)]));
    const tall = Number(text.match(/\/MediaBox \[0 0 [\d.]+ ([\d.]+)\]/)[1]);
    const [w, , , h, x, y] = text.match(/BDC q ([\d.\s]+) cm/)[1].split(' ').map(Number);
    expect([w, h, x].map(n => Math.round(n * 25.4 / 7.2) / 10)).toEqual([30, 5, 10]);
    expect((tall - y) * 25.4 / 72).toBeCloseTo(25, 1);
  });
});
