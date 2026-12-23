// 마감 그림 둘. 하루치 정산표(너비 120mm)와, 한 달을 모은 표(너비 140mm, A4 로도 나눈다)
// 글이 길면 줄을 나누고 그만큼 아래로 늘린다. 적지 않은 것은 그림에도 나오지 않는다
import { parts, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { comma } from '../core/money.js';
import { A4 } from '../core/paper.js';
import { BLUE, INK, LINE, RED, SUB, WASH, YELLOW, scaled, stack, writing } from '../core/stack.js';
import { clockText } from '../core/time.js';
import { COINS, coinName, dayText, gapText, isNote, monthOf, pileText, settle, unitOf, won } from './model.js';

const PAGE = 'https://too-liz.com/phone/closing-report';
const PINK = '#FDEEEC';

// ---- 하루치 정산표
export const WIDTH = 120;
const PAD = 7;
const INNER = WIDTH - PAD * 2;

// p 는 글자 너비를 재는 데만 쓴다. 돌려주는 것은 { height, draw(붓) }
export function report(p, one, { shop, foot }) {
  const { all, put, out, ought, gap, sold, take, after } = settle(one);
  const page = stack(PAD);
  const gapAfter = height => page.put(height, () => {});
  const text = (str, style, more = 0) => {
    const words = writing(p, str, INNER, style);
    page.put(words.height + more, (brush, y) => words.draw(brush, PAD, y));
  };
  // 표의 맨 윗줄: 이름과 모두 더한 돈
  const head = (label, money) => page.put(9, (brush, y) => {
    brush.box(PAD, y, INNER, 9, { fill: BLUE });
    brush.text(label, PAD, y, INNER, 9, { size: 12.5, bold: true, color: '#fff', pad: 3 });
    brush.text(money, PAD, y, INNER, 9, { size: 14, bold: true, color: '#fff', align: 'right', pad: 3 });
  });
  // 이름과 돈 한 줄. 이름이 길면 줄을 나눈다
  const line = (label, money, { bold = false, color = INK, fill = '' } = {}) => {
    const words = writing(p, label, INNER - 42, { size: 12.5, bold, color });
    const height = Math.max(8, words.height + 2.6);
    page.put(height, (brush, y) => {
      fill && brush.box(PAD, y, INNER, height, { fill });
      words.draw(brush, PAD + 3, y + (height - words.height) / 2);
      brush.text(money, PAD, y, INNER, height, { size: 12.5, bold, color, align: 'right', pad: 3 });
      brush.line(PAD, y + height, PAD + INNER, y + height, LINE);
    });
  };

  shop && text(shop, { size: 14, bold: true }, 0.5);
  text('마감 정산표', { size: 25, bold: true, color: BLUE }, 2.5);
  const by = [one.who, one.at && `${clockText(one.at)}에 적음`].filter(Boolean).join(', ');
  const words = by && writing(p, by, INNER - 8, { size: 11.5, color: SUB });
  const high = by ? words.height + 11.5 : 11.2;
  page.put(high + 2.5, (brush, y) => {
    brush.box(PAD, y, INNER, high, { fill: YELLOW, line: LINE });
    brush.text(dayText(one.day), PAD, y + 1.6, INNER, 8, { size: 19, bold: true, pad: 4, color: INK });
    by && words.draw(brush, PAD + 4, y + 9.6);
  });
  if (gap !== null) {
    const color = gap < 0 ? RED : BLUE;
    page.put(16, (brush, y) => {
      brush.box(PAD, y, INNER, 13, { fill: gap < 0 ? PINK : WASH, line: color, thick: 0.5 });
      brush.text('금고의 돈', PAD, y, INNER, 13, { size: 12.5, bold: true, pad: 4, color });
      brush.text(gap ? gapText(gap) : '딱 맞음', PAD, y, INNER, 13, { size: 20, bold: true, align: 'right', pad: 4, color });
    });
  }

  if (sold !== null) {
    head('매출', won(sold));
    one.cash !== null && line('현금', comma(one.cash));
    one.sales.forEach(({ way, money }) => line(way, comma(money)));
    gapAfter(4);
  }

  if (all !== null) {
    head('금고에 있는 돈', won(all));
    // 지폐는 왼쪽, 동전은 오른쪽에 나란히 적는다
    const [notes, coins] = [true, false].map(is => COINS.filter(won => isNote(won) === is && one.counts[won]));
    const half = INNER / 2;
    const rows = Math.max(notes.length, coins.length);
    rows > 0 && page.put(rows * 7.4, (brush, y) => {
      [notes, coins].forEach((list, side) => list.forEach((won, i) => {
        const x = PAD + side * half;
        const count = `${coinName(won)} ${comma(one.counts[won])}${unitOf(won)}`;
        brush.text(count, x, y + i * 7.4, half, 7.4, { size: 11.5, pad: 3, color: INK });
        brush.text(comma(won * one.counts[won]), x, y + i * 7.4, half, 7.4, { size: 11.5, align: 'right', pad: 3, color: INK });
      }));
      Array.from({ length: rows }, (_, i) => brush.line(PAD, y + (i + 1) * 7.4, PAD + INNER, y + (i + 1) * 7.4, LINE));
      brush.line(PAD + half, y, PAD + half, y + rows * 7.4, LINE);
    });
    one.check > 0 && line('수표', comma(one.check));
    gapAfter(4);
  }

  if (ought !== null) {
    head('있어야 할 돈', won(ought));
    line('처음 있던 돈', comma(one.start));
    line('현금으로 판 돈', `+ ${comma(one.cash)}`);
  }
  else if (put || out) {
    head('꺼내거나 넣은 돈', '');
  }
  one.moves.forEach(({ what, money, put }) => line([put ? '넣은 돈' : '꺼내 쓴 돈', what].filter(Boolean).join(': '), `${put ? '+' : '−'} ${comma(money)}`));
  (ought !== null || put > 0 || out > 0) && gapAfter(4);

  if (take) {
    head('내일 쓸 돈', won(after));
    const words = writing(p, take.money ? `금고에서 ${won(take.money)}을 뺐습니다. ${pileText(take)}` : '금고에서 뺀 돈이 없습니다.', INNER - 6, { size: 11.5 });
    page.put(words.height + 8, (brush, y) => {
      words.draw(brush, PAD + 3, y + 2.4);
      brush.line(PAD, y + words.height + 4.6, PAD + INNER, y + words.height + 4.6, LINE);
    });
  }
  if (one.memo) {
    const words = writing(p, one.memo, INNER - 8, { size: 12.5 });
    page.put(words.height + 13.5, (brush, y) => {
      brush.box(PAD, y, INNER, words.height + 9.6, { line: LINE });
      brush.text('메모', PAD, y + 1.6, INNER, 5, { size: 10.5, color: SUB, pad: 4 });
      words.draw(brush, PAD + 4, y + 6.8);
    });
  }
  foot && page.put(5, (brush, y) => brush.text('too-liz.com에서 만든 마감 정산표입니다', PAD, y, INNER, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE }));
  return { height: page.y + PAD - 2, draw: brush => page.blocks.forEach(({ y, draw }) => draw(brush, y)) };
}

