// @vitest-environment node
// 해시와 암호 풀기가 Node 에 든 것과 한 바이트도 다르지 않은지 본다
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { opener } from './aes.js';
import { digest, known, md5, spin } from './hash.js';

const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
const real = (kind, ...parts) => parts.reduce((hash, x) => hash.update(x), createHash(kind)).digest('hex');
const some = n => new Uint8Array(randomBytes(n));

describe('해시', () => {
  it('길이가 어떻든 같다', () => {
    for (const kind of ['sha1', 'sha256', 'sha384', 'sha512']) {
      for (let n = 0; n < 260; n++) {
        const bytes = some(n);
        expect(hex(digest(kind, bytes)), `${kind} ${n}`).toBe(real(kind, bytes));
      }
    }
    for (let n = 0; n < 200; n++) {
      const bytes = some(n);
      expect(hex(md5(bytes)), `md5 ${n}`).toBe(real('md5', bytes));
    }
  });

  it('여러 토막을 이어 셈한다', () => {
    const [a, b, c] = [some(3), some(70), some(129)];
    expect(hex(digest('sha512', a, b, c))).toBe(real('sha512', a, b, c));
    expect(hex(digest('sha1', a, b, c))).toBe(real('sha1', a, b, c));
  });

  it('차례 번호를 붙여 되풀이한다', () => {
    for (const kind of ['sha1', 'sha512']) {
      const start = digest(kind, some(9));
      let want = start;
      for (let i = 0; i < 300; i++) {
        want = createHash(kind).update(Uint8Array.of(i & 255, i >> 8, 0, 0)).update(want).digest();
      }
      expect(hex(spin(kind, start, 300))).toBe(hex(want));
    }
  });

  it('아는 해시만 안다고 한다', () => {
    expect(['sha1', 'sha512', 'md5', 'whirlpool'].map(known)).toEqual([true, true, false, false]);
  });
});

describe('AES', () => {
  it('열쇠의 길이와 잇는 방법이 어떻든 푼다', () => {
    for (const bits of [128, 192, 256]) {
      for (const mode of ['cbc', 'ecb']) {
        for (let n = 1; n < 9; n++) {
          const [key, iv, text] = [some(bits / 8), some(16), some(16 * n)];
          const box = createCipheriv(`aes-${bits}-${mode}`, key, mode === 'cbc' ? iv : null).setAutoPadding(false);
          const locked = Uint8Array.from([...box.update(text), ...box.final()]);
          expect(hex(opener(key)(locked, mode === 'cbc' ? iv : undefined)), `${bits} ${mode} ${n}`).toBe(hex(text));
        }
      }
    }
  });
});
