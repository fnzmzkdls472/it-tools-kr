// 암호를 건 엑셀 파일을 풀 때 쓰는 해시. 엑셀은 암호 하나를 10만 번 되풀이해 섞는다.
// 브라우저에 든 crypto 는 한 번마다 기다려야 해서 그 일에는 느리다. 그래서 여기서 셈한다

// ---- 정해진 숫자들. 소수의 제곱근과 세제곱근에서 소수점 아래를 떼어 온 것이라 표를 옮겨 적지 않고 구한다
const PRIMES = [];
for (let n = 2; PRIMES.length < 80; n++) {
  if (PRIMES.every(p => n % p)) {
    PRIMES.push(n);
  }
}
const MASK = (1n << 64n) - 1n;
function root(value, power) { // 넘지 않는 가장 큰 정수 뿌리
  let [low, high] = [0n, 1n << 80n];
  while (high - low > 1n) {
    const middle = (low + high) >> 1n;
    middle ** power <= value ? (low = middle) : (high = middle);
  }
  return low;
}
function bits(list, power) {
  return Int32Array.from(list.flatMap((p) => {
    const n = root(BigInt(p) << (64n * power), power) & MASK;
    return [Number(n >> 32n), Number(n & 0xFFFFFFFFn)];
  }));
}
const K = bits(PRIMES, 3n); // 높은 32비트와 낮은 32비트가 번갈아 들어 있다
const K32 = K.filter((_, i) => i < 128 && i % 2 === 0);
const S512 = bits(PRIMES.slice(0, 8), 2n);
const S384 = bits(PRIMES.slice(8, 16), 2n);
const S256 = S512.filter((_, i) => i % 2 === 0);
const S160 = Int32Array.from([0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]);

