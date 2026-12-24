// @vitest-environment node
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { make } from './make.mjs';
import { inflate, openZip } from './zip.js';

const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

describe('압축 풀기', () => {
  // 되풀이가 많은 것, 글자 몇 가지뿐인 것, 아무렇게나 섞인 것
  let seed = 7;
  const random = (n) => {
    seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF;
    return (seed >> 8) % n;
  };
  const makers = { 뒤섞인: () => random(256), 글자: () => 65 + random(4), 되풀이: i => 32 + (i * i) % 90, 반반: i => i % 97 < 60 ? 48 : random(256) };
  it.each(Object.keys(makers))('%s 자료가 그대로 돌아온다', (name) => {
    for (const size of [0, 1, 2, 300, 70000]) {
      const raw = Uint8Array.from({ length: size }, (_, i) => makers[name](i));
      for (const level of [0, 1, 6, 9]) {
        for (const strategy of [0, 2, 4]) { // 4 는 부호표를 미리 정해 둔 방식이다
          expect(same(inflate(deflateRawSync(raw, { level, strategy }), size), raw)).toBe(true);
        }
      }
    }
  });
});

describe('묶음 열기', () => {
  it('압축하지 않고 담은 것도 읽는다', () => {
    const files = openZip(make({ 표: { rows: [['가', 1]] } }));
    expect(new TextDecoder().decode(files.get('xl/worksheets/sheet1.xml').read())).toContain('<t xml:space="preserve">가</t>');
  });

  it('엑셀이 압축한 파일의 조각을 모두 읽는다', () => {
    const files = openZip(new Uint8Array(readFileSync(new URL('../assets/files/check-sample.xlsx', import.meta.url))));
    expect(files.size).toBeGreaterThan(8);
    files.forEach(file => expect(file.read()).toHaveLength(file.size));
  });

  it.each([['잘린', bytes => bytes.subarray(0, bytes.length - 400)], ['빈', () => new Uint8Array(0)], ['묶음이 아닌', () => new Uint8Array(500).fill(80)]])('%s 파일은 여는 데서 멈춘다', (_, change) => {
    expect(() => openZip(change(make({ 표: { rows: [[1]] } })))).toThrow();
  });
});
