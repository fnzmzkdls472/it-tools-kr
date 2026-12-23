// 표가 있는 A4 서류를 그리는 부품: 한 줄씩 덩이로 만들고, 쪽에 나누고, 같은 표끼리 테두리를 두른다. 무슨 서류인지는 모른다
// 덩이는 { height, draw(붓, y, 사진들), join 다음 덩이와 떨어지면 안 되는지, frame 어느 표인지, head 표가 다음 쪽으로 이어질 때 다시 적을 머리 } 다
import { BLUE, INK, LINE, WASH, writing } from './stack.js';

const PAD = 1.6;
export const HEAD = { bold: true, color: BLUE, fill: WASH, align: 'center' }; // 이름을 적는 칸의 모양
export const gap = height => ({ height, draw() {}, join: true });

// 표의 한 줄. cells: [[너비, 글이나 { height, draw(붓, x, y, 사진들) }, 모양], …]. 높이는 가장 긴 글에 맞춘다
// 모양: size, bold, color, align, fill, lines(몇 줄까지), pad(양옆 빈틈). least: 가장 낮은 높이, more: 덩이에 더 적을 것
export function row(p, left, cells, { least = 8, ...more } = {}) {
  const made = cells.map(([wide, text, { size = 9.5, color = INK, fill, pad = PAD, ...style } = {}]) => ({
    wide,
    fill,
    pad,
    words: typeof text === 'string' ? writing(p, text, wide - pad * 2, { size, color, ...style }) : text,
  }));
  const height = Math.max(least, ...made.map(({ words }) => words.height + 2.2));
  return {
    ...more,
    height,
    draw(brush, y, photos) {
      let x = left;
      made.forEach(({ wide, fill, pad, words }) => {
        brush.box(x, y, wide, height, { fill, line: LINE });
        words.draw(brush, x + pad, y + (height - words.height) / 2, photos);
        x += wide;
      });
    },
  };
}

// 덩이들을 쪽에 나눈다. top(쪽): 그 쪽이 시작하는 곳, end: 내려올 수 있는 끝. 돌려주는 것은 쪽마다 { ...덩이, y } 들
export function flow(blocks, top, end) {
  const pages = [];
  let y = Number.POSITIVE_INFINITY;
  const put = (block) => {
    pages[pages.length - 1].push({ ...block, y });
    y += block.height;
  };
  for (let from = 0, to = 0; from < blocks.length; from = to) {
    to = from + 1;
    while (to < blocks.length && blocks[to - 1].join) {
      to++;
    }
    const group = blocks.slice(from, to);
    if (y + group.reduce((sum, { height }) => sum + height, 0) > end) {
      pages.push([]);
      y = top(pages.length - 1);
      group[0].head && put(group[0].head);
    }
    group.forEach(put);
  }
  return pages;
}

// 한 쪽을 그린다. 붙어 있는 같은 표에는 바깥 테두리를 두른다
export function paint(brush, list, left, wide, photos) {
  list.forEach(({ draw, y }) => draw(brush, y, photos));
  list.forEach(({ frame, y }, i) => {
    if (!frame || list[i - 1]?.frame === frame) {
      return;
    }
    let last = i;
    while (list[last + 1]?.frame === frame) {
      last++;
    }
    brush.box(left, y, wide, list[last].y + list[last].height - y, { line: BLUE, thick: 0.3 });
  });
}
