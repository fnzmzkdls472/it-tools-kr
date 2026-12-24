// 깨진 묶음(zip)에서 조각을 모두 찾는다. 맨 뒤의 차례표가 없어도 조각마다 앞에 머리가 있어서, 처음부터 훑으며 줍는다
import { inflateSome, measure, openZip, u16, u32, u64 } from '../check/zip.js';
import { crc } from '../phone/core/xlsx.js';

const [HEAD, NOTE, LIST, END] = [0x04034B50, 0x08074B50, 0x02014B50, 0x06054B50];
const letters = new TextDecoder();
const tidy = name => name.replaceAll('\\', '/').replace(/^\/+/, '');

// 같은 바이트가 길게 이어지는 곳. 줄여 담은 글에는 거의 나올 수 없어서, 저장하다 비어 버린 자리로 본다. 없으면 -1
function hollow(data) {
  let same = 0;
  for (let at = 1; at < data.length; at++) {
    same = data[at] === data[at - 1] ? same + 1 : 0;
    if (same === 23) {
      return at - 23;
    }
  }
  return -1;
}

// 조각 하나를 풀어 본다. { bytes: 푼 것, state: 'whole' 그대로, 'cut' 뒤가 끊김, 'bad' 가운데가 달라짐 }
export function unpack({ method, data, size, sum, short }) {
  const { bytes, whole } = method ? inflateSome(data, size) : { bytes: data, whole: true };
  if (whole && !short && (sum === undefined || crc(bytes) === sum)) {
    return { bytes, state: 'whole' };
  }
  const at = hollow(data);
  if (at >= 0) { // 빈 자리 앞까지는 온전하다
    return { bytes: method ? inflateSome(data.subarray(0, at)).bytes : data.subarray(0, at), state: 'cut' };
  }
  return { bytes, state: short ? 'cut' : 'bad' };
}

// 머리가 at 에 있는 조각. 머리가 아니면 undefined
function read(bytes, at) {
  const [flags, method, name, extra] = [6, 8, 26, 28].map(n => u16(bytes, at + n));
  const start = at + 30 + name + extra;
  if (u32(bytes, at) !== HEAD || (method !== 0 && method !== 8) || !name || name > 400 || start > bytes.length) {
    return undefined;
  }
  const title = tidy(letters.decode(bytes.subarray(at + 30, at + 30 + name)));
  if (/\p{Cc}|\uFFFD/u.test(title)) {
    return undefined;
  }
  let [sum, packed, size] = [14, 18, 22].map(n => u32(bytes, at + n));
  for (let x = at + 30 + name; x + 4 <= start; x += 4 + u16(bytes, x + 2)) {
    if (u16(bytes, x) === 1 && packed === 0xFFFFFFFF && x + 20 <= start) { // 큰 숫자는 따로 적는다
      [size, packed] = [u64(bytes, x + 4), u64(bytes, x + 12)];
    }
  }
  const known = !(flags & 8 && !packed) && packed !== 0xFFFFFFFF;
  const end = start + packed;
  const marks = [HEAD, NOTE, LIST, END, 0x06064B50];
  if (known) {
    const some = bytes.subarray(start, end);
    const one = { name: title, method, data: some, size, sum, short: some.length < packed, end: Math.min(end, bytes.length) };
    const next = end >= bytes.length || marks.includes(u32(bytes, end));
    return next || unpack(one).state === 'whole' ? one : { ...one, end: start + 1 }; // 적힌 크기가 틀렸을 수도 있으니 바로 뒤부터 훑는다
  }
  if (!method) { // 크기도 모르고 줄이지도 않았으면 다음 머리 앞까지다
    let next = start;
    while (next < bytes.length && !marks.includes(u32(bytes, next))) {
      next += 1;
    }
    return { name: title, method, data: bytes.subarray(start, next), size: next - start, short: next >= bytes.length, end: next };
  }
  // 크기를 적지 않고 흘려 쓴 조각이다. 끝까지 풀어 보면 어디서 끝나는지 안다. 크기와 맞춤 숫자는 뒤에 적혀 있다
  const { used, whole, end: long } = measure(bytes.subarray(start));
  const after = start + used + (u32(bytes, start + used) === NOTE ? 4 : 0);
  const told = u32(bytes, after + 4) === used;
  if (!whole || (!told && !marks.includes(u32(bytes, after)))) { // 우연히 끝까지 풀린 것도 믿지 않는다
    const gap = hollow(bytes.subarray(start));
    const stop = gap >= 0 && gap < used ? start + gap : start + used;
    return { name: title, method, data: bytes.subarray(start, stop), size: 0, short: gap >= 0 || start + used >= bytes.length - 8, end: start + 1 };
  }
  return { name: title, method, data: bytes.subarray(start, start + used), size: long, sum: told ? u32(bytes, after) : undefined, short: false, end: start + used };
}

function scan(bytes) {
  const found = [];
  for (let at = bytes.indexOf(0x50); at >= 0 && at + 30 < bytes.length;) {
    const one = u32(bytes, at) === HEAD ? read(bytes, at) : undefined;
    one && !one.name.endsWith('/') && found.push(one);
    at = bytes.indexOf(0x50, one ? one.end : at + 1);
  }
  return found;
}

// 차례표가 멀쩡하고, 적힌 자리마다 정말 그 조각이 있는지
function listed(bytes) {
  try {
    const files = Array.from(openZip(bytes).values());
    const sound = files.every(({ name, at }) => {
      const n = u16(bytes, at + 26);
      return u32(bytes, at) === HEAD && tidy(letters.decode(bytes.subarray(at + 30, at + 30 + n))) === name;
    });
    return sound && files.length ? files.map(({ name, method, size, packed, crc: sum, part }) => ({ name, method, data: part(), size, sum, short: part().length < packed })) : undefined;
  }
  catch {
    return undefined;
  }
}

// { pieces: Map(소문자 이름 → 조각), listed: 차례표가 멀쩡했는지, from: 앞에 붙은 다른 글의 길이 }
export function salvage(bytes) {
  const list = listed(bytes);
  const pieces = new Map();
  (list ?? scan(bytes)).forEach((one) => {
    const key = one.name.toLowerCase();
    const old = pieces.get(key);
    if (!old || (old.short && !one.short) || (old.short === one.short && one.size > old.size)) {
      pieces.set(key, one);
    }
  });
  let from = 0;
  while (from < bytes.length - 4 && u32(bytes, from) !== HEAD) {
    from = bytes.indexOf(0x50, from + 1);
    if (from < 0) {
      from = 0;
      break;
    }
  }
  return { pieces, listed: Boolean(list), from };
}
