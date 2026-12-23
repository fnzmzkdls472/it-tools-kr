// 근무표 그림. 휴대폰에서 읽을 그림(너비 140mm)으로 자리를 잡고, 종이에 뽑을 때는 통째로 키운다.
// 칸마다 글을 몇 줄로 적을지 먼저 정하고 그 높이만큼 표를 키운다. 그래서 사람이 많아도 이름이 잘리지 않는다
import { parts, weekday } from '../core/day.js';
import { HOLIDAYS } from '../core/holidays.js';
import { A4 } from '../core/paper.js';
import { hoursText, read, timeText, week, weekName } from './model.js';

export const WIDTH = 140;
const PAD = 5;
const INNER = WIDTH - PAD * 2;
const HEAD = 12.5; // 요일 줄의 높이
const FIRST = 20.5; // 맨 왼쪽 칸의 너비
const CELL = (INNER - FIRST) / 7;
const PT = 25.4 / 72;
const LEAD = 1.28;
const [INK, SUB, BLUE, RED, LINE, WASH, OFF] = ['#15233C', '#55627A', '#1B4C9E', '#C43328', '#9DB0CF', '#E9F0FB', '#EDEFF3'];
const NAME = { bold: true, color: INK };
// 근무마다 바탕색. 화면의 칸도 이 색을 쓴다. 칸마다 이름을 적으므로 색을 못 가려도 읽을 수 있다
export const TINTS = ['#FFF0A1', '#CFE3FF', '#D2F0CF', '#FFD9DE', '#E4DAF8', '#FFDDB5', '#C9EFEE', '#E8E2D4'];
const FOOT = 'too-liz.com에서 만든 근무표입니다';
const PAGE = 'https://too-liz.com/phone/staff-schedule';

export const isRed = day => day in HOLIDAYS || weekday(day) === '일';
const tone = day => (isRed(day) ? RED : weekday(day) === '토' ? BLUE : INK);
// 달의 첫날만 '1/1' 처럼 달까지 적는다
export function dateText(day) {
  const [, m, d] = parts(day);
  return d === 1 ? `${m}/${d}` : `${d}`;
}

// ---- 칸 하나는 줄들의 묶음이다. 줄은 { text, size, bold, color }
const tall = lines => lines.reduce((sum, { size }) => sum + size * PT * LEAD, 0);
const highest = (cells, least, room) => Math.max(least, ...cells.map(lines => tall(lines) + room));

// 이름. 조금 줄여서 한 줄에 들어가면 한 줄로, 아니면 여러 줄로 적는다. 여는 괄호 앞에서 먼저 나눈다
function fitted(p, text, width, size, style = NAME) {
  for (let now = size; now >= size * 0.72; now -= 0.5) {
    if (p.measure(text, now, style.bold) <= width) {
      return [{ text, size: now, ...style }];
    }
  }
  const small = size * 0.85;
  return p.fit(text.replace('(', ' ('), width, { size: small, min: small, lines: 99, bold: style.bold }).lines.map(text => ({ text, size: small, ...style }));
}

const halves = time => time.split('~').map((text, i) => (i ? text : `${text}~`));
// 시간. 한 줄에 들어가지 않으면 '9:30~' 과 '15:00' 두 줄로 적는다
function hours(p, time, width, size) {
  return time ? (p.measure(time, size) <= width ? [time] : halves(time)).map(text => ({ text, size, color: INK })) : [];
}

// 줄들을 칸 가운데에 쌓는다
function stack(brush, lines, x, y, w, h, align = 'center') {
  let top = y + (h - tall(lines)) / 2;
  for (const { text, size, ...style } of lines) {
    const step = size * PT * LEAD;
    brush.text(text, x, top, w, step, { size, min: size, align, pad: align === 'left' ? 1.5 : 0.2, ...style });
    top += step;
  }
}

// ---- 표의 줄들. { fill, head: 줄들, cells: [{ fill, lines }], height }
function byPerson(p, data, { rows }) {
  const list = rows.map(({ person, cells, minutes }) => ({
    head: [
      ...fitted(p, person.name, FIRST - 3, 14),
      ...data.hours && minutes ? fitted(p, hoursText(minutes), FIRST - 3, 9.5, { color: SUB }) : [],
    ],
    cells: cells.map((value) => {
      const cell = read(data, value);
      if (!cell) {
        return { lines: [] };
      }
      if (cell.off) {
        return { fill: OFF, lines: [{ text: cell.name, size: 12, color: SUB }] };
      }
      return cell.name
        ? { fill: TINTS[cell.color], lines: [...fitted(p, cell.name, CELL - 1, 14.5), ...hours(p, timeText(cell), CELL - 1, 10.5)] }
        : { lines: halves(timeText(cell)).map(text => ({ text, size: 11.5, ...NAME })) }; // 그날만 다른 시간은 이름이 없으니 크게 적는다
    }),
  }));
  const height = highest(list.flatMap(({ head, cells }) => [head, ...cells.map(({ lines }) => lines)]), 12, 2.6);
  return list.map(row => ({ ...row, height }));
}

function byShift(p, data, { days, rows, shifts, own }) {
  const who = (row, i, test) => rows.flatMap(({ person, cells }) => {
    const cell = read(data, cells[i]);
    return cell && test(cells[i], cell) ? [...fitted(p, person.name, CELL - 1, 13), ...row ? [] : hours(p, timeText(cell), CELL - 1, 10)] : [];
  });
  const list = shifts.filter(({ counts }) => counts.some(Boolean)).map(shift => ({
    fill: TINTS[shift.color],
    head: [...fitted(p, shift.name, FIRST - 3, 14), ...hours(p, timeText(shift), FIRST - 3, 10)],
    cells: days.map((_, i) => ({ lines: who(shift, i, value => value === shift.id) })),
  }));
  if (own) { // 그날만 다른 시간으로 나오는 사람
    list.push({ fill: WASH, head: fitted(p, '다른 시간', FIRST - 3, 14), cells: days.map((_, i) => ({ lines: who(null, i, (_, cell) => !cell.off && !cell.name) })) });
  }
  return list.map(row => ({ ...row, height: highest([row.head, ...row.cells.map(({ lines }) => lines)], 13, 3) }));
}

