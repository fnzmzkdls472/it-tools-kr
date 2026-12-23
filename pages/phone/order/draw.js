// 주문 그림 둘. 손님에게 보낼 확인(너비 120mm)과, 하루치를 모은 주문표(너비 140mm)
// 글이 길면 줄을 나누고 그만큼 아래로 늘린다. 자르거나 줄이지 않는다
import { korean, weekday } from '../core/day.js';
import { comma } from '../core/money.js';
import { A4 } from '../core/paper.js';
import { clockText } from '../core/time.js';
import { amount, bill, nameOf, qtyText, toMake } from './model.js';

const PT = 25.4 / 72;
const LEAD = 1.32;
const [INK, SUB, BLUE, RED, LINE, WASH, YELLOW] = ['#15233C', '#55627A', '#1B4C9E', '#C43328', '#C4D3EA', '#E9F0FB', '#FFF6CC'];
const PAGE = 'https://too-liz.com/phone/order-form';
const step = size => size * PT * LEAD;
const kept = text => text.replace(/ /g, '\u00A0'); // 한 덩어리로 둘 말

// 자리를 위에서 아래로 쌓는다. put(높이, 그리기(붓, y)) 로 하나씩 더한다
function stack(top) {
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

// 줄을 나눠 적은 글. { height, draw(붓, x, y), rows 한 줄씩 나눈 것 }
function writing(p, text, width, { size, bold = false, ...style }) {
  const height = step(size);
  const rows = text.split('\n').flatMap(part => p.fit(part, width, { size, min: size, bold, lines: 99 }).lines).map(line => ({
    height,
    draw: (brush, x, y) => brush.text(line, x, y, width, height, { size, min: size, bold, pad: 0, color: INK, ...style }),
  }));
  return { rows, height: rows.length * height, draw: (brush, x, y) => rows.forEach((row, i) => row.draw(brush, x, y + i * height)) };
}

// ---- 손님에게 보낼 확인
export const WIDTH = 120;
const PAD = 7;
const INNER = WIDTH - PAD * 2;

// p 는 글자 너비를 재는 데만 쓴다. 돌려주는 것은 { height, draw(붓) }
export function slip(p, order, shop, { when = '' } = {}) {
  const { total, left, priced, missing } = bill(order);
  const page = stack(PAD);
  const text = (str, style, gap = 0) => {
    const one = writing(p, str, INNER, style);
    page.put(one.height + gap, (brush, y) => one.draw(brush, PAD, y));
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

  shop.name && text(shop.name, { size: 14, bold: true }, 0.5);
  text('주문 확인', { size: 25, bold: true, color: BLUE }, 2.5);
  note(order.send ? '배달해 드릴 때' : '찾으실 때', `${kept(`${korean(order.day)} ${weekday(order.day)}요일`)}${order.time ? ` ${kept(clockText(order.time))}` : ''}`, { fill: YELLOW, size: 19, bold: true });
  order.name && note('주문하신 분', `${order.name} 님`, { size: 14, bold: true });
  order.send && order.place && note('배달할 곳', order.place);

  // 품목 표. 값을 하나도 적지 않았으면 금액 칸을 뺀다
  const won = priced ? 30 : 0;
  const qty = 25;
  const item = INNER - won - qty;
  const head = { size: 11, bold: true, color: '#fff', fill: BLUE };
  page.put(7.5, (brush, y) => brush.row(PAD, y, 7.5, [
    [item, '품목', { ...head, pad: 3 }],
    [qty, '수량', { ...head, align: 'center' }],
    ...won ? [[won, '금액', { ...head, align: 'right', pad: 3 }]] : [],
  ]));
  const line = (name, count, money) => {
    const one = writing(p, name, item - 6, { size: 13.5, bold: true });
    const height = Math.max(10, one.height + 3.6);
    page.put(height, (brush, y) => {
      one.draw(brush, PAD + 3, y + (height - one.height) / 2);
      brush.text(count, PAD + item, y, qty, height, { size: 13.5, min: 7, align: 'center', pad: 1, color: INK });
      won && brush.text(money, PAD + item + qty, y, won, height, { size: 13.5, min: 9, align: 'right', pad: 3, color: INK });
      brush.line(PAD, y + height, PAD + INNER, y + height, LINE);
    });
  };
  order.items.forEach(one => line(one.name, qtyText(one), one.price === null ? '' : comma(amount(one))));
  order.fee > 0 && line('배달비', '', comma(order.fee));

  // 합계와 낸 돈. 값을 적지 않은 품목이 있으면 합계를 말하지 않는다
  const sums = [
    priced && !missing && ['합계', total],
    order.got > 0 && ['미리 내신 돈', order.got],
    priced && !missing && order.got > 0 && (left > 0 ? ['남은 돈', left] : ['모두 내셨습니다']),
  ].filter(Boolean);
  sums.forEach(([label, money], i) => {
    const last = i === sums.length - 1;
    const height = last ? 11 : 9;
    page.put(height, (brush, y) => {
      last && brush.box(PAD, y, INNER, height, { fill: WASH });
      const style = { size: last ? 15.5 : 13, bold: last, color: last ? BLUE : INK, pad: 3 };
      brush.text(label, PAD, y, INNER, height, style);
      money !== undefined && brush.text(`${comma(money)}원`, PAD, y, INNER, height, { ...style, align: 'right' });
    });
  });
  page.put(4, () => {});

  left > 0 && shop.account && note('입금하실 곳', shop.account, { size: 13.5, bold: true });
  order.memo && note('부탁하신 말', order.memo);
  shop.words && text(shop.words, { size: 11.5 }, 2);
  shop.phone && text(`문의 ${shop.phone}`, { size: 12, bold: true }, 1);
  (when || shop.foot) && page.put(5, (brush, y) => {
    when && brush.text(`${when} 주문`, PAD, y, INNER, 5, { size: 8.5, color: SUB, pad: 0 });
    shop.foot && brush.text('too-liz.com에서 만든 주문 확인입니다', PAD, y, INNER, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE });
  });
  return { height: page.y + PAD - 2, draw: brush => page.blocks.forEach(({ y, draw }) => draw(brush, y)) };
}

// ---- 하루치 주문표
export const WIDE = 140;
const EDGE = 6;
const ROOM = WIDE - EDGE * 2;
const [AT, MONEY] = [21, 27]; // 시각 칸과 돈 칸의 너비
const TALL = 110; // 이보다 긴 주문은 나눠서, 두 쪽에 이어 적을 수 있게 한다

const tall = rows => rows.reduce((sum, { height }) => sum + height, 0);
// 줄들을 TALL 보다 길지 않은 묶음으로 나눈다
function cut(rows) {
  const parts = [[]];
  for (const row of rows) {
    tall(parts[parts.length - 1]) + row.height > TALL && parts.push([]);
    parts[parts.length - 1].push(row);
  }
  return parts;
}

// 표의 덩어리들. 덩어리 하나는 두 쪽에 걸치지 않는다. [{ height, draw(붓, y) }]
function blocksOf(p, orders) {
  const list = [];
  const title = text => list.push({ height: 9.5, title: true, draw: (brush, y) => brush.text(text, EDGE, y, ROOM, 8, { size: 12.5, bold: true, color: BLUE, pad: 0 }) });

  // 만들 것은 두 줄로 나란히. 이름이 길면 한 줄을 다 쓴다
  const makes = toMake(orders);
  if (makes.length) {
    title('만들 것');
    const half = ROOM / 2;
    const cell = (one, width) => {
      const count = p.measure(qtyText(one), 14, true) + 3;
      const name = writing(p, one.name, width - count - 5, { size: 13 });
      return { ...one, width, name, height: Math.max(9.5, name.height + 3.4) };
    };
    const rows = [];
    for (const one of makes) {
      const small = cell(one, half);
      const last = rows[rows.length - 1];
      const long = small.name.height > step(13) * 1.5;
      long ? rows.push([cell(one, ROOM)]) : last?.length === 1 && last[0].width === half ? last.push(small) : rows.push([small]);
    }
    rows.forEach((cells, at) => {
      const height = Math.max(...cells.map(one => one.height));
      list.push({
        height: height + (at === rows.length - 1 ? 5 : 0),
        draw(brush, y) {
          cells.forEach((one, i) => {
            const x = EDGE + i * half;
            one.name.draw(brush, x + 2.5, y + (height - one.name.height) / 2);
            brush.text(qtyText(one), x, y, one.width, height, { size: 14, bold: true, align: 'right', pad: 2.5, color: BLUE });
          });
          brush.box(EDGE, y, ROOM, height, { line: LINE });
          cells[0].width === half && brush.line(EDGE + half, y, EDGE + half, y + height, LINE);
        },
      });
    });
  }

  title(`주문 ${orders.length}건`);
  for (const order of orders) {
    const { left, priced } = bill(order);
    const width = ROOM - AT - MONEY - 4;
    const texts = [
      writing(p, [nameOf(order), order.name && order.phone].filter(Boolean).map(kept).join('  '), width, { size: 11.5, color: SUB }),
      writing(p, order.items.map(one => `${kept(one.name)}\u00A0${qtyText(one)}`).join(', '), width, { size: 13.5, bold: true }),
      order.send && writing(p, order.place ? `배달: ${order.place}` : '배달', width, { size: 11.5, bold: true }),
      order.memo && writing(p, order.memo, width, { size: 11.5, color: RED }),
    ].filter(Boolean);
    const [half, clock] = order.time ? clockText(order.time).split(/ (.*)/) : ['', '시각 없음'];
    const [small, big] = order.given ? ['', '드림'] : !priced ? ['', ''] : left > 0 ? ['남은 돈', comma(left)] : ['', '다 받음'];
    cut(texts.flatMap(({ rows }) => rows)).forEach((rows, part) => {
      const height = Math.max(15, tall(rows) + 4.4);
      list.push({
        height,
        draw(brush, y) {
          brush.box(EDGE, y, AT, height, { fill: WASH });
          brush.text(half, EDGE, y + height / 2 - 6, AT, 5, { size: 10, align: 'center', color: SUB, pad: 0.5 });
          brush.text(kept(clock), EDGE, y + height / 2 - (half ? 1.6 : 3.5), AT, 7, { size: order.time ? 13.5 : 11, min: 8, bold: true, align: 'center', pad: 0.5, color: INK });
          let top = y + 2.2;
          for (const row of rows) {
            row.draw(brush, EDGE + AT + 2.5, top);
            top += row.height;
          }
          brush.box(EDGE, y, ROOM, height, { line: LINE });
          const x = EDGE + ROOM - MONEY;
          if (part) { // 앞의 것에 이어 적은 것
            return brush.text('이어서', x, y + 1.6, MONEY - 2, 5, { size: 9.5, color: SUB, align: 'right', pad: 0.5 });
          }
          brush.text(small, x, y + 1.6, MONEY - 8, 5, { size: 9.5, color: SUB, align: 'right', pad: 0.5 });
          brush.text(big, x, y + (small ? 6 : 1.6), MONEY - 8, 6, { size: small ? 12.5 : 10.5, min: 7, bold: Boolean(small), color: small ? INK : SUB, align: 'right', pad: 0.5 });
          brush.box(EDGE + ROOM - 6.4, y + 2.4, 5, 5, { line: SUB, thick: 0.3 }); // 드리고 나서 손으로 표시할 칸
        },
      });
    });
  }
  return list;
}

// p 는 글자 너비를 재는 데만 쓴다. 돌려주는 것은 { height, draw(붓) } 과 A4 로 나눈 pages: [draw(붓)]
export function wall(p, day, orders, shop, { when = '' } = {}) {
  const blocks = blocksOf(p, orders);
  const HEAD = 16.5;
  const owed = orders.filter(({ given }) => !given).reduce((sum, order) => sum + Math.max(0, bill(order).left), 0);
  const title = `${korean(day)} ${weekday(day)}요일 주문표`;
  const wide = p.measure(title, 19, true) + 3;
  const head = (brush, number) => {
    brush.text(title, EDGE, EDGE - 1, wide, 9.5, { size: 19, bold: true, pad: 0, color: INK });
    brush.text([shop.name, number].filter(Boolean).join('  '), EDGE + wide, EDGE - 1, ROOM - wide, 9.5, { size: 10.5, min: 7, align: 'right', pad: 0, color: SUB });
  };
  const foot = (brush, y) => {
    brush.text([when && `${when}에 만듦`, owed > 0 && `남은 돈 모두 ${comma(owed)}원`].filter(Boolean).join(', '), EDGE, y, ROOM, 5, { size: 8.5, color: SUB, pad: 0 });
    shop.foot && brush.text('too-liz.com에서 만든 주문표입니다', EDGE, y, ROOM, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE });
  };
  const sheet = (some, number) => (brush, footAt) => {
    head(brush, number);
    let y = HEAD;
    for (const { height, draw } of some) {
      draw(brush, y);
      y += height;
    }
    foot(brush, footAt ?? y + 1.5);
  };

  // A4 로 뽑을 때는 너비에 맞춰 키운다. 제목만 앞 쪽에 남지 않게, 제목은 다음 덩어리와 함께 넘긴다
  const s = A4.w / WIDE;
  const end = A4.h / s - 11;
  const parts = [[]];
  let y = HEAD;
  blocks.forEach((block, i) => {
    const need = block.height + (block.title ? blocks[i + 1]?.height ?? 0 : 0);
    if (y + need > end && parts[parts.length - 1].length) {
      parts.push([]);
      y = HEAD;
    }
    parts[parts.length - 1].push(block);
    y += block.height;
  });
  return {
    height: HEAD + blocks.reduce((sum, { height }) => sum + height, 0) + 9,
    draw: brush => sheet(blocks)(brush),
    pages: parts.map((some, i) => brush => sheet(some, parts.length > 1 ? `${i + 1} / ${parts.length}쪽` : '')(scaled(brush, s), end + 2)),
  };
}

// 자리와 글자를 s 배로 키워서 그리는 붓
function scaled(p, s) {
  const place = (...list) => list.map(n => n * s);
  return {
    text: (str, x, y, w, h, { size, min = 6.5, pad = 2, ...style }) => p.text(str, ...place(x, y, w, h), { ...style, size: size * s, min: min * s, pad: pad * s }),
    box: (x, y, w, h, { thick = 0.2, ...style }) => p.box(...place(x, y, w, h), { ...style, thick: thick * s }),
    line: (x1, y1, x2, y2, color, thick = 0.2) => p.line(...place(x1, y1, x2, y2), color, thick * s),
  };
}
