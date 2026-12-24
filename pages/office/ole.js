// 옛 엑셀 파일(.xls)과 암호를 건 새 파일은 작은 디스크처럼 생긴 묶음(OLE) 안에 들어 있다. 그 안의 파일을 이름으로 꺼낸다
import { u16, u32 } from '../check/zip.js';

const END = 0xFFFFFFFA; // 이보다 큰 번호는 자리 번호가 아니라 표시다

export const isOle = bytes => bytes.length > 511 && u32(bytes, 0) === 0xE011CFD0 && u32(bytes, 4) === 0xE11AB1A1;

// 맨 위에 있는 파일들: 이름(작은 글자) → { name, size, read() }. 묶음이 아니거나 차례표가 없으면 undefined
export function openOle(bytes) {
  if (!isOle(bytes)) {
    return undefined;
  }
  const sector = 1 << u16(bytes, 30);
  const mini = 1 << u16(bytes, 32);
  if (sector < 128 || sector > 65536 || mini > sector) {
    return undefined;
  }
  const place = n => (n + 1) * sector;
  const many = Math.ceil(bytes.length / sector);
  const each = sector / 4;

  // 어느 조각 다음이 어느 조각인지 적은 표. 그 표가 놓인 조각들의 번호는 머리에 109개, 더 있으면 따로 이어진다
  const tables = [];
  for (let i = 0; i < 109; i++) {
    tables.push(u32(bytes, 76 + 4 * i));
  }
  for (let at = u32(bytes, 68), turn = 0; at < END && turn < many && place(at) + sector <= bytes.length; turn++) {
    for (let i = 0; i < each - 1; i++) {
      tables.push(u32(bytes, place(at) + 4 * i));
    }
    at = u32(bytes, place(at) + sector - 4);
  }
  const next = new Uint32Array(tables.filter(n => n < END).length * each).fill(0xFFFFFFFF);
  tables.filter(n => n < END).forEach((n, k) => {
    for (let i = 0; i < each && place(n) + 4 * i + 4 <= bytes.length; i++) {
      next[k * each + i] = u32(bytes, place(n) + 4 * i);
    }
  });
  const chain = (start, map) => {
    const list = [];
    for (let at = start; at < END && at < map.length && list.length <= map.length; at = map[at]) {
      list.push(at);
    }
    return list;
  };
  const gather = (list, from, step, size, where) => {
    const out = new Uint8Array(size);
    list.some((n, i) => {
      const at = where(n);
      out.set(from.subarray(at, Math.min(at + step, at + size - i * step, from.length)), i * step);
      return (i + 1) * step >= size;
    });
    return out;
  };
  const whole = (start, size) => {
    const list = chain(start, next);
    return gather(list, bytes, sector, Math.min(size ?? list.length * sector, list.length * sector), place);
  };

  // 차례표: 이름마다 128바이트. 한 자리의 파일들은 왼쪽, 오른쪽으로 이어진 나무로 적혀 있다
  const list = whole(u32(bytes, 48));
  const entry = (n) => {
    const at = n * 128;
    if (n >= END || at + 128 > list.length) {
      return undefined;
    }
    const length = Math.max(0, Math.min(64, u16(list, at + 64)) / 2 - 1);
    const name = Array.from({ length }, (_, i) => String.fromCharCode(u16(list, at + 2 * i))).join('');
    return { name, kind: list[at + 66], left: u32(list, at + 68), right: u32(list, at + 72), child: u32(list, at + 76), start: u32(list, at + 116), size: u32(list, at + 120) };
  };
  const root = entry(0);
  if (root?.kind !== 5) {
    return undefined;
  }
  const small = new Uint32Array(whole(u32(bytes, 60)).buffer); // 작은 파일들이 이어지는 차례
  const cutoff = u32(bytes, 56);
  let box;
  const files = new Map();
  const seen = new Set();
  const waiting = [root.child];
  while (waiting.length) {
    const n = waiting.pop();
    const one = seen.has(n) ? undefined : entry(n);
    seen.add(n);
    if (one) {
      waiting.push(one.left, one.right);
      one.kind === 2 && files.set(one.name.toLowerCase(), {
        name: one.name,
        size: one.size,
        read() {
          if (one.size >= cutoff) {
            return whole(one.start, one.size);
          }
          box ??= whole(root.start, root.size);
          return gather(chain(one.start, small), box, mini, Math.min(one.size, box.length), k => k * mini);
        },
      });
    }
  }
  return files;
}
