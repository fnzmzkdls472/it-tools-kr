// 도장. 이름으로 만들거나, 찍어 둔 도장 사진에서 종이 바탕을 비우고 쓴다.
const RED = '#c43328';
const SERIF = '"Nanum Myeongjo","AppleMyungjo","Noto Serif KR","Noto Serif CJK KR",Batang,serif';

// 새길 글자를 네모로 떨어지게 나눈다. 모자라면 '인' 이나 '의인' 을 붙인다. 김예시 -> [김예, 시인]
export function letters(name) {
  const chars = [...name.replace(/주식회사|\(주\)|㈜|[^\p{L}\p{N}]/gu, '')].slice(0, 9);
  if (chars.length < 2) {
    return [chars];
  }
  const size = [4, 6, 9].find(n => n >= chars.length);
  const full = [...chars, ...'의인'.slice(2 - (size - chars.length))];
  const wide = size === 4 ? 2 : 3;
  return Array.from({ length: size / wide }, (_, i) => full.slice(i * wide, (i + 1) * wide));
}

// 지름 size(mm) 의 동그란 도장을 그린다
export function drawNameSeal({ ctx, k }, name, x, y, size) {
  const rows = letters(name);
  const [r, cx, cy] = [size / 2 * k, (x + size / 2) * k, (y + size / 2) * k];
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = RED;
  ctx.lineWidth = r * 0.085;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
  ctx.stroke();
  // 글자가 동그라미 안에 꽉 차도록 칸을 나누고, 글자마다 칸에 맞춰 늘린다
  const half = r * 0.84 / Math.hypot(rows[0].length, rows.length); // 칸 한 변의 절반
  ctx.textAlign = 'left';
  rows.forEach((row, i) => row.forEach((char, j) => {
    ctx.font = `800 ${half * 2}px ${SERIF}`;
    const m = ctx.measureText(char);
    const [w, h] = [m.actualBoundingBoxRight + m.actualBoundingBoxLeft, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
    const stretch = side => Math.min(1.5, half * 1.82 / side);
    ctx.save();
    ctx.translate(cx + (j * 2 + 1 - row.length) * half, cy + (i * 2 + 1 - rows.length) * half);
    ctx.scale(stretch(w), stretch(h));
    ctx.fillText(char, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2);
    ctx.restore();
  }));
  ctx.restore();
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('사진을 열 수 없습니다. 다른 사진을 골라 주세요.'));
    img.src = src;
  });
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height].map(n => Math.max(1, Math.round(n)));
  return canvas;
}

const [LOOK, KEEP] = [480, 300]; // 살펴볼 때와 저장할 때의 긴 쪽 점 수

