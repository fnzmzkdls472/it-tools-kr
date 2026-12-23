// 운행기록부. A4 세로에 운행 하나를 한 줄로 적고, 넘치면 다음 쪽으로 잇는다. 합계와 업무사용비율은 마지막 쪽에 한 번 나온다
// 국세청 고시의 별지 서식에 있는 항목(차종, 자동차등록번호, 사용일자, 사용자, 운행 내역)을 모두 담는다
import { comma } from '../core/money.js';
import { A4, paginate } from '../core/paper.js';
import { BLUE, INK, LINE, SUB, WASH, writing } from '../core/stack.js';
import { TITLES, dayText, distance, kmText, percent, rowsOf, signers, spanOf, spanText, sumOf } from './model.js';

const PAGE = 'https://too-liz.com/phone/vehicle-log';
const LEFT = 12;
const WIDE = A4.w - LEFT * 2;
const TOP = 13;
const END = A4.h - 16; // 표가 내려올 수 있는 끝. 그 아래는 쪽 번호 자리다
const ROWS = [7, 6.6, 6.2, 5.8, 5.5]; // 줄의 높이. 한 달치가 한 쪽에 들어가면 낮춰서 담는다
const ROW = 6.4; // 한 쪽에 담지 못할 때의 높이
const HEAD = 12.4; // 표 머리 두 줄
const SUM = 7.6 + 4 + 13; // 합계 줄과 그 아래의 세 칸

// 표의 칸: [이름, 너비, 정렬]. 셋째부터 다섯째는 '운행 내역', 여섯째와 일곱째는 '업무용 사용거리' 아래에 묶인다
const COLS = [['사용일자(요일)', 27, 'center'], ['사용자', 25, 'center'], ['주행 전', 17.5, 'right'], ['주행 후', 17.5, 'right'], ['주행거리', 16, 'right'], ['출퇴근용', 16, 'right'], ['일반 업무용', 17, 'right'], ['비고', 50, 'left']];
const spots = COLS.reduce((list, [,w]) => [...list, list[list.length - 1] + w], [LEFT]);
const GROUPS = [[2, 5, '운행 내역 (km)'], [5, 7, '업무용 사용거리 (km)']];