// ---- 한 달 모음
export const WIDE = 140;
const EDGE = 6;
const ROOM = WIDE - EDGE * 2;
const FIRST = 21; // 날짜 칸의 너비
const MOST = 5; // 결제 방법은 이만큼만 칸을 나누고, 나머지는 '그 밖' 으로 더한다

// 칸들. [제목, 줄에서 꺼낼 값, 맨 아래 합계, 굵게]. 그달에 한 번도 적지 않은 것은 뺀다
function columns({ rows, ways, by, cash, sold, short, over, taken }) {
  const has = pick => rows.some(row => pick(row) !== null);
  const wide = ways.length > MOST ? ways.slice(0, MOST - 1) : ways;
  const rest = ways.slice(wide.length);
  const of = (row, names) => (row.sales.some(({ way }) => names.includes(way)) ? row.sales.filter(({ way }) => names.includes(way)).reduce((all, { money }) => all + money, 0) : null);
  const money = n => (n === null ? '' : comma(n));
  const sales = has(({ sold }) => sold);
  return [
    has(row => row.cash) && ['현금', row => money(row.cash), comma(cash)],
    ...wide.map(way => [way, row => money(of(row, [way])), comma(by[way])]),
    rest.length > 0 && ['그 밖', row => money(of(row, rest)), comma(rest.reduce((all, way) => all + by[way], 0))],
    sales && ['매출', row => money(row.sold), comma(sold), true],
    !sales && has(({ all }) => all) && ['금고', row => money(row.all), '', true],
    has(({ gap }) => gap) && ['차이', ({ gap }) => (gap === null ? '' : gap > 0 ? `+${comma(gap)}` : comma(gap).replace('-', '−')), comma(over - short).replace('-', '−')],
    taken > 0 && ['뺀 돈', row => money(row.take && row.take.money), comma(taken)],
  ].filter(Boolean);
}

