// 그림을 그릴 때 쓰는 부품: 위에서 아래로 자리를 쌓고, 긴 글을 여러 줄로 적는다. 무슨 그림인지는 모른다
const PT = 25.4 / 72;
const LEAD = 1.32;
export const [INK, SUB, BLUE, RED, LINE, WASH, YELLOW] = ['#15233C', '#55627A', '#1B4C9E', '#C43328', '#C4D3EA', '#E9F0FB', '#FFF6CC'];
export const step = size => size * PT * LEAD; // 글자 크기(pt)에 맞는 줄의 높이(mm)
export const kept = text => text.replace(/ /g, '\u00A0'); // 한 덩어리로 둘 말

// 자리를 위에서 아래로 쌓는다. put(높이, 그리기(붓, y)) 로 하나씩 더한다
export function stack(top) {
  const blocks = [];
  let y = top;
  return {
    blocks,
    get y() {
      return y;
    },
    put(height, draw) {
      blocks.push({ y, height, draw });
      y += height;
    },
  };
}

// 줄을 나눠 적은 글. { height, draw(붓, x, y), rows 한 줄씩 나눈 것 }. lines: 몇 줄까지. 넘치면 끝을 줄인다
export function writing(p, text, width, { size, bold = false, lines = 99, ...style }) {
  const height = step(size);
  const rows = text.split('\n').flatMap(part => p.fit(part, width, { size, min: size, bold, lines }).lines).map(line => ({
    height,
    draw: (brush, x, y) => brush.text(line, x, y, width, height, { size, min: size, bold, pad: 0, color: INK, ...style }),
  }));
  return { rows, height: rows.length * height, draw: (brush, x, y) => rows.forEach((row, i) => row.draw(brush, x, y + i * height)) };
}

// 자리와 글자를 s 배로 키워서 그리는 붓
export function scaled(p, s) {
  const place = (...list) => list.map(n => n * s);
  return {
    text: (str, x, y, w, h, { size, min = 6.5, pad = 2, ...style }) => p.text(str, ...place(x, y, w, h), { ...style, size: size * s, min: min * s, pad: pad * s }),
    box: (x, y, w, h, { thick = 0.2, ...style }) => p.box(...place(x, y, w, h), { ...style, thick: thick * s }),
    line: (x1, y1, x2, y2, color, thick = 0.2) => p.line(...place(x1, y1, x2, y2), color, thick * s),
  };
}
