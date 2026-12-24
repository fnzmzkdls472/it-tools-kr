// 암호를 건 옛 엑셀 파일(.xls)을 암호로 푼다. 시트를 적은 글만 뒤섞고, 무엇이 적혔는지를 알리는 네 바이트는 그대로 둔다
// [MS-XLS] 2.2.10, [MS-OFFCRYPTO] 2.3.5, 2.3.6
import { Shut } from '../check/book.js';
import { u16, u32 } from '../check/zip.js';
import { digest, md5 } from './hash.js';
import { letters, number, tries } from './word.js';

const FILEPASS = 0x002F;
const OPEN = new Set([0x0809, FILEPASS, 0x00E1, 0x0194, 0x0195, 0x0138, 0x0196]); // 뒤섞지 않는 기록

function stream(key) { // RC4
  const box = Uint8Array.from({ length: 256 }, (_, i) => i);
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + box[i] + key[i % key.length]) & 255;
    [box[i], box[j]] = [box[j], box[i]];
  }
  let a = 0;
  j = 0;
  return () => {
    a = (a + 1) & 255;
    j = (j + box[a]) & 255;
    [box[a], box[j]] = [box[j], box[a]];
    return box[(box[a] + box[j]) & 255];
  };
}
const join = (...parts) => Uint8Array.from(parts.flatMap(x => Array.from(x)));
const same = (a, b) => a.every((n, i) => n === b[i]);

// 암호로 1024바이트마다 쓸 열쇠를 만드는 일. 암호가 틀리면 undefined
function first(data, password) { // 엑셀 97
  const [salt, asked, hashed] = [data.subarray(6, 22), data.subarray(22, 38), data.subarray(38, 54)];
  const start = md5(letters(password)).subarray(0, 5);
  const base = md5(join(...Array.from({ length: 16 }).flatMap(() => [start, salt]))).subarray(0, 5);
  const key = block => md5(join(base, number(block)));
  const next = stream(key(0));
  const plain = asked.map(n => n ^ next());
  return same(md5(plain), hashed.map(n => n ^ next())) ? key : undefined;
}
function second(data, password) { // 엑셀 2002부터
  const head = u32(data, 10);
  if (![0, 0x6801].includes(u32(data, 14 + 8))) {
    throw new Shut('cipher');
  }
  const size = (u32(data, 14 + 16) || 40) / 8;
  const at = 14 + head;
  const [salt, asked, hashed] = [data.subarray(at + 4, at + 20), data.subarray(at + 20, at + 36), data.subarray(at + 40, at + 60)];
  const base = digest('sha1', salt, letters(password));
  const key = (block) => {
    const one = digest('sha1', base, number(block)).subarray(0, size);
    return size === 5 ? join(one, new Uint8Array(11)) : one;
  };
  const next = stream(key(0));
  const plain = asked.map(n => n ^ next());
  return same(digest('sha1', plain), hashed.map(n => n ^ next())) ? key : undefined;
}

// 암호를 걸지 않은 파일이면 그대로 준다. 암호가 없거나 틀리면 Shut('password')
export function openXls(bytes, password) {
  let lock;
  for (let at = 0; at + 4 <= bytes.length && !lock; at += 4 + u16(bytes, at + 2)) {
    const kind = u16(bytes, at);
    if (kind === FILEPASS) {
      lock = bytes.subarray(at + 4, at + 4 + u16(bytes, at + 2));
    }
    else if (kind === 0x0085 || kind === 0x000A) {
      break;
    }
  }
  if (!lock) {
    return bytes;
  }
  if (u16(lock, 0) !== 1) { // 엑셀 95의 방식
    throw new Shut('cipher');
  }
  const way = u16(lock, 2) === 1 ? first : u16(lock, 4) === 2 ? second : undefined;
  if (!way) {
    throw new Shut('cipher');
  }
  const key = tries(password, x => way(lock, x));
  if (!key) {
    throw new Shut('password');
  }
  const out = bytes.slice();
  let [block, used, next] = [-1, 0, undefined];
  const run = (at) => { // at 자리의 바이트에 섞을 값
    const now = Math.floor(at / 1024);
    if (now !== block) {
      [block, used, next] = [now, now * 1024, stream(key(now))];
    }
    while (used < at) { // 그대로 둔 바이트도 차례는 지나간다
      next();
      used += 1;
    }
    used += 1;
    return next();
  };
  for (let at = 0; at + 4 <= bytes.length;) {
    const [kind, size] = [u16(bytes, at), u16(bytes, at + 2)];
    const end = Math.min(at + 4 + size, bytes.length);
    if (!OPEN.has(kind)) {
      for (let i = at + 4 + (kind === 0x0085 ? 4 : 0); i < end; i++) {
        out[i] = bytes[i] ^ run(i);
      }
    }
    at = end;
  }
  return out;
}
