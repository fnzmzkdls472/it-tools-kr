// 사진이 없는 쪽(글자와 선, 도장)을 PDF 에 작게 담는다. 빛깔을 256가지로 줄이고 압축하면 글자가 번지지 않으면서 JPEG 의 4분의 1쯤이 된다
const [GREYS, SIDE] = [40, 6]; // 회색 40가지, 나머지 빛깔은 6 x 6 x 6 가지
const byte = n => Math.round(n).toString(16).padStart(2, '0');
const cube = n => n * 255 / (SIDE - 1);

// PDF 에 적을 빛깔표
export const palette = `[/Indexed/DeviceRGB 255 <${[
  ...Array.from({ length: GREYS }, (_, i) => byte(i * 255 / (GREYS - 1)).repeat(3)),
  ...Array.from({ length: SIDE ** 3 }, (_, i) => [Math.floor(i / SIDE ** 2), Math.floor(i / SIDE) % SIDE, i % SIDE].map(n => byte(cube(n))).join('')),
].join('')}>]`;

const step = (n, most) => Math.round(n * most / 255);
export function nearest(r, g, b) {
  return Math.max(r, g, b) - Math.min(r, g, b) < 14
    ? step((r + g + b) / 3, GREYS - 1)
    : GREYS + step(r, SIDE - 1) * SIDE ** 2 + step(g, SIDE - 1) * SIDE + step(b, SIDE - 1);
}

export const isFlat = one => Boolean(one.flat);

// data: 캔버스의 점들(빨강, 초록, 파랑, 투명 넷씩). 압축할 수 없는 옛 브라우저이면 아무것도 돌려주지 않는다
export async function flat(data) {
  const { CompressionStream, Response } = globalThis;
  if (!CompressionStream || !Response) {
    return undefined;
  }
  const dots = new Uint8Array(data.length / 4);
  let [last, index] = [-1, 0]; // 바로 앞의 점과 같은 빛깔이 많다
  for (let i = 0; i < dots.length; i++) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    const now = r * 65536 + g * 256 + b;
    if (now !== last) {
      last = now;
      index = nearest(r, g, b);
    }
    dots[i] = index;
  }
  try {
    const packed = new Response(new Blob([dots]).stream().pipeThrough(new CompressionStream('deflate')));
    return { flat: new Uint8Array(await packed.arrayBuffer()) };
  }
  catch {
    return undefined;
  }
}