// 칸의 너비는 가장 긴 글에 맞춘다. 다 들어가지 않으면 표의 숫자를 모두 똑같이 줄인다
function grid(p, rows, cols, most) {
  const room = ROOM - FIRST;
  const need = size => cols.map(([name, value, total]) => Math.max(
    Math.min(16, p.measure(name, 10, true) + 2), // 긴 제목은 두 줄로 적는다
    ...[total, ...rows.map(value)].map(str => p.measure(str, size, true) + 2.6),
  ));
  const wide = size => need(size).reduce((all, w) => all + w, 0);
  let size = most;
  while (size > 5 && wide(size) > room) {
    size -= 0.25;
  }
  const more = Math.max(0, room - wide(size)) / cols.length;
  const shrink = Math.min(1, room / wide(size)); // 그래도 넘치면 눌러 담는다
  let at = EDGE + FIRST;
  return {
    size,
    spots: need(size).map((w) => {
      const spot = [at, (w + more) * shrink];
      at += spot[1];
      return spot;
    }),
  };
}

// p 는 글자 너비를 재는 데만 쓴다. 돌려주는 것은 { height, draw(붓) } 과 A4 로 나눈 pages: [draw(붓)]
export function monthly(p, data, month, { when = '' } = {}) {
  const all = monthOf(data, month);
  const { rows, sold, short, over } = all;
  const cols = columns(all);
  const [y, m] = parts(month);
  const title = `${y}년 ${m}월 마감 모음`;
  const wide = p.measure(title, 19, true) + 3;
  const facts = [`마감 ${rows.length}번`, sold > 0 && `매출 ${won(sold)}`, short > 0 && `모자란 돈 ${won(short)}`, over > 0 && `남은 돈 ${won(over)}`].filter(Boolean).join(', ');
  const top = 22; // 제목과 한 줄 요약
  const HEAD = 8.5;

  // 줄 한 칸의 높이가 H 인 표. some 은 이 쪽에 적을 줄, end 면 합계까지 적는다
  const sheet = (some, H, { number = '', end = true, footAt } = {}) => (brush) => {
    const { size, spots } = grid(p, rows, cols, Math.min(10, H * 1.45));
    brush.text(title, EDGE, EDGE - 1, wide, 9.5, { size: 19, bold: true, pad: 0, color: INK });
    brush.text([data.shop, number].filter(Boolean).join('  '), EDGE + wide, EDGE - 1, ROOM - wide, 9.5, { size: 10.5, min: 7, align: 'right', pad: 0, color: SUB });
    brush.text(facts, EDGE, EDGE + 8.5, ROOM, 6, { size: 11, min: 7, pad: 0, color: SUB });
    brush.box(EDGE, top, ROOM, HEAD, { fill: BLUE });
    brush.text('날짜', EDGE, top, FIRST, HEAD, { size: 10, bold: true, color: '#fff', align: 'center', pad: 0.5 });
    cols.forEach(([name], i) => brush.text(name, spots[i][0], top, spots[i][1], HEAD, { size: 10, min: 5.5, lines: name.length > 5 ? 2 : 1, lead: 1.15, bold: true, color: '#fff', align: 'center', pad: 0.5 }));
    let line = top + HEAD;
    const cells = (values, bold) => values.forEach(([str, strong, color], i) => brush.text(str, spots[i][0], line, spots[i][1], H, { size, min: 4.5, bold: bold || strong, align: 'right', pad: 1.2, color: color || INK }));
    some.forEach((row, i) => {
      i % 2 && brush.box(EDGE, line, ROOM, H, { fill: '#F6F8FC' });
      const again = rows.filter(({ day }) => day === row.day).length > 1; // 하루에 두 번 넘게 마감했으면 시각도 적는다
      const name = [row.who, again && row.at].filter(Boolean).join(' ');
      const dayWide = name ? 9.5 : FIRST;
      brush.text(`${parts(row.day)[2]} ${weekday(row.day)}`, EDGE, line, dayWide, H, { size, bold: true, align: 'center', pad: 0.3, color: isRed(row.day) ? RED : weekday(row.day) === '토' ? BLUE : INK });
      name && brush.text(name, EDGE + dayWide, line, FIRST - dayWide, H, { size: size * 0.85, min: H > 6 ? 5 : 4.5, lines: 2, lead: 1.1, pad: 0.3, color: SUB });
      cells(cols.map(([title, value, , strong]) => [value(row), strong, title === '차이' && row.gap < 0 && RED]));
      line += H;
      brush.line(EDGE, line, EDGE + ROOM, line, LINE);
    });
    if (end) {
      brush.box(EDGE, line, ROOM, H + 1, { fill: WASH });
      brush.text('합계', EDGE, line, FIRST, H + 1, { size, bold: true, align: 'center', pad: 0.3, color: BLUE });
      line += 0.5;
      cells(cols.map(([,, total]) => [total, true, BLUE]), true);
      line += H + 0.5;
    }
    [EDGE, ...spots.map(([x]) => x), EDGE + ROOM].forEach(x => brush.line(x, top + HEAD, x, line, LINE));
    brush.box(EDGE, top, ROOM, line - top, { line: BLUE, thick: 0.3 });
    const bottom = footAt ?? line + 2;
    when && brush.text(`${when}에 만듦`, EDGE, bottom, ROOM, 5, { size: 8.5, color: SUB, pad: 0 });
    data.foot && brush.text('too-liz.com에서 만든 마감 모음입니다', EDGE, bottom, ROOM, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE });
  };

  // A4 로 뽑을 때는 너비에 맞춰 키운다. 한 달이 되도록 한 쪽에 들어가게 줄을 조금 낮춘다
  const s = A4.w / WIDE;
  const end = A4.h / s - 11;
  const room = end - top - HEAD - 2;
  const H = Math.min(7.4, Math.max(4.75, room / (rows.length + 1.2))); // 4.75 면 31줄까지 들어간다
  const fit = Math.floor(room / H - 1.2 + 1e-6); // 31줄에 꼭 맞춘 높이로 다시 나누면 30.999… 가 된다
  const count = Math.max(1, Math.ceil(rows.length / fit));
  const TALL = 7.4;
  return {
    height: top + HEAD + (rows.length + 1) * TALL + 1 + 9,
    draw: sheet(rows, TALL),
    pages: Array.from({ length: count }, (_, i) => brush => sheet(rows.slice(i * fit, (i + 1) * fit), H, { number: count > 1 ? `${i + 1} / ${count}쪽` : '', end: i === count - 1, footAt: end + 2 })(scaled(brush, s))),
  };
}
