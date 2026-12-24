// AES 를 푸는 쪽만. 엑셀 파일의 암호는 16바이트씩 뒤섞은 것이고, 엑셀은 남는 자리를 따로 표시하지 않는다.
// 브라우저의 crypto 는 남는 자리에 표시가 없으면 풀지 않으려 한다

const twice = n => (n << 1) ^ (n & 128 ? 0x11B : 0);
function times(n, m) { // 바이트 안에서의 곱셈
  let [sum, a] = [0, n];
  for (let b = m; b; b >>= 1) {
    sum ^= b & 1 ? a : 0;
    a = twice(a);
  }
  return sum;
}
const [BOX, BACK] = [new Uint8Array(256), new Uint8Array(256)];
// 0이 아닌 수를 3씩 곱하면 한 바퀴를 돈다. 거꾸로 나누면 역수가 함께 나온다
let [up, down] = [1, 1];
do {
  up = up ^ twice(up);
  down ^= down << 1;
  down ^= down << 2;
  down ^= down << 4;
  down &= 255;
  down ^= down & 128 ? 0x09 : 0;
  const n = down ^ (down << 1) ^ (down << 2) ^ (down << 3) ^ (down << 4);
  BOX[up] = ((n >> 8) ^ (n & 255) ^ 0x63) & 255;
} while (up !== 1);
BOX[0] = 0x63;
BOX.forEach((n, i) => BACK[n] = i);
// 풀 때 한꺼번에 찾아볼 표 네 개
const TABLE = [24, 16, 8, 0].map((_, k) => Int32Array.from({ length: 256 }, (_, i) => {
  const n = BACK[i];
  const one = (times(n, 14) << 24) | (times(n, 9) << 16) | (times(n, 13) << 8) | times(n, 11);
  return k ? (one >>> (8 * k)) | (one << (32 - 8 * k)) : one;
}));
const [T0, T1, T2, T3] = TABLE;

function schedule(key) {
  const size = key.length / 4;
  const rounds = size + 6;
  const words = new Int32Array(4 * (rounds + 1));
  const view = new DataView(key.buffer, key.byteOffset, key.length);
  const sub = n => (BOX[n >>> 24] << 24) | (BOX[(n >>> 16) & 255] << 16) | (BOX[(n >>> 8) & 255] << 8) | BOX[n & 255];
  let turn = 1;
  for (let i = 0; i < words.length; i++) {
    if (i < size) {
      words[i] = view.getInt32(4 * i);
      continue;
    }
    let n = words[i - 1];
    if (i % size === 0) {
      n = sub((n << 8) | (n >>> 24)) ^ (turn << 24);
      turn = twice(turn);
    }
    else if (size > 6 && i % size === 4) {
      n = sub(n);
    }
    words[i] = words[i - size] ^ n;
  }
  // 푸는 차례로 뒤집고, 가운데 것들은 미리 섞어 둔다
  const turned = new Int32Array(words.length);
  for (let r = 0; r <= rounds; r++) {
    for (let i = 0; i < 4; i++) {
      const n = words[4 * (rounds - r) + i];
      turned[4 * r + i] = r && r < rounds ? T0[BOX[n >>> 24]] ^ T1[BOX[(n >>> 16) & 255]] ^ T2[BOX[(n >>> 8) & 255]] ^ T3[BOX[n & 255]] : n;
    }
  }
  return { words: turned, rounds };
}

// 열쇠 하나로 여러 번 푼다. iv 를 주면 앞 덩이와 엮인 것(CBC), 없으면 따로따로인 것(ECB)
export function opener(key) {
  const { words: k, rounds } = schedule(key);
  return (bytes, iv) => {
    const size = bytes.length - bytes.length % 16;
    const out = new Uint8Array(size);
    const [from, to] = [new DataView(bytes.buffer, bytes.byteOffset, size), new DataView(out.buffer)];
    const last = new Int32Array(4);
    if (iv) {
      const view = new DataView(iv.buffer, iv.byteOffset, 16);
      last.forEach((_, i) => last[i] = view.getInt32(4 * i));
    }
    for (let at = 0; at < size; at += 16) {
      const [w, x, y, z] = [from.getInt32(at), from.getInt32(at + 4), from.getInt32(at + 8), from.getInt32(at + 12)];
      let [a, b, c, d] = [w ^ k[0], x ^ k[1], y ^ k[2], z ^ k[3]];
      let i = 4;
      for (let r = 1; r < rounds; r++) {
        const [e, f, g] = [a, b, c];
        a = T0[a >>> 24] ^ T1[(d >>> 16) & 255] ^ T2[(c >>> 8) & 255] ^ T3[b & 255] ^ k[i];
        b = T0[b >>> 24] ^ T1[(e >>> 16) & 255] ^ T2[(d >>> 8) & 255] ^ T3[c & 255] ^ k[i + 1];
        c = T0[c >>> 24] ^ T1[(f >>> 16) & 255] ^ T2[(e >>> 8) & 255] ^ T3[d & 255] ^ k[i + 2];
        d = T0[d >>> 24] ^ T1[(g >>> 16) & 255] ^ T2[(f >>> 8) & 255] ^ T3[e & 255] ^ k[i + 3];
        i += 4;
      }
      const end = (p, q, r, s, n) => ((BACK[p >>> 24] << 24) | (BACK[(q >>> 16) & 255] << 16) | (BACK[(r >>> 8) & 255] << 8) | BACK[s & 255]) ^ n;
      to.setInt32(at, end(a, d, c, b, k[i]) ^ last[0]);
      to.setInt32(at + 4, end(b, a, d, c, k[i + 1]) ^ last[1]);
      to.setInt32(at + 8, end(c, b, a, d, k[i + 2]) ^ last[2]);
      to.setInt32(at + 12, end(d, c, b, a, k[i + 3]) ^ last[3]);
      if (iv) {
        last[0] = w;
        last[1] = x;
        last[2] = y;
        last[3] = z;
      }
    }
    return out;
  };
}
