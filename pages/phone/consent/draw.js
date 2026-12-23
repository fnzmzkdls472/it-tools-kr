// 동의서 종이. A4 세로에 손님이 본 차례대로 그린다. 받은 것(doc)이 없으면 손으로 적을 빈 종이가 된다
// 한 쪽에 들어가면 글자를 조금 줄여서라도 한 쪽에 담고, 안 되면 다음 쪽으로 잇는다
import { full } from '../core/day.js';
import { drawSign, unpack } from '../core/ink.js';
import { A4 } from '../core/paper.js';
import { BLUE, INK, LINE, SUB, WASH, step } from '../core/stack.js';
import { clockText } from '../core/time.js';
import { PARTS, nameOf, picks, signerOf, untilOf } from './model.js';

const PAGE = 'https://too-liz.com/phone/consent-form';
const LEFT = 15;
const WIDE = A4.w - LEFT * 2;
const TOP = 12;
const END = A4.h - 17; // 내용이 내려올 수 있는 끝. 그 아래는 가게와 쪽 번호 자리다
const SIZES = [11, 10.75, 10.5, 10.25, 10, 9.75, 9.5, 9.25, 9]; // 한 쪽에 담을 때 해 볼 글자 크기(pt)
const HAND = [0.62, 0.5]; // 빈 종이에서 손으로 적을 줄의 높이. 글자 크기에 곱한다(mm). 앞의 것으로 한 쪽에 담기지 않으면 뒤의 것을 해 본다
const SPLIT = 10.5; // 한 쪽에 담지 못할 때의 크기
const BOX = 3.3; // 네모의 크기(mm)
const NAME = 27; // 적는 칸의 이름 너비

// ---- 글. key 면 밑줄을 긋는다
function para(p, text, width, { size, bold = false, color = INK, key = false }) {
  const { lines } = p.fit(text, width, { size, min: size, bold, lines: 99 });
  const high = step(size);
  return {
    height: lines.length * high,
    draw: (brush, x, y) => lines.forEach((line, i) => {
      brush.text(line, x, y + i * high, width, high, { size, min: size, bold, color, pad: 0 });
      key && brush.line(x, y + (i + 1) * high - 0.5, x + Math.min(width, p.measure(line, size, bold)), y + (i + 1) * high - 0.5, color, 0.2);
    }),
  };
}

