// 손님에게 보내는 좁은 그림(너비 120mm)을 위에서 아래로 쌓는 부품. 무슨 그림인지는 모른다
// 글이 길면 줄을 나누고 그만큼 아래로 늘린다. 자르거나 줄이지 않는다
import { comma } from './money.js';
import { BLUE, INK, LINE, SUB, WASH, stack, writing } from './stack.js';

export const WIDTH = 120;
export const PAD = 7;
export const INNER = WIDTH - PAD * 2;

// p 는 글자 너비를 재는 데만 쓴다. 다 쌓은 다음 done() 이 { height, draw(붓) } 을 준다
export function slipPage(p) {
  const page = stack(PAD);
  const gap = height => page.put(height, () => {});

  const text = (str, style, after = 0) => {
    const one = writing(p, str, INNER, style);
    page.put(one.height + after, (brush, y) => one.draw(brush, PAD, y));
  };

  // 이름표를 위에 작게 달고 그 아래에 글을 적은 칸
  const note = (label, str, { fill = '', size = 13, bold = false } = {}) => {
    const one = writing(p, str, INNER - 8, { size, bold });
    page.put(one.height + 11.5, (brush, y) => {
      brush.box(PAD, y, INNER, one.height + 9, { fill, line: LINE });
      brush.text(label, PAD, y + 1.6, INNER, 5, { size: 10.5, color: SUB, pad: 4 });
      one.draw(brush, PAD + 4, y + 6.6);
    });
  };

  // 품목 표. rows: [이름, 수량, 금액, 이름 아래에 작게 적을 말]. priced 가 아니면 금액 칸을 뺀다
  function table(name, rows, priced) {
    const won = priced ? 30 : 0;
    const qty = 25;
    const item = INNER - won - qty;
    const head = { size: 11, bold: true, color: '#fff', fill: BLUE };
    page.put(7.5, (brush, y) => brush.row(PAD, y, 7.5, [
      [item, name, { ...head, pad: 3 }],
      [qty, '수량', { ...head, align: 'center' }],
      ...won ? [[won, '금액', { ...head, align: 'right', pad: 3 }]] : [],
    ]));
    for (const [title, count, money, small] of rows) {
      const parts = [writing(p, title, item - 6, { size: 13.5, bold: true }), small && writing(p, small, item - 6, { size: 11.5, color: SUB })].filter(Boolean);
      const tall = parts.reduce((sum, { height }) => sum + height, 0);
      const height = Math.max(10, tall + 3.6);
      page.put(height, (brush, y) => {
        let top = y + (height - tall) / 2;
        for (const part of parts) {
          part.draw(brush, PAD + 3, top);
          top += part.height;
        }
        brush.text(count, PAD + item, y, qty, height, { size: 13.5, min: 7, align: 'center', pad: 1, color: INK });
        won && brush.text(money, PAD + item + qty, y, won, height, { size: 13.5, min: 9, align: 'right', pad: 3, color: INK });
        brush.line(PAD, y + height, PAD + INNER, y + height, LINE);
      });
    }
  }

  // 합계와 낸 돈. list: [이름, 금액(없으면 말만)]. 마지막 줄이 크게 나온다
  const sums = list => list.forEach(([label, money], i) => {
    const last = i === list.length - 1;
    const height = last ? 11 : 9;
    page.put(height, (brush, y) => {
      last && brush.box(PAD, y, INNER, height, { fill: WASH });
      const style = { size: last ? 15.5 : 13, bold: last, color: last ? BLUE : INK, pad: 3 };
      brush.text(label, PAD, y, INNER, height, style);
      money !== undefined && brush.text(`${comma(money)}원`, PAD, y, INNER, height, { ...style, align: 'right' });
    });
  });

  // 맨 아래의 작은 글씨. right 를 누르면 link 가 열린다(PDF)
  const foot = (left, right, link) => (left || right) && page.put(5, (brush, y) => {
    left && brush.text(left, PAD, y, INNER, 5, { size: 8.5, color: SUB, pad: 0 });
    right && brush.text(right, PAD, y, INNER, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link });
  });

  const done = () => ({ height: page.y + PAD - 2, draw: brush => page.blocks.forEach(({ y, draw }) => draw(brush, y)) });
  return { page, gap, text, note, table, sums, foot, done };
}
