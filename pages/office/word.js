// 암호를 다루는 잔일들
const QUIET = 'VelvetSweatshop'; // 읽기 전용으로 잠근 파일에는 엑셀이 이 암호를 걸어 두고 묻지 않고 연다

export function letters(text) { // 두 바이트씩, 낮은 쪽부터
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    out[2 * i] = text.charCodeAt(i) & 255;
    out[2 * i + 1] = text.charCodeAt(i) >> 8;
  }
  return out;
}
export const number = n => Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24);

// 적은 대로, 그리고 앞뒤 빈칸을 뗀 것으로 해 본다. 아이폰은 한글을 풀어 적기도 해서 모아 적은 꼴로 바꾼다
export function tries(password, open) {
  const all = password ? [password.normalize('NFC'), password.normalize('NFC').trim(), password] : [QUIET];
  return all.filter((x, i) => all.indexOf(x) === i).reduce((found, x) => found ?? open(x), undefined);
}