// ---- 한 덩이를 섞는 일. s: 지금까지의 값, m: 덩이(32비트 숫자들)
const W = new Int32Array(160);
function mix1(s, m) {
  for (let i = 0; i < 16; i++) {
    W[i] = m[i];
  }
  for (let i = 16; i < 80; i++) {
    const n = W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16];
    W[i] = (n << 1) | (n >>> 31);
  }
  let [a, b, c, d, e] = s;
  for (let i = 0; i < 80; i++) {
    const f = i < 20 ? ((b & c) | (~b & d)) + 0x5A827999 : i < 40 ? (b ^ c ^ d) + 0x6ED9EBA1 : i < 60 ? ((b & c) | (b & d) | (c & d)) - 0x70E44324 : (b ^ c ^ d) - 0x359D3E2A;
    const n = (((a << 5) | (a >>> 27)) + f + e + W[i]) | 0;
    e = d;
    d = c;
    c = (b << 30) | (b >>> 2);
    b = a;
    a = n;
  }
  s[0] += a;
  s[1] += b;
  s[2] += c;
  s[3] += d;
  s[4] += e;
}
function mix2(s, m) {
  for (let i = 0; i < 16; i++) {
    W[i] = m[i];
  }
  for (let i = 16; i < 64; i++) {
    const [x, y] = [W[i - 15], W[i - 2]];
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
  }
  let [a, b, c, d, e, f, g, h] = s;
  for (let i = 0; i < 64; i++) {
    const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (h + s1 + ((e & f) ^ (~e & g)) + K32[i] + W[i]) | 0;
    const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  s[0] += a;
  s[1] += b;
  s[2] += c;
  s[3] += d;
  s[4] += e;
  s[5] += f;
  s[6] += g;
  s[7] += h;
}
const HALF = 4294967296;
// 64비트 숫자를 높은 쪽과 낮은 쪽으로 나누어 셈한다. 낮은 쪽을 더할 때 넘친 만큼을 높은 쪽에 더한다
function mix5(s, m) {
  for (let i = 0; i < 32; i++) {
    W[i] = m[i];
  }
  for (let i = 32; i < 160; i += 2) {
    const [xh, xl, yh, yl] = [W[i - 30], W[i - 29], W[i - 4], W[i - 3]];
    const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
    const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
    const s1h = ((yh >>> 19) | (yl << 13)) ^ ((yl >>> 29) | (yh << 3)) ^ (yh >>> 6);
    const s1l = ((yl >>> 19) | (yh << 13)) ^ ((yh >>> 29) | (yl << 3)) ^ ((yl >>> 6) | (yh << 26));
    const low = (W[i - 31] >>> 0) + (s0l >>> 0) + (W[i - 13] >>> 0) + (s1l >>> 0);
    W[i + 1] = low;
    W[i] = W[i - 32] + s0h + W[i - 14] + s1h + Math.floor(low / HALF);
  }
  let [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl] = s;
  for (let i = 0; i < 160; i += 2) {
    const s1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
    const s1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
    const t1 = (hl >>> 0) + (s1l >>> 0) + (((el & fl) ^ (~el & gl)) >>> 0) + (K[i + 1] >>> 0) + (W[i + 1] >>> 0);
    const t1h = (hh + s1h + ((eh & fh) ^ (~eh & gh)) + K[i] + W[i] + Math.floor(t1 / HALF)) | 0;
    const t1l = t1 | 0;
    const s0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
    const s0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
    const t2 = (s0l >>> 0) + (((al & bl) ^ (al & cl) ^ (bl & cl)) >>> 0);
    const t2h = (s0h + ((ah & bh) ^ (ah & ch) ^ (bh & ch)) + Math.floor(t2 / HALF)) | 0;
    hh = gh;
    hl = gl;
    gh = fh;
    gl = fl;
    fh = eh;
    fl = el;
    const e = (dl >>> 0) + (t1l >>> 0);
    eh = (dh + t1h + Math.floor(e / HALF)) | 0;
    el = e | 0;
    dh = ch;
    dl = cl;
    ch = bh;
    cl = bl;
    bh = ah;
    bl = al;
    const a = (t1l >>> 0) + ((t2 | 0) >>> 0);
    ah = (t1h + t2h + Math.floor(a / HALF)) | 0;
    al = a | 0;
  }
  const more = [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl];
  for (let i = 0; i < 16; i += 2) {
    const low = (s[i + 1] >>> 0) + (more[i + 1] >>> 0);
    s[i + 1] = low;
    s[i] = s[i] + more[i] + Math.floor(low / HALF);
  }
}

// 이름 → [처음 값, 섞는 일, 덩이의 바이트 수, 나오는 바이트 수, 길이를 적는 자리의 바이트 수]
const KINDS = {
  sha1: [S160, mix1, 64, 20, 8],
  sha256: [S256, mix2, 64, 32, 8],
  sha384: [S384, mix5, 128, 48, 16],
  sha512: [S512, mix5, 128, 64, 16],
};
export const known = kind => kind in KINDS;

const swap = n => ((n & 255) << 24) | ((n & 0xFF00) << 8) | ((n >>> 8) & 0xFF00) | (n >>> 24);
export function digest(kind, ...parts) {
  const [first, mix, block, size, tail] = KINDS[kind];
  const length = parts.reduce((n, x) => n + x.length, 0);
  const bytes = new Uint8Array(Math.ceil((length + 1 + tail) / block) * block);
  parts.reduce((at, x) => {
    bytes.set(x, at);
    return at + x.length;
  }, 0);
  bytes[length] = 128;
  const view = new DataView(bytes.buffer);
  view.setUint32(bytes.length - 8, Math.floor(length / 536870912));
  view.setUint32(bytes.length - 4, length << 3);
  const [state, words] = [Int32Array.from(first), new Int32Array(block / 4)];
  for (let at = 0; at < bytes.length; at += block) {
    for (let i = 0; i < words.length; i++) {
      words[i] = view.getInt32(at + 4 * i);
    }
    mix(state, words);
  }
  const out = new DataView(new ArrayBuffer(state.length * 4));
  state.forEach((n, i) => out.setInt32(4 * i, n));
  return new Uint8Array(out.buffer, 0, size);
}

// H(차례 + 앞의 값)을 count 번 되풀이한다. 차례는 낮은 자리부터 네 바이트로 적는다. 늘 한 덩이에 들어가서 자리를 새로 만들지 않는다
export function spin(kind, start, count) {
  const [first, mix, block, size] = KINDS[kind];
  const [state, words, many] = [new Int32Array(first.length), new Int32Array(block / 4), size / 4];
  const view = new DataView(start.buffer, start.byteOffset, size);
  for (let i = 0; i < many; i++) {
    words[i + 1] = view.getInt32(4 * i);
  }
  words[many + 1] = 128 << 24;
  words[words.length - 1] = (size + 4) * 8;
  for (let turn = 0; turn < count; turn++) {
    words[0] = swap(turn);
    state.set(first);
    mix(state, words);
    for (let i = 0; i < many; i++) {
      words[i + 1] = state[i];
    }
  }
  const out = new DataView(new ArrayBuffer(size));
  for (let i = 0; i < many; i++) {
    out.setInt32(4 * i, words[i + 1]);
  }
  return new Uint8Array(out.buffer);
}

// ---- 옛 엑셀 파일(.xls)의 암호는 MD5 를 쓴다. 낮은 바이트부터 적는 것이 위의 것들과 다르다
const SINES = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * HALF));
const TURNS = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
export function md5(bytes) {
  const all = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  all.set(bytes);
  all[bytes.length] = 128;
  const view = new DataView(all.buffer);
  view.setUint32(all.length - 8, bytes.length << 3, true);
  view.setUint32(all.length - 4, Math.floor(bytes.length / 536870912), true);
  const state = Int32Array.from([0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476]);
  for (let at = 0; at < all.length; at += 64) {
    let [a, b, c, d] = state;
    for (let i = 0; i < 64; i++) {
      const round = i >> 4;
      const f = [(b & c) | (~b & d), (d & b) | (~d & c), b ^ c ^ d, c ^ (b | ~d)][round];
      const place = [i, 5 * i + 1, 3 * i + 5, 7 * i][round] & 15;
      const n = (a + f + SINES[i] + view.getInt32(at + 4 * place, true)) | 0;
      const turn = TURNS[round][i & 3];
      [a, d, c, b] = [d, c, b, (b + ((n << turn) | (n >>> (32 - turn)))) | 0];
    }
    [a, b, c, d].forEach((n, i) => state[i] += n);
  }
  const out = new DataView(new ArrayBuffer(16));
  state.forEach((n, i) => out.setInt32(4 * i, n, true));
  return new Uint8Array(out.buffer);
}