// 사진의 한 곳(area)에서 종이를 비우고 잉크만 남긴다. 돌려주는 x, y, w, h 는 잉크가 있는 자리다
function lift(photo, area) {
  const scale = Math.min(1, LOOK / Math.max(area.w, area.h));
  const canvas = canvasOf(area.w * scale, area.h * scale);
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, area.x, area.y, area.w, area.h, 0, 0, w, h);
  const picture = ctx.getImageData(0, 0, w, h);
  const { data } = picture;

  // 붉은 정도는 그늘이 져도 달라지지 않는다. 인주로 찍은 도장이면 이것으로 가리고, 색도 고르게 맞춘다
  const redness = Float32Array.from({ length: w * h }, (_, i) => (data[i * 4] - data[i * 4 + 1]) / Math.max(40, data[i * 4]));
  const base = redness.slice().sort()[Math.floor(w * h * 0.2)]; // 종이의 붉은 정도
  const red = redness.filter(x => x > base + 0.3).length > w * h * 0.002;
  const paperAt = red ? null : brightness(data, w, h);

  const [columns, lines] = [Array.from({ length: w }, () => 0), Array.from({ length: h }, () => 0)];
  for (let i = 0; i < w * h; i++) {
    const [x, y] = [i % w, Math.floor(i / w)];
    const rgb = data.subarray(i * 4, i * 4 + 3);
    let ink;
    if (red) {
      ink = (redness[i] - base - 0.12) / 0.35;
      rgb.set([196, 51, 40]);
    }
    else {
      const paper = paperAt(x, y);
      ink = (0.8 - Math.min(...rgb) / paper) / 0.3;
      rgb.set(rgb.map(c => Math.min(255, c * 255 / paper)));
    }
    const solid = Math.min(1, Math.max(0, ink));
    data[i * 4 + 3] = solid * 255;
    columns[x] += solid;
    lines[y] += solid;
  }
  ctx.putImageData(picture, 0, 0);

  const edges = (sums) => {
    const least = Math.max(2, Math.max(...sums) * 0.05); // 티끌은 도장으로 치지 않는다
    const from = sums.findIndex(sum => sum > least);
    return from < 0 ? [0, 0] : [from, sums.length - [...sums].reverse().findIndex(sum => sum > least)];
  };
  const [[x0, x1], [y0, y1]] = [edges(columns), edges(lines)];
  return { canvas, scale, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// 종이의 밝기. 그늘 때문에 곳마다 달라서, 사진을 N 칸씩 나눠 칸 둘레의 가장 밝은 값을 종이로 보고 칸 사이를 고르게 잇는다
function brightness(data, w, h) {
  const N = 16;
  const cells = Array.from({ length: N * N }, () => 1);
  for (let i = 0; i < w * h; i++) {
    const cell = Math.floor((i % w) * N / w) + N * Math.floor(Math.floor(i / w) * N / h);
    cells[cell] = Math.max(cells[cell], Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]));
  }
  const at = (x, y) => cells[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
  const around = cells.map((_, i) => Math.max(...[-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => at(i % N + dx, Math.floor(i / N) + dy)))));
  const mix = (a, b, t) => a + (b - a) * t;
  return (x, y) => {
    const [gx, gy] = [x * N / w - 0.5, y * N / h - 0.5].map(g => Math.min(N - 1, Math.max(0, g)));
    const [x0, y0] = [Math.floor(gx), Math.floor(gy)];
    const [x1, y1] = [Math.min(N - 1, x0 + 1), Math.min(N - 1, y0 + 1)];
    return mix(mix(around[y0 * N + x0], around[y0 * N + x1], gx - x0), mix(around[y1 * N + x0], around[y1 * N + x1], gx - x0), gy - y0);
  };
}

// 사진에서 도장만 남긴 그림. 먼저 도장이 어디 있는지 찾고, 그곳만 다시 크게 본다
export async function photoSeal(file) {
  const url = URL.createObjectURL(file);
  const img = await loadImage(url).finally(() => URL.revokeObjectURL(url));
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const photo = canvasOf(img.width * scale, img.height * scale);
  const ctx = photo.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, photo.width, photo.height);
  ctx.drawImage(img, 0, 0, photo.width, photo.height);

  const found = lift(photo, { x: 0, y: 0, w: photo.width, h: photo.height });
  if (found.w < 12 || found.h < 12) {
    throw new Error('사진에 도장이 보이지 않습니다. 흰 종이에 도장을 찍고 가까이에서 다시 촬영해 주세요.');
  }
  const gap = Math.max(found.w, found.h) * 0.1;
  const [left, top] = [found.x, found.y].map(n => Math.max(0, n - gap) / found.scale);
  const right = Math.min(photo.width, (found.x + found.w + gap) / found.scale);
  const bottom = Math.min(photo.height, (found.y + found.h + gap) / found.scale);
  const near = lift(photo, { x: left, y: top, w: right - left, h: bottom - top });

  const small = Math.min(1, KEEP / Math.max(near.w, near.h));
  const out = canvasOf(near.w * small, near.h * small);
  out.getContext('2d').drawImage(near.canvas, near.x, near.y, near.w, near.h, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}