function table(days, rows) {
  return {
    height: HEAD + rows.reduce((sum, { height }) => sum + height, 0),
    draw(brush, y) {
      const left = i => PAD + FIRST + i * CELL;
      brush.box(PAD, y, INNER, HEAD, { fill: WASH });
      days.forEach((day, i) => stack(brush, [{ text: weekday(day), size: 13, bold: true, color: tone(day) }, { text: dateText(day), size: 11.5, color: tone(day) }], left(i), y, CELL, HEAD));
      let top = y + HEAD;
      rows.forEach(({ fill, head, cells, height }, i) => {
        fill && brush.box(PAD, top, FIRST, height, { fill });
        stack(brush, head, PAD, top, FIRST, height, 'left');
        cells.forEach(({ fill, lines }, j) => {
          fill && brush.box(left(j), top, CELL, height, { fill });
          stack(brush, lines, left(j), top, CELL, height);
        });
        i && brush.line(PAD, top, PAD + INNER, top, LINE);
        top += height;
      });
      days.forEach((_, i) => i && brush.line(left(i), y, left(i), top, LINE));
      brush.line(left(0), y, left(0), top, BLUE, 0.35);
      brush.line(PAD, y + HEAD, PAD + INNER, y + HEAD, BLUE, 0.35);
      brush.box(PAD, y, INNER, top - y, { line: BLUE, thick: 0.5 });
    },
  };
}

// 한 장. view 는 'who'(사람마다 한 줄) 나 'shift'(근무마다 한 줄), when 은 만든 때('12월 23일 14시 40분')
// p 는 글자 너비를 재는 데만 쓰고, 그릴 붓은 draw 에 따로 준다. [part, of]: 여러 장으로 나눌 때 몇째 장인지
export function layout(p, data, from, { view = 'who', when = '' } = {}, [part, of] = [0, 1]) {
  const all = week(data, from);
  const shifts = view === 'shift' ? byShift(p, data, all) : [];
  const rows = shifts.length ? shifts : byPerson(p, data, all);
  const each = Math.ceil(rows.length / of);
  const grid = table(all.days, rows.slice(part * each, (part + 1) * each));

  const note = part === of - 1 ? data.notes[from] ?? '' : '';
  const said = note.split('\n').flatMap(text => p.fit(text, INNER - 6, { size: 12.5, min: 12.5, lines: 99 }).lines).map(text => ({ text, size: 12.5, color: INK }));
  const noteHeight = note ? tall(said) + 5 : 0;
  const gridTop = 25;
  const noteTop = gridTop + grid.height + (note ? 4 : 0);
  const footTop = noteTop + noteHeight + 1.5;

  return {
    height: footTop + 5 + PAD - 1,
    draw(brush) {
      brush.text([data.shop, '근무표', of > 1 && `${part + 1}/${of}`].filter(Boolean).join(' '), PAD, 5, INNER, 9.5, { size: 20, bold: true, pad: 0, min: 12, color: INK });
      brush.text(weekName(from), PAD, 14.7, INNER, 7.5, { size: 14.5, bold: true, color: BLUE, pad: 0 });
      grid.draw(brush, gridTop);
      if (note) {
        brush.box(PAD, noteTop, INNER, noteHeight, { fill: '#FFFBE8', line: '#D9B01C', thick: 0.3 });
        stack(brush, said, PAD + 1.5, noteTop, INNER - 3, noteHeight, 'left');
      }
      when && brush.text(`${when}에 만듦`, PAD, footTop, INNER, 5, { size: 8.5, color: SUB, pad: 0 });
      data.foot && brush.text(FOOT, PAD, footTop, INNER, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: PAGE });
    },
  };
}

// 자리와 글자를 s 배로 키우고 오른쪽으로 dx 만큼 옮겨서 그리는 붓
function scaled(p, s, dx) {
  const place = (x, y, w, h) => [dx + x * s, y * s, w * s, h * s];
  return {
    text: (str, x, y, w, h, { size, min = size, pad = 2, ...style }) => p.text(str, ...place(x, y, w, h), { ...style, size: size * s, min: min * s, pad: pad * s }),
    box: (x, y, w, h, { thick = 0.2, ...style }) => p.box(...place(x, y, w, h), { ...style, thick: thick * s }),
    line: (x1, y1, x2, y2, color, thick = 0.2) => p.line(dx + x1 * s, y1 * s, dx + x2 * s, y2 * s, color, thick * s),
  };
}

// 벽에 붙일 A4. 가로와 세로 가운데 더 크게 들어가는 쪽으로 하고, 글자가 너무 작아지면 두세 장으로 나눈다
export function wall(p, data, from, look) {
  for (let of = 1; ; of++) {
    const pages = Array.from({ length: of }, (_, i) => layout(p, data, from, look, [i, of]));
    const height = Math.max(...pages.map(page => page.height));
    const [sheet, s] = [{ w: A4.h, h: A4.w }, A4]
      .map(sheet => [sheet, Math.min(sheet.w / WIDTH, sheet.h / height)])
      .sort(([, a], [, b]) => b - a)[0];
    if (s >= 0.66 || of === 3) {
      return { sheet, plan: brush => pages.map(({ draw }) => () => draw(scaled(brush, s, (sheet.w - WIDTH * s) / 2))) };
    }
  }
}
