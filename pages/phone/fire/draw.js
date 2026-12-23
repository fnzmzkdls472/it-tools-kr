// 법에 나온 '안전시설등 세부점검표'를 그 모양대로 A4 에 그린다. 양식의 글은 검게, 적은 것은 펜처럼 푸르게
import { FOOT, LEFT, TOP, WIDE, bind } from '../core/bind.js';
import { drawSign, unpack } from '../core/ink.js';
import { A4 } from '../core/paper.js';
import { kept, step, writing } from '../core/stack.js';
import { GROUPS, LAW, PAPER } from './form.js';
import { MARKS, dots, fixText } from './model.js';

const [BLACK, GREY, PEN] = ['#1a1a1a', '#5b5b5b', '#12336b'];
const OPEN = 23; // 맨 위에서 '1. 점검대상' 까지의 높이
const PAD = 2;
const COLS = [112, 20, 52]; // 점검사항, 점검결과, 조치사항
const SIZES = [9.5, 9.2, 8.9, 8.6, 8.3, 8, 7.7]; // 조치사항이 길면 글자를 줄여서 한 장에 넣는다. 그래도 넘치면 두 장이 된다
const center = { align: 'center', pad: 0 };

// 점검대상 표: [너비, 양식의 글] 과 [너비, 가게 정보의 이름, 몇 줄까지]
const FACTS = [
  [[22, '대 상 명'], [84, 'name', 1], [24, '전화번호'], [54, 'tel', 1]],
  [[22, '소 재 지'], [84, 'addr', 2], [24, '주 용 도'], [54, 'use', 2]],
  [[22, '건물구조'], [38, 'build', 2], [18, '대표자'], [36, 'owner', 2], [32, '소방안전관리자'], [38, 'guard', 2]],
];

function boxes(brush, y, height, widths) {
  widths.reduce((x, width) => {
    brush.box(x, y, width, height, { line: BLACK, thick: 0.2 });
    return x + width;
  }, LEFT);
}
const words = (text, y, height, style) => brush => brush.text(text, LEFT, y, WIDE, height, { size: 10.5, bold: true, color: BLACK, pad: 0, ...style });
const label = (text, height) => ({ height, join: true, draw: (brush, y) => words(text, y, height)(brush) });
const heights = blocks => blocks.reduce((sum, { height }) => sum + height, 0);

function facts(p, shop) {
  return FACTS.map((cells) => {
    const twice = cells.some(([width, key, lines]) => lines > 1 && p.measure(shop[key], 10, true) > width - 3.4); // 주소가 길면 두 줄이 들어가게 줄을 높인다
    const height = twice ? 10 : 7.8;
    return {
      height,
      join: true,
      draw(brush, y) {
        boxes(brush, y, height, cells.map(([width]) => width));
        cells.reduce((x, [width, text, lines]) => {
          lines
            ? shop[text] && brush.text(shop[text], x, y, width, height, { size: 10, min: 6.5, bold: true, lines, lead: 1.2, color: PEN, pad: 1.6 })
            : brush.text(text, x, y, width, height, { size: 9.5, color: BLACK, ...center });
          return x + width;
        }, LEFT);
      },
    };
  });
}

// 묶음 하나. 줄마다 점검사항, 점검결과, 조치사항이 나란히 놓인다
function group(p, { no, text, points }, sheet, size, head) {
  const [one, two, three] = COLS;
  const say = (words, width, style) => writing(p, words, width, { size, color: BLACK, ...style });
  const line = (words, indent, point) => {
    const left = say(words, one - PAD * 2 - indent);
    const mark = MARKS[sheet.marks[point?.id]];
    const result = mark && say(mark, two, { bold: true, color: PEN, align: 'center' });
    const fix = point && fixText(sheet, point.id);
    const right = fix && say(fix, three - PAD * 2, { size: size - 0.4, color: PEN, lines: 5 });
    return {
      height: Math.max(left.height, right ? right.height : 0) + 0.4,
      draw(brush, y) {
        indent && brush.text('-', LEFT + PAD + 1.6, y, 3, step(size), { size, color: BLACK, pad: 0 });
        left.draw(brush, LEFT + PAD + indent, y);
        result && result.draw(brush, LEFT + one, y + (left.height - result.height) / 2);
        right && right.draw(brush, LEFT + one + two + PAD, y + Math.max(0, (left.height - right.height) / 2));
      },
    };
  };
  const [first] = points;
  const lines = first.text
    ? [line(`${no} ${text}`, 0), ...points.map(point => line(point.text, 4.2, point))]
    : [line(`${no} ${text}`, 0, first)];
  const edge = size * 0.1; // 칸의 위아래 빈틈
  const height = heights(lines) + edge * 2;
  return {
    height,
    head,
    draw(brush, y) {
      boxes(brush, y, height, COLS);
      lines.reduce((at, one) => {
        one.draw(brush, at);
        return at + one.height;
      }, y + edge);
    },
  };
}

// 맨 아래의 점검일자와 점검자, 서명
function signed({ day, who, ink }) {
  const height = 13;
  return {
    height,
    join: true,
    draw(brush, y) {
      const put = (text, x, width, style) => text && brush.text(text, LEFT + x, y, width, height, { size: 10.5, color: BLACK, pad: 0, ...style });
      put('점검일자 :', 20, 24, { align: 'right' });
      put(dots(day) || kept('          .          .          .'), 47, 44, day ? { bold: true, color: PEN } : { color: GREY });
      put('점검자 :', 92, 20, { align: 'right' });
      put(who, 115, ink ? 22 : 34, { bold: true, color: PEN, min: 6.5, lines: 2, lead: 1.2 });
      put('(서명 또는 인)', 150, 34, { size: 9.5, color: GREY, align: 'right' });
      ink && drawSign(brush, unpack(ink), [LEFT + 137, y + 1, 23, 11]);
    },
  };
}

// one: { shop, foot, sheet }. sheet 의 marks 가 비어 있으면 뽑아서 손으로 적을 빈 양식이다
export function firePaper(p, { shop, foot, sheet }) {
  const head = {
    height: 6.6,
    join: true,
    draw(brush, y) {
      boxes(brush, y, 6.6, COLS);
      ['점검사항', '점검결과', '조치사항'].reduce((x, text, i) => {
        brush.text(text, x, y, COLS[i], 6.6, { size: 10, bold: true, color: BLACK, ...center });
        return x + COLS[i];
      }, LEFT);
    },
  };
  const make = size => [
    label('1. 점검대상', 6.4),
    ...facts(p, shop),
    label('2. 점검사항', 8.6),
    head,
    ...GROUPS.map(one => group(p, one, sheet, size, head)),
    signed(sheet),
    { height: 4, draw: (brush, y) => words(PAPER, y, 4, { size: 7.5, bold: false, color: GREY, align: 'right' })(brush) },
  ];
  const room = A4.h - FOOT - TOP - OPEN;
  const size = SIZES.find(size => heights(make(size)) <= room) ?? SIZES[SIZES.length - 1];
  return bind(make(size), {
    foot,
    path: '/phone/fire-check',
    name: ['안전시설등 세부점검표', shop.name, dots(sheet.day)].filter(Boolean).join(', '),
    open: {
      height: OPEN,
      draw(brush) {
        words(`■ ${LAW}`, TOP - 3, 5, { size: 8, bold: false })(brush);
        words('안전시설등 세부점검표', TOP + 5, 14, { size: 19, align: 'center' })(brush);
      },
    },
  });
}