// p 는 글자 너비를 재는 데만 쓴다. 돌려주는 것은 { height, pages: [draw(붓), …] }. 늘 A4 로만 나눈다
export function log(p, data, car, range, when) {
  const rows = rowsOf(data, car.id, range);
  const sum = sumOf(rows);
  const title = TITLES[data.title];
  const span = spanText(spanOf(range));
  const signs = signers(data.sign);
  // 길어지면 줄을 나눌 글: 사용자와 비고
  const [whos, memos] = [['who', COLS[1][1] - 2, 'center'], ['memo', COLS[7][1] - 4, 'left']].map(([name, w, align]) => rows.map(row => writing(p, row[name], w, { size: 9, align })));
  const high = ({ rows, height }) => (rows.length > 1 ? height + 2 : 0);
  const highs = row => rows.map((_, i) => Math.max(row, high(whos[i]), high(memos[i])));

  const first = TOP + (signs.length ? 20 : 14) + 3 + 17 + 4; // 첫 쪽에서 표가 시작하는 곳
  const next = TOP + 8;
  const top = page => (page ? next : first);
  const split = heights => paginate(heights, (page, last) => END - top(page) - HEAD - (last ? SUM : 0));
  const heights = highs(ROWS.find(row => split(highs(row)).length === 1) ?? ROW);
  const pages = split(heights);

  // ---- 첫 쪽의 제목과 결재 칸, 회사와 차
  function opening(brush) {
    const SIGN = 17;
    const wide = WIDE - signs.length * SIGN;
    const high = signs.length ? 20 : 14;
    brush.text(title, LEFT, TOP, wide - (signs.length ? 4 : 0), high, { size: 21, min: 14, bold: true, color: INK, align: signs.length ? 'left' : 'center', pad: 0 });
    signs.forEach((name, i) => {
      const x = LEFT + wide + i * SIGN;
      brush.box(x, TOP, SIGN, 5.6, { fill: WASH, line: BLUE });
      brush.text(name, x, TOP, SIGN, 5.6, { size: 9, bold: true, color: BLUE, align: 'center', pad: 0.5 });
      brush.box(x, TOP + 5.6, SIGN, high - 5.6, { line: BLUE });
    });
    const y = TOP + high + 3;
    const facts = [['사용 기간', span, 20, 47], ['상호(법인명)', data.name, 23, 41], ['사업자등록번호', data.no, 26, 29], ['차종', car.kind, 20, 47], ['자동차등록번호', car.plate, 23, 41], ['업무사용비율', percent(sum), 26, 29]];
    facts.forEach(([name, value, a, b], i) => {
      const x = LEFT + (i % 3 ? facts[0][2] + facts[0][3] : 0) + (i % 3 === 2 ? facts[1][2] + facts[1][3] : 0);
      const row = y + Math.floor(i / 3) * 8.5;
      brush.box(x, row, a, 8.5, { fill: WASH, line: LINE });
      brush.text(name, x, row, a, 8.5, { size: 9, bold: true, color: BLUE, align: 'center', pad: 0.8 });
      brush.box(x + a, row, b, 8.5, { line: LINE });
      brush.text(value, x + a, row, b, 8.5, { ...p.measure(value, 10) > b - 3.6 ? { size: 8.2, lines: 2 } : { size: 10 }, bold: i === 5, color: INK, pad: 1.8 });
    });
    brush.box(LEFT, y, WIDE, 17, { line: BLUE, thick: 0.3 });
  }

  const header = (brush, y) => {
    brush.box(LEFT, y, WIDE, HEAD, { fill: WASH });
    const style = { size: 9, bold: true, color: BLUE, align: 'center', pad: 0.5 };
    COLS.forEach(([name, w], i) => {
      const group = GROUPS.find(([a, b]) => i >= a && i < b);
      brush.text(name, spots[i], y + (group ? HEAD / 2 : 0), w, group ? HEAD / 2 : HEAD, style);
    });
    GROUPS.forEach(([a, b, name]) => {
      brush.text(name, spots[a], y, spots[b] - spots[a], HEAD / 2, style);
      brush.line(spots[a], y + HEAD / 2, spots[b], y + HEAD / 2, LINE);
    });
  };

  const km = n => (n ? comma(n) : '');
  function line(brush, i, y) {
    const row = rows[i];
    const cells = [dayText(row.day), '', comma(row.from), comma(row.to), comma(distance(row)), km(row.go), km(row.work)];
    cells.forEach((text, c) => brush.text(text, spots[c], y, COLS[c][1], heights[i], { size: c ? 9.5 : 9, bold: c === 4, color: INK, align: COLS[c][2], pad: c ? 1.6 : 0.8 }));
    [[whos[i], 1, 1], [memos[i], 7, 2]].forEach(([words, c, pad]) => words.draw(brush, spots[c] + pad, y + (heights[i] - words.height) / 2));
    brush.line(LEFT, y + heights[i], LEFT + WIDE, y + heights[i], LINE);
  }

  // ---- 마지막 쪽의 합계
  function closing(brush, y) {
    brush.box(LEFT, y, WIDE, 7.6, { fill: WASH });
    const style = { size: 10, min: 7, bold: true, color: BLUE, align: 'right', pad: 1.6 };
    brush.text(`합계 (운행 ${rows.length}개)`, LEFT, y, spots[4] - LEFT, 7.6, { ...style, align: 'center' });
    [[4, sum.all], [5, sum.go], [6, sum.work]].forEach(([c, n]) => brush.text(comma(n), spots[c], y, COLS[c][1], 7.6, style));
    const boxes = [['총 주행 거리', kmText(sum.all)], ['업무용 사용거리', kmText(sum.use)], ['업무사용비율', percent(sum)]];
    const at = y + 7.6 + 4;
    boxes.forEach(([name, value], i) => {
      const [x, w] = [LEFT + i * WIDE / 3, WIDE / 3];
      brush.box(x, at, w, 13, { fill: i === 2 ? BLUE : WASH, line: BLUE });
      const color = i === 2 ? '#fff' : BLUE;
      brush.text(name, x, at, w * 0.5, 13, { size: 10, bold: true, color, pad: 3 });
      brush.text(value, x + w * 0.4, at, w * 0.6, 13, { size: 14, min: 9, bold: true, color, align: 'right', pad: 3 });
    });
  }

  const page = ([from, to], number) => (brush) => {
    const last = number === pages.length - 1;
    if (number) {
      brush.text(`${title}, ${car.plate}, ${span}`.replace(/^, |, (?=,)/g, ''), LEFT, TOP - 2, WIDE, 7, { size: 9, color: SUB, pad: 0 });
    }
    else {
      opening(brush);
    }
    const start = top(number);
    header(brush, start);
    brush.line(LEFT, start + HEAD, LEFT + WIDE, start + HEAD, BLUE, 0.3);
    let y = start + HEAD;
    for (let i = from; i < to; i++) {
      line(brush, i, y);
      y += heights[i];
    }
    const bottom = last ? y + 7.6 : y;
    last && closing(brush, y);
    spots.slice(1, -1).forEach((x, i) => {
      const inner = GROUPS.some(([a, b]) => i + 1 > a && i + 1 < b);
      brush.line(x, start + (inner ? HEAD / 2 : 0), x, last && i < 3 ? y : bottom, LINE);
    });
    last && brush.line(LEFT, y, LEFT + WIDE, y, BLUE, 0.3);
    brush.box(LEFT, start, WIDE, bottom - start, { line: BLUE, thick: 0.3 });

    const foot = A4.h - 12;
    when && brush.text(`${when}에 뽑음`, LEFT, foot, WIDE, 5, { size: 8.5, color: SUB, pad: 0 });
    pages.length > 1 && brush.text(`${number + 1} / ${pages.length}`, LEFT, foot, WIDE, 5, { size: 9, color: SUB, align: 'center', pad: 0 });
    data.foot && brush.text('too-liz.com에서 만든 서류입니다', LEFT, foot, WIDE, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE });
  };
  return { height: Number.POSITIVE_INFINITY, pages: pages.map(page) };
}
