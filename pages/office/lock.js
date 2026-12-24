// 암호를 건 엑셀 파일을 암호로 푼다. 모르는 암호를 알아내는 일은 하지 않는다.
// 엑셀 2007은 한 가지로 잠그고(standard), 2010부터는 어떻게 잠갔는지를 XML 로 적어 둔다(agile). [MS-OFFCRYPTO] 2.3.4
import { Shut, attrs } from '../check/book.js';
import { u16, u32 } from '../check/zip.js';
import { opener } from './aes.js';
import { digest, known, spin } from './hash.js';
import { letters, number, tries } from './word.js';

export const isLocked = files => Boolean(files?.has('encryptedpackage') && files.has('encryptioninfo'));

const from64 = text => Uint8Array.from(atob(text.replace(/\s/g, '')), x => x.charCodeAt(0));
function fit(bytes, size, fill = 0x36) { // 모자라면 채우고 남으면 자른다
  const out = new Uint8Array(size).fill(fill);
  out.set(bytes.subarray(0, size));
  return out;
}
const same = (a, b) => a.every((n, i) => n === b[i]);

// ---- 2010부터
function agile(text) {
  const tag = name => attrs(new RegExp(`<(?:\\w+:)?${name}\\b([^>]*)>`).exec(text)?.[1] ?? '');
  const [data, key] = [tag('keyData'), tag('encryptedKey')];
  const kind = x => (x.hashAlgorithm ?? '').toLowerCase().replace('-', '');
  const usable = x => x.cipherAlgorithm === 'AES' && x.cipherChaining === 'ChainingModeCBC' && known(kind(x)) && Number(x.blockSize) === 16;
  if (!usable(data) || !usable(key)) {
    throw new Shut('cipher');
  }
  const salt = from64(key.saltValue);
  const size = Number(key.keyBits) / 8;
  const part = (start, mark, value) => opener(fit(digest(kind(key), start, Uint8Array.from(mark)), size))(from64(value), fit(salt, 16));
  return {
    key(password) {
      const start = spin(kind(key), digest(kind(key), salt, letters(password)), Number(key.spinCount));
      const hash = digest(kind(key), part(start, [0xFE, 0xA7, 0xD2, 0x76, 0x3B, 0x4B, 0x9E, 0x79], key.encryptedVerifierHashInput).subarray(0, Number(key.saltSize)));
      const want = part(start, [0xD7, 0xAA, 0x0F, 0x6D, 0x30, 0x61, 0x34, 0x4E], key.encryptedVerifierHashValue);
      return same(hash, want) ? part(start, [0x14, 0x6E, 0x0B, 0xE7, 0xAB, 0xAC, 0xD0, 0xD6], key.encryptedKeyValue).subarray(0, size) : undefined;
    },
    open(secret, body, size) {
      const [box, first, out] = [opener(secret), from64(data.saltValue), new Uint8Array(body.length)];
      for (let at = 0, i = 0; at < body.length; at += 4096, i++) { // 4096바이트마다 새로 시작한다
        out.set(box(body.subarray(at, at + 4096), fit(digest(kind(data), first, number(i)), 16)), at);
      }
      return out.subarray(0, size);
    },
  };
}

// ---- 2007
function standard(bytes) {
  const head = u32(bytes, 8);
  const [way, bits] = [u32(bytes, 12 + 8), u32(bytes, 12 + 16)];
  if (![0, 0x660E, 0x660F, 0x6610].includes(way) || !(u32(bytes, 12) & 0x20)) {
    throw new Shut('cipher');
  }
  const at = 12 + head;
  const salt = bytes.subarray(at + 4, at + 20);
  const [asked, hashed] = [bytes.subarray(at + 20, at + 36), bytes.subarray(at + 40, at + 72)];
  const size = (bits || 128) / 8;
  return {
    key(password) {
      const last = digest('sha1', spin('sha1', digest('sha1', salt, letters(password)), 50000), number(0));
      const half = (fill) => {
        const pad = new Uint8Array(64).fill(fill);
        last.forEach((n, i) => pad[i] ^= n);
        return digest('sha1', pad);
      };
      const key = new Uint8Array(40);
      key.set(half(0x36));
      key.set(half(0x5C), 20);
      const secret = key.slice(0, size);
      const box = opener(secret);
      return same(digest('sha1', box(asked)), box(hashed)) ? secret : undefined;
    },
    open: (secret, body, size) => opener(secret)(body).subarray(0, size),
  };
}

// 파일을 푼다. 암호가 틀리면 undefined, 푸는 법을 모르는 파일이면 Shut('cipher')
export function unlock(files, password) {
  const info = files.get('encryptioninfo').read();
  const [major, minor] = [u16(info, 0), u16(info, 2)];
  const way = major === 4 && minor === 4 ? agile(new TextDecoder().decode(info.subarray(8))) : minor === 2 && major > 1 && major < 5 ? standard(info) : undefined;
  if (!way) {
    throw new Shut('cipher');
  }
  const secret = tries(password, way.key);
  if (!secret) {
    return undefined;
  }
  const body = files.get('encryptedpackage').read();
  const size = u32(body, 0) + u32(body, 4) * 2 ** 32;
  return way.open(secret, body.subarray(8), Math.min(size, body.length - 8));
}
