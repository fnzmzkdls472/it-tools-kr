// 엑셀 파일(zip 묶음)을 다시 묶는다. 손대지 않은 조각은 담긴 그대로 옮기고, 바꾼 조각만 새로 담는다
import { binary, crc } from '../phone/core/xlsx.js';

const encoder = new TextEncoder();
const DAY = 0x21; // 1980년 1월 1일. 엑셀도 조각마다 이 날을 적는다

// 브라우저의 기능으로 줄인다. 그 기능이 없는 옛 브라우저에서는 줄이지 않고 담는다. 파일이 커질 뿐 똑같이 열린다
async function squeeze(bytes) {
  try {
    const { readable, writable } = new globalThis.CompressionStream('deflate-raw');
    const to = writable.getWriter();
    to.write(bytes).catch(() => {});
    to.close().catch(() => {});
    return new Uint8Array(await new Response(readable).arrayBuffer());
  }
  catch {
    return bytes;
  }
}

// files: openZip 이 준 것, changed: 소문자 이름 → 새 글이나 바이트, dropped: 뺄 이름들. 조각들을 차례로 준다
export async function pack(files, changed, dropped = new Set()) {
  const [parts, list] = [[], []];
  let at = 0;
  const put = (...some) => some.forEach((part) => {
    parts.push(part);
    at += part.length;
  });
  for (const [key, file] of files) {
    if (dropped.has(key)) {
      continue;
    }
    let [data, size, sum, method] = [undefined, file.size, file.crc, file.method];
    if (changed.has(key)) {
      const made = changed.get(key);
      const bytes = typeof made === 'string' ? encoder.encode(made) : made;
      const small = await squeeze(bytes);
      [data, size, sum, method] = [small, bytes.length, crc(bytes), small === bytes ? 0 : 8];
    }
    else {
      data = file.part();
    }
    const name = encoder.encode(file.name);
    const same = [[name.length > file.name.length ? 0x0800 : 0, 2], [method, 2], [0, 2], [DAY, 2], [sum, 4], [data.length, 4], [size, 4], [name.length, 2], [0, 2]];
    list.push(binary([0x02014B50, 4], [20, 2], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
    put(binary([0x04034B50, 4], [20, 2], ...same), name, data);
  }
  const start = at;
  put(...list);
  put(binary([0x06054B50, 4], [0, 2], [0, 2], [list.length / 2, 2], [list.length / 2, 2], [at - start, 4], [start, 4], [0, 2]));
  return parts;
}