// 한 줄에 넘치면 끝을 줄인다
function cut(p, text, width, size) {
  let some = text;
  while (p.measure(some, size) > width) {
    some = `${some.slice(0, -2)}…`;
  }
  return some;
}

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
function marks(p, ways, width, size) {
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

// p 는 글자 너비를 재는 데만 쓴다. form 은 가게 이름까지 든 동의서(model.js 의 frozen), doc 은 받은 것이나 null
// 돌려주는 것은 { height, pages: [draw(붓), …] }. 늘 A4 로만 나눈다
export function consent(p, form, doc, foot) {
  // size 크기로 쌓은 덩이들 [{ height, draw(붓, y), join 다음 덩이와 떨어지면 안 되는지 }]
  function build(size, hand = HAND[0]) {
    const blocks = [];
    const put = (height, draw, join = false) => blocks.push({ height, draw, join });
    const gap = height => put(height, () => {}, true);
    const heading = (part) => {
      gap(size * 0.24);
      const words = para(p, PARTS[part][1], WIDE, { size: size + 0.75, bold: true, color: BLUE });
      put(words.height + 0.9, (brush, y) => {
        words.draw(brush, LEFT, y);
        brush.line(LEFT, y + words.height + 0.6, LEFT + WIDE, y + words.height + 0.6, BLUE, 0.3);
      }, true);
    };
    const under = (brush, y) => brush.line(LEFT, y, LEFT + WIDE, y, LINE);

    // ---- 적는 칸. 짧은 것은 둘씩 나란히 둔다
    function value(one, width) {
      const said = doc?.fill[one.id];
      if (picks(one)) {
        const chosen = [said ?? []].flat();
        return marks(p, one.options.map(word => [word, doc ? chosen.includes(word) : null]), width, size);
      }
      return para(p, one.how === 'day' && said ? full(said) : said ?? '', width, { size, bold: true });
    }
    function cells(list) {
      const wide = WIDE / list.length;
      const made = list.map((one) => {
        const title = p.fit(one.name, NAME - 3.2, { size: size - 0.75, min: size - 1.75, bold: true }).size; // 조금 줄여서 한 줄에 담긴다면 줄인다
        return { name: para(p, one.name, NAME - 3.2, { size: p.measure(one.name, title, true) > NAME - 3.2 ? size - 0.75 : title, bold: true, color: BLUE }), text: value(one, wide - NAME - 4) };
      });
      const least = size * (!doc && list.some(({ how }) => how === 'long') ? hand + 0.53 : 0.72);
      const height = Math.max(least, ...made.flatMap(({ name, text }) => [name.height + 1.6, text.height + 2]));
      put(height, (brush, y) => {
        made.forEach(({ name, text }, i) => {
          const x = LEFT + i * wide;
          brush.box(x, y, NAME, height, { fill: WASH });
          name.draw(brush, x + 1.8, y + (height - name.height) / 2);
          text.draw(brush, x + NAME + 2, y + (height - text.height) / 2);
          i && brush.line(x, y, x, y + height, LINE);
        });
        under(brush, y + height);
        [LEFT, LEFT + WIDE].forEach(x => brush.line(x, y, x, y + height, LINE));
      });
    }
    function fill() {
      put(0.2, (brush, y) => brush.line(LEFT, y, LEFT + WIDE, y, BLUE, 0.4), true);
      const short = one => !picks(one) && one.how !== 'long' && p.measure(String(doc?.fill[one.id] ?? ''), size, true) < WIDE / 2 - NAME - 4;
      for (let i = 0; i < form.fill.length; i++) {
        const [one, next] = form.fill.slice(i, i + 2);
        const two = next && short(one) && short(next);
        cells(two ? [one, next] : [one]);
        i += two ? 1 : 0;
      }
    }

    // ---- 왼쪽에 글, 오른쪽에 네모. more 는 글 아래에 적을 것
    function line(text, ways, more) {
      const right = marks(p, ways, WIDE, size);
      const left = para(p, text, WIDE - right.width - 7, { size });
      const below = more && para(p, more, WIDE - right.width - 11, { size, bold: Boolean(doc), color: doc ? INK : SUB });
      const room = below && Math.max(below.height, doc ? 0 : size * hand) + 0.6; // 빈 종이에는 손으로 적을 높이를 둔다
      const height = Math.max(right.height, left.height) + (room || 0) + 2;
      put(height, (brush, y) => {
        left.draw(brush, LEFT + 1, y + 1);
        right.draw(brush, LEFT + WIDE - right.width - 1, y + 0.8);
        below && below.draw(brush, LEFT + 5, y + height - 1.2 - (room + below.height) / 2);
        under(brush, y + height);
      });
    }
    const two = (yes, [a, b]) => [[a, doc ? yes === true : null], [b, doc ? yes === false : null]];

    // ---- 개인정보 동의 한 칸
    function info(one) {
      const { id, name, sort, why, what, no } = one;
      const right = marks(p, two(doc?.info[id], ['동의함', '동의하지 않음']), WIDE, size);
      const title = para(p, name, WIDE - right.width - 8, { size: size + 0.25, bold: true, color: BLUE });
      const head = Math.max(right.height, title.height) + 1.6;
      const rows = [['쓰는 까닭', why, sort === 'ad'], ['받는 것', what, sort === 'health'], ['기간', untilOf(one, form), true]].map(([term, text, key]) => [term, para(p, text, WIDE - 26, { size: size + (key ? 0.5 : 0), bold: key, key })]);
      const last = para(p, no, WIDE - 4, { size: size - 0.5, color: SUB });
      const height = head + rows.reduce((sum, [, { height }]) => sum + height + 0.5, 1) + last.height + 1.4;
      put(height, (brush, y) => {
        brush.box(LEFT, y, WIDE, head, { fill: WASH });
        title.draw(brush, LEFT + 2, y + (head - title.height) / 2);
        right.draw(brush, LEFT + WIDE - right.width - 2, y + (head - right.height) / 2);
        let at = y + head + 0.8;
        rows.forEach(([term, text]) => {
          brush.text(term, LEFT + 2, at, 20, step(size), { size: size - 0.5, color: SUB, pad: 0 });
          text.draw(brush, LEFT + 22, at);
          at += text.height + 0.5;
        });
        last.draw(brush, LEFT + 2, at + 0.2);
        brush.box(LEFT, y, WIDE, height, { line: LINE });
      });
      gap(1.4);
    }

    // ---- 마지막 문장과 서명
    function closing() {
      gap(size * 0.3);
      const words = para(p, form.close, WIDE, { size: size + 0.75, bold: true });
      const { guard } = doc ?? {};
      const lines = doc
        ? [[full(doc.day) + (doc.time ? ` ${clockText(doc.time)}` : ''), false], guard ? [`보호자  ${guard.name} (${guard.tie})  ${guard.tel}`, true] : [signerOf(doc, form), true]]
        : [];
      const high = step(size + 0.5) + 1;
      const rows = doc ? 2 : form.guard === 'no' ? 2 : 3;
      const height = words.height + 2.4 + Math.max(rows * (doc ? high : high + 3), 19);
      put(height, (brush, y) => {
        words.draw(brush, LEFT, y);
        const top = y + words.height + 2.4;
        const box = [LEFT + WIDE - 56, top, 56, 18];
        if (doc) {
          lines.forEach(([text, bold], i) => brush.text(text, LEFT, top + 2 + i * (high + 0.8), WIDE - 60, high, { size: size + 0.5, min: 8, bold, color: INK, pad: 0 }));
          brush.box(...box, { line: LINE });
          drawSign(brush, unpack(doc.sign), [box[0] + 3, top + 1.5, 50, 15]);
          return;
        }
        const row = (i, parts) => parts.forEach(([text, x, w]) => {
          const at = top + i * (high + 3);
          brush.text(text, LEFT + x, at, 40, high + 2, { size: size + 0.25, color: INK, pad: 0 });
          const from = LEFT + x + p.measure(text, size + 0.25) + 1.5;
          w && brush.line(from, at + high + 1.2, from + w, at + high + 1.2, SUB);
        });
        const sign = ['(서명)', 164, 0];
        row(0, [['20', 0, 10], ['년', 18, 9], ['월', 34, 9], ['일', 50, 0]]);
        row(1, [['이름', 0, 58], ...form.guard === 'must' ? [] : [['', 98, 64], sign]]);
        form.guard !== 'no' && row(2, [['보호자 이름', 0, 28], ['사이', 52, 16], ['전화', 79, 36], ['', 128, 34], sign]);
      });
    }

    const DRAW = {
      fill,
      ask: () => form.ask.forEach(({ id, text, more }) => {
        const said = doc?.ask[id];
        line(text, two(said?.yes, ['예', '아니요']), doc ? said?.more : more && `${more.replace(/ 적어 주세요$/, '')}: `);
      }),
      note: () => form.note.forEach(({ text }) => {
        const words = para(p, text, WIDE - 6, { size });
        put(words.height + 1, (brush, y) => {
          brush.box(LEFT + 1.4, y + step(size) / 2 + 0.1, 1.1, 1.1, { fill: BLUE });
          words.draw(brush, LEFT + 5, y + 0.6);
        });
      }),
      agree: () => form.agree.forEach(({ id, text, must }) => line(text, must ? [['확인했음', doc ? doc.agree[id] === true : null]] : two(doc?.agree[id], ['동의함', '동의하지 않음']))),
      info: () => {
        gap(0.8);
        form.info.forEach(info);
      },
    };
    const refused = doc && form.ask.length > 0 && !Object.keys(doc.ask).length;
    Object.entries(DRAW).forEach(([part, draw]) => {
      if (!form[part].length) {
        return;
      }
      if (part !== 'fill') {
        heading(part);
      }
      if (part === 'ask' && refused) {
        const words = para(p, '건강 정보에 동의하지 않으셔서 답을 남기지 않았습니다.', WIDE, { size, color: SUB });
        put(words.height + 2, (brush, y) => words.draw(brush, LEFT + 1, y + 1));
        return;
      }
      draw();
    });
    closing();
    return blocks;
  }

  // ---- 쪽에 나누기
  const HEAD = 20; // 첫 쪽의 제목
  const NEXT = 9; // 다음 쪽부터의 머리
  const high = blocks => blocks.reduce((sum, { height }) => sum + height, 0);
  const room = END - TOP - HEAD;
  const pages = [];
  const fits = (size, hand) => { // 이 크기로 한 쪽에 담기면 담는다
    const blocks = build(size, hand);
    return high(blocks) <= room && pages.push(blocks);
  };
  const done = (doc ? HAND.slice(0, 1) : HAND).some(hand => SIZES.some(size => fits(size, hand)));
  if (!done) { // 떨어지면 안 되는 덩이들을 묶어서 차례로 놓는다
    const groups = [[]];
    build(SPLIT).forEach((block) => {
      groups[groups.length - 1].push(block);
      block.join || groups.push([]);
    });
    let used = Number.POSITIVE_INFINITY;
    groups.filter(({ length }) => length).forEach((group) => {
      const tall = high(group);
      if (used + tall > END - TOP - (pages.length > 1 ? NEXT : HEAD)) {
        pages.push([]);
        used = 0;
      }
      pages[pages.length - 1].push(...group);
      used += tall;
    });
  }

  const page = (list, number) => (brush) => {
    let y = TOP + (number ? NEXT : HEAD);
    if (number) {
      brush.text(cut(p, [form.title, doc && nameOf(doc, form)].filter(Boolean).join(', '), WIDE - 20, 9.5), LEFT, TOP - 1, WIDE - 20, 7, { size: 9.5, color: SUB, pad: 0 });
    }
    else {
      brush.text(form.title, LEFT + 13, TOP, WIDE - 26, 11, { size: 21, min: 13, bold: true, color: INK, align: 'center', pad: 0 });
      form.shop && brush.text(form.shop, LEFT, TOP + 11, WIDE, 6, { size: 11, bold: true, color: BLUE, align: 'center', pad: 0 });
    }
    list.forEach((block) => {
      block.draw(brush, y);
      y += block.height;
    });
    const at = A4.h - 13;
    const place = [form.shop, form.tel, form.about].filter(Boolean).join('  ');
    place && brush.text(place, LEFT, at - 1.5, 124, 9, { size: 9, min: 7.5, lines: 2, color: INK, pad: 0 });
    pages.length > 1 && brush.text(`${number + 1} / ${pages.length}`, LEFT, TOP - 1, WIDE, 7, { size: 9.5, color: SUB, align: 'right', pad: 0 });
    foot && brush.text('too-liz.com에서 만든 서류입니다', LEFT, at, WIDE, 6, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE });
  };
  return { height: Number.POSITIVE_INFINITY, pages: pages.map(page) };
}
