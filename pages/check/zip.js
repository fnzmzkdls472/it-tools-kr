// 엑셀 파일(zip 묶음)을 브라우저 안에서 연다. 안에 무엇이 들었는지는 모른다
// 압축은 브라우저의 기능을 쓰지 않고 여기서 푼다(RFC 1951). 옛 브라우저에는 없고, 재어 보니 빠르기도 같았다

const u16 = (b, at) => b[at] | (b[at + 1] << 8);
const u32 = (b, at) => (u16(b, at) | (u16(b, at + 2) << 16)) >>> 0;
const u64 = (b, at) => u32(b, at) + u32(b, at + 4) * 2 ** 32;

// ---- 압축 풀기
const LENGTH = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_MORE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const BACK = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const BACK_MORE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

// 부호의 길이들로 찾아보는 표를 만든다. 표의 칸에는 (글자 << 4 | 길이)를 적어 둔다
function table(sizes) {
  const most = Math.max(...sizes);
  const count = new Uint16Array(17);
  sizes.forEach((n) => {
    count[n] += 1;
  });
  count[0] = 0;
  const next = new Uint16Array(17);
  for (let n = 1; n <= 16; n++) {
    next[n] = (next[n - 1] + count[n - 1]) << 1;
  }
  const list = new Uint16Array(1 << most);
  sizes.forEach((n, sign) => {
    if (!n) {
      return;
    }
    let code = next[n];
    next[n] += 1;
    let turned = 0; // 부호는 거꾸로 적혀 있다
    for (let i = 0; i < n; i++) {
      turned = (turned << 1) | (code & 1);
      code >>= 1;
    }
    for (let at = turned; at < list.length; at += 1 << n) {
      list[at] = (sign << 4) | n;
    }
  });
  return { list, most };
}

const FIXED = [
  table([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]),
  table(Array(30).fill(5)),
];

export function inflate(from, size) {
  const to = new Uint8Array(size);
  let [at, end, hold, bits] = [0, 0, 0, 0];
  const need = (n) => {
    while (bits < n) {
      hold |= (from[at] ?? 0) << bits;
      at += 1;
      bits += 8;
    }
  };
  const take = (n) => {
    need(n);
    const value = hold & ((1 << n) - 1);
    hold >>>= n;
    bits -= n;
    return value;
  };
  const read = ({ list, most }) => {
    need(most);
    const found = list[hold & ((1 << most) - 1)];
    hold >>>= found & 15;
    bits -= found & 15;
    if (!found) {
      throw new Error('zip');
    }
    return found >>> 4;
  };
  for (let last = 0; !last;) {
    last = take(1);
    const kind = take(2);
    if (kind === 3 || at > from.length + 8) {
      throw new Error('zip');
    }
    if (!kind) { // 줄이지 않고 담은 토막
      at -= bits >> 3;
      hold = 0;
      bits = 0;
      const length = u16(from, at);
      to.set(from.subarray(at + 4, at + 4 + length), end);
      at += 4 + length;
      end += length;
      continue;
    }
    let [signs, backs] = FIXED;
    if (kind === 2) {
      const [a, b, c] = [take(5) + 257, take(5) + 1, take(4) + 4];
      const first = Array(19).fill(0);
      for (let i = 0; i < c; i++) {
        first[ORDER[i]] = take(3);
      }
      const how = table(first);
      const sizes = [];
      while (sizes.length < a + b) {
        const sign = read(how);
        if (sign < 16) {
          sizes.push(sign);
        }
        else {
          const [value, times] = sign === 16 ? [sizes[sizes.length - 1], 3 + take(2)] : [0, sign === 17 ? 3 + take(3) : 11 + take(7)];
          for (let i = 0; i < times; i++) {
            sizes.push(value);
          }
        }
      }
      [signs, backs] = [table(sizes.slice(0, a)), table(sizes.slice(a, a + b))];
    }
    for (;;) {
      const sign = read(signs);
      if (sign < 256) {
        to[end] = sign;
        end += 1;
      }
      else if (sign === 256) {
        break;
      }
      else {
        const length = LENGTH[sign - 257] + take(LENGTH_MORE[sign - 257]);
        const far = read(backs);
        const back = BACK[far] + take(BACK_MORE[far]);
        if (back > end || at > from.length + 8) {
          throw new Error('zip');
        }
        for (let i = 0; i < length; i++) {
          to[end] = to[end - back];
          end += 1;
        }
      }
    }
  }
  return to;
}

// ---- 묶음의 차례표. 이름 → { name, size: 푼 크기, packed: 담긴 크기, method: 0 이면 줄이지 않고 담은 것, crc, part(): 담긴 그대로, read(): 푼 것 }
export function openZip(bytes) {
  let end = bytes.length - 22;
  while (end >= 0 && u32(bytes, end) !== 0x06054B50) {
    end -= 1;
  }
  if (end < 0) {
    throw new Error('zip');
  }
  let [count, at] = [u16(bytes, end + 10), u32(bytes, end + 16)];
  if (at === 0xFFFFFFFF && u32(bytes, end - 20) === 0x07064B50) { // 아주 큰 묶음
    const far = u64(bytes, end - 12);
    [count, at] = [u64(bytes, far + 32), u64(bytes, far + 48)];
  }
  const files = new Map();
  const letters = new TextDecoder();
  for (let i = 0; i < count && u32(bytes, at) === 0x02014B50; i++) {
    const [method, crc] = [u16(bytes, at + 10), u32(bytes, at + 16)];
    let [packed, size, from] = [u32(bytes, at + 20), u32(bytes, at + 24), u32(bytes, at + 42)];
    const [name, extra, note] = [28, 30, 32].map(n => u16(bytes, at + n));
    const title = letters.decode(bytes.subarray(at + 46, at + 46 + name)).replaceAll('\\', '/').replace(/^\/+/, '');
    for (let x = at + 46 + name; x < at + 46 + name + extra; x += 4 + u16(bytes, x + 2)) {
      if (u16(bytes, x) === 1) { // 큰 숫자는 따로 적는다
        let y = x + 4;
        const long = (n) => {
          if (n !== 0xFFFFFFFF) {
            return n;
          }
          y += 8;
          return u64(bytes, y - 8);
        };
        [size, packed, from] = [long(size), long(packed), long(from)];
      }
    }
    at += 46 + name + extra + note;
    if (!title.endsWith('/')) {
      const part = () => {
        const start = from + 30 + u16(bytes, from + 26) + u16(bytes, from + 28);
        return bytes.subarray(start, start + packed);
      };
      files.set(title.toLowerCase(), { name: title, size, packed, method, crc, part, read: () => method ? inflate(part(), size) : part() });
    }
  }
  return files;
}
