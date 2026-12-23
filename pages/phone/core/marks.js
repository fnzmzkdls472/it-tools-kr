// 네모에 표시하는 칸을 그린다: □ 예  ☑ 아니요. 무슨 서류인지는 모른다
import { BLUE, INK, SUB, step } from './stack.js';

const BOX = 3.3; // 네모의 크기(mm)

// 네모 하나. on 이면 표시한다
function tick({ box, ctx, k }, x, y, on) {
  box(x, y, BOX, BOX, { line: on ? BLUE : SUB, thick: 0.25 });
  if (!on) {
    return;
  }
  ctx.save();
  Object.assign(ctx, { strokeStyle: BLUE, lineWidth: 0.75 * k, lineCap: 'round', lineJoin: 'round' });
  ctx.beginPath();
  [[0.5, 1.6], [1.4, 2.7], [3.3, -0.2]].forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo']((x + a) * k, (y + b) * k));
  ctx.stroke();
  ctx.restore();
}

// 네모와 글을 늘어놓고, 넘치면 줄을 바꾼다. ways: [[글, 표시했는지], …]
export function marks(p, ways, width, size) {
  const high = step(size) + 0.6;
  let [x, row] = [0, 0];
  const spots = ways.map(([text, on]) => {
    const wide = BOX + 1.3 + p.measure(text, size, Boolean(on)) + 0.3;
    if (x && x + wide > width) {
      [x, row] = [0, row + 1];
    }
    const spot = { text, on, x, y: row * high, wide };
    x += wide + 4.5;
    return spot;
  });
  return {
    height: (row + 1) * high,
    width: Math.max(...spots.map(spot => spot.x + spot.wide)),
    draw: (brush, left, top) => spots.forEach(({ text, on, x, y, wide }) => {
      tick(brush, left + x, top + y + (high - BOX) / 2, on);
      brush.text(text, left + x + BOX + 1.3, top + y, wide, high, { size, min: size, bold: Boolean(on), color: on === false ? SUB : INK, pad: 0 });
    }),
  };
}
