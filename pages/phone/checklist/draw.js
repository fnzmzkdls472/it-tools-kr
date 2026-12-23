// A4 점검표 두 가지: 달력처럼(눕힌 A4, 점검할 것 × 날짜)과 한 줄씩. 적은 것으로도 그리고, 뽑아서 손으로 적을 빈 표로도 그린다
import { BROAD, FLAT, FOOT, LEFT, SIDE, TOP, WIDE, bind } from '../core/bind.js';
import { parts, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { A4 } from '../core/paper.js';
import { BLUE, INK, LINE, RED, SUB, WASH, writing } from '../core/stack.js';
import { HEAD, gap, row } from '../core/table.js';
import { alive, daysOf, isBad, isLate, isNumber, itemsOf, lateText, lookOf, markText, moveSpan, noteLines, problems, rangeText, spanText } from './model.js';

const PINK = '#FBE3E1';
const OPEN = 13.5; // 제목이 차지하는 높이
const FEW = 8; // 한 줄씩 적는 표는 점검할 것이 이보다 많으면 종이를 눕힌다
const center = { align: 'center' };
const clamp = (least, n, most) => Math.max(least, Math.min(most, n));
const tone = day => (isRed(day) ? RED : weekday(day) === '토' ? BLUE : INK);
const nameText = item => (isNumber(item) && rangeText(item) ? `${item.name} (${rangeText(item)})` : item.name);

// 표시 하나: ○, ×, 숫자. 줄의 높이를 늘리지 않게 자리를 작게 잡는다
function marked(item, mark, width, size) {
  const [bad, figure] = [isBad(item, mark), typeof mark === 'number'];
  const text = figure ? String(mark) : markText(item, mark);
  const style = { size: figure ? size * 0.72 : bad ? size * 1.15 : size, min: 5, pad: 0.2, ...center, color: bad ? RED : INK, bold: bad };
  return [width, { height: 4, draw: (brush, x, y) => text && brush.text(text, x, y, width, 4, style) }, { pad: 0, fill: bad ? PINK : undefined }];
}

// 제목과 언제 것인지. 언제인지 정하지 않은 빈 표에는 손으로 적을 자리를 비운다
function titled(p, { name, often }, span, left, wide) {
  const when = span ? [spanText(span)] : often === 'some' ? ['년'] : ['년', '월'];
  const room = span ? 0 : 13; // '년' 과 '월' 앞에 숫자를 적을 자리
  const widths = when.map(text => p.measure(text, 14, true) + 1 + room);
  const side = widths.reduce((sum, n) => sum + n, 0) + 4;
  return {
    height: OPEN,
    draw(brush) {
      brush.text(name, left, TOP - 1, wide - side, 11, { size: 20, min: 12, bold: true, color: INK, pad: 0 });
      let end = left + wide;
      [...when].reverse().forEach((text, i) => {
        const width = widths[when.length - 1 - i];
        brush.text(text, end - width, TOP - 1, width, 11, { size: 14, bold: true, color: BLUE, align: 'right', pad: 0 });
        room && brush.line(end - width + 1, TOP + 8, end - width + room, TOP + 8, LINE, 0.2);
        end -= width;
      });
    },
  };
}
// 상호, 장소나 기계, 맡은 사람, 확인. 비어 있으면 손으로 적는다
function facts(p, { shop, list: { place, lead } }, flat) {
  const [big, label] = [{ size: 10.5 }, { ...HEAD, size: 9 }];
  const [one, two] = [
    [[flat ? 14 : 22, '상호', label], [flat ? 60 : 68, shop, big], [20, '장소·기계', label], [flat ? 68 : 74, place, big]],
    [[22, '맡은 사람', label], [flat ? 36 : 68, lead, big], [flat ? 14 : 20, '확인', label], [flat ? 39 : 74, '']],
  ];
  const look = { least: 8.4, frame: 'facts' };
  return flat ? [row(p, SIDE, [...one, ...two], look)] : [row(p, LEFT, one, look), row(p, LEFT, two, look)];
}
const heights = blocks => blocks.reduce((sum, { height }) => sum + height, 0);

// 표 아래의 작은 글 한 줄
function small(p, text, left, wide) {
  const words = writing(p, text, wide, { size: 8.5, color: SUB });
  return { height: words.height + 1.6, draw: (brush, y) => words.draw(brush, left, y + 1.6) };
}

// ---- 달력처럼: 점검할 것이 세로로, 날짜가 가로로
// 사람 이름은 좁은 칸에 세로로 적는다. 다섯 글자가 넘으면 첫 낱말만 적는다
function upright(who, width) {
  const [size, high] = [7.5, 2.8];
  const [all, first] = [who.replace(/\s/g, ''), who.trim().split(/\s/)[0]];
  const letters = [...([...all].length > 5 && [...first].length > 1 ? first : all)].slice(0, 5);
  return { height: letters.length * high, draw: (brush, x, y) => letters.forEach((letter, i) => brush.text(letter, x, y + i * high, width, high, { size, min: size, ...center, pad: 0, color: INK })) };
}
function grid(p, paper) {
  const { list, runs, span, blank } = paper;
  const plain = blank && !span; // 달을 정하지 않은 빈 표
  const days = plain ? Array.from({ length: 31 }, () => '') : daysOf(span);
  const items = blank ? alive(list) : itemsOf(list, runs);
  const wide = [7, 60, (BROAD - 67) / days.length];
  const cells = (no, name, list, style) => [[wide[0], no, { ...HEAD, size: 9, pad: 0.4 }], [wide[1], name, { size: 9.5, ...style }], ...list];
  const byDay = new Map(runs.map(run => [run.day, run]));
  const runs31 = days.map(day => (blank ? undefined : byDay.get(day)));

  const head = row(p, SIDE, cells('', '점검할 것', days.map((day, i) => [wide[2], plain ? `${i + 1}` : `${i + 1}\n${weekday(day)}`, { ...HEAD, size: 8, pad: 0.2, color: plain ? BLUE : tone(day) }]), HEAD), { least: 8.6, frame: 'grid', join: true });
  const least = clamp(5.8, 96 / items.length, 8.8);
  const body = items.map((item, i) => row(p, SIDE, cells(`${i + 1}`, nameText(item), runs31.map(run => marked(item, run?.marks[item.id], wide[2], 10))), { least, frame: 'grid', head }));
  const people = row(p, SIDE, cells('', '점검자', runs31.map(run => [wide[2], run ? upright(run.who, wide[2] - 0.4) : '', { pad: 0.2 }]), { ...HEAD, size: 9 }), { least: 13, frame: 'grid', head });
  const blocks = [...facts(p, paper, true), gap(3), head, ...body, people, small(p, `○ 이상 없음, × 이상 있음${items.some(isNumber) ? ', 숫자는 정한 범위를 벗어나면 × 와 같습니다' : ''}. 보지 않은 것은 빈칸으로 둡니다.`, SIDE, BROAD)];

  // 이상과 조치
  const cols = [16, 66, 149, 42];
  const line = (texts, style, look) => row(p, SIDE, texts.map((text, i) => [cols[i], text, { size: 9.5, ...i === 1 || i === 2 ? {} : center, ...style }]), { least: 7.4, frame: 'wrongs', ...look });
  const top = line(['날', '점검할 것', '어떤 이상이고 어떻게 했는지', '적은 사람'], { ...HEAD, size: 9 }, { least: 6.8, join: true });
  const wrongs = blank
    ? Array.from({ length: Math.max(0, Math.min(8, Math.floor((FLAT.h - FOOT - TOP - OPEN - heights(blocks) - 3 - top.height) / 7.4))) }, () => line(['', '', '', '']))
    : runs.flatMap((run) => {
      const day = `${parts(run.day)[2]}일`;
      return [
        ...problems(list, run).map(({ item, say }) => [`${item.name}${isNumber(item) ? ` ${markText(item, run.marks[item.id])}` : ''}`, say]),
        run.memo && ['남긴 말', run.memo],
        isLate(run) && ['늦게 적음', lateText(run)],
      ].filter(Boolean).map(([name, say]) => line([day, name, say, run.who], {}, { head: top }));
    });
  return { sheet: FLAT, left: SIDE, wide: BROAD, blocks: wrongs.length > (blank ? 1 : 0) ? [...blocks, gap(3), top, ...wrongs] : blocks };
}

// ---- 한 줄씩: 날짜, 시각, 점검자, 점검 결과, 비고
function lines(p, paper) {
  const { list, runs, span, blank } = paper;
  const items = blank ? alive(list) : itemsOf(list, runs);
  const flat = items.length > FEW;
  const [left, wide, sheet] = flat ? [SIDE, BROAD, FLAT] : [LEFT, WIDE, A4];
  const seldom = list.often === 'some';
  const cols = [seldom ? 26 : 17, 13, 20];
  const before = cols.reduce((sum, n) => sum + n, 0);
  const each = Math.min(24, (wide - before - (flat ? 52 : 38)) / items.length);
  const results = each * items.length;
  const note = wide - before - results;

  // 머리는 두 층이다. '점검 결과' 아래에 점검할 것들이 놓인다
  const label = { size: 9, bold: true, color: BLUE };
  const names = items.map(item => writing(p, item.name, each - 1, { size: 8.5, bold: true, color: BLUE, lines: 4, ...center }));
  const ranges = items.map((item) => { // 칸이 좁으면 '-30~' 와 '-18℃' 두 줄로 나눈다
    const text = rangeText(item);
    const cut = p.measure(text, 7.5) > each - 0.8 ? text.indexOf('~') + 1 || text.lastIndexOf(' ') : 0;
    const height = !text ? 0 : cut ? 6.4 : 3.4;
    return { height, draw: (brush, x, y) => text && brush.text(cut ? `${text.slice(0, cut)}\n${text.slice(cut).trim()}` : text, x, y, each - 0.6, height, { size: 7.5, min: 4, lines: 2, color: BLUE, ...center, pad: 0 }) };
  });
  const low = Math.max(7, ...names.map((words, i) => words.height + ranges[i].height + 1.6));
  const head = {
    height: 6 + low,
    frame: 'lines',
    join: true,
    draw(brush, y) {
      let x = left;
      const box = (width, text, top, height) => {
        brush.box(x, top, width, height, { fill: WASH, line: LINE });
        text && brush.text(text, x, top, width, height, { ...label, min: 7, ...center, pad: 0.5 });
      };
      ['날짜', '시각', '점검자'].forEach((text, i) => {
        box(cols[i], text, y, 6 + low);
        x += cols[i];
      });
      box(results, results > 74 ? '점검 결과 (○ 이상 없음, × 이상 있음)' : '점검 결과', y, 6);
      items.forEach((_, i) => {
        box(each, '', y + 6, low);
        const top = y + 6 + (low - names[i].height - ranges[i].height) / 2;
        names[i].draw(brush, x + 0.5, top);
        ranges[i].draw(brush, x + 0.3, top + names[i].height);
        x += each;
      });
      box(note, '비고', y, 6 + low);
    },
  };
  const line = (day, run, least) => row(p, left, [
    [cols[0], !day ? '' : seldom ? `${parts(day)[1]}월 ${parts(day)[2]}일 (${weekday(day)})` : day.length > 2 ? `${parts(day)[2]} (${weekday(day)})` : day, { size: 9, pad: 0.4, ...center, color: day.length > 2 ? tone(day) : INK }],
    [cols[1], run?.at ?? '', { size: 9, pad: 0.3, ...center }],
    [cols[2], run?.who ?? '', { size: 9, pad: 0.5, lines: 2, ...center }],
    ...items.map(item => marked(item, run?.marks[item.id], each, 11)),
    [note, run ? noteLines(list, run).join('\n') : '', { size: 8.5, pad: 1.2 }],
  ], { least, frame: 'lines', head });

  const start = [...facts(p, paper, flat), gap(3), head];
  const last = small(p, `○ 이상 없음, × 이상 있음${items.some(isNumber) ? ', 숫자는 정한 범위를 벗어나면 × 와 같습니다' : ''}. 보지 않은 것은 빈칸으로 두고, 이상이 있으면 어떻게 했는지 비고에 적습니다.`, left, wide);
  const room = sheet.h - FOOT - TOP - OPEN - heights(start) - last.height - 0.1; // 셈이 아주 조금 넘쳐 한 줄만 다음 쪽으로 가지 않게
  let rows;
  if (list.often === 'day') { // 하루 한 번이면 빠진 날도 한 줄을 차지한다
    const days = blank && !span ? Array.from({ length: 31 }, (_, i) => `${i + 1}`) : daysOf(span);
    const make = least => days.flatMap((day) => {
      const found = blank ? [] : runs.filter(run => run.day === day);
      return found.length ? found.map(run => line(day, run, least)) : [line(day, null, least)];
    });
    const tight = make(6.4); // 한 달이 한 장에 들어가면 남는 자리를 줄마다 나눈다. 비고가 길어서 넘치면 그대로 다음 쪽으로 간다
    const spare = room - heights(tight);
    rows = spare > 0 && !flat ? make(Math.min(8, 6.4 + spare / tight.length)) : flat ? make(7.4) : tight;
  }
  else {
    rows = blank ? Array.from({ length: Math.floor(room / 7.4) }, () => line('', null, 7.4)) : runs.map(run => line(run.day, run, 7.4));
  }
  return { sheet, left, wide, blocks: [...start, ...rows, last] };
}

// 점검표 한 벌. blank 면 빈 표이고, 그때 span 이 비어 있으면 달을 적지 않는다. months: 빈 표를 몇 달 치 이어 뽑을지
// 돌려주는 것은 { height, sheet, pages: [그리는 함수(붓), …] }
export function checkPaper(p, paper, months = 1) {
  const { list, runs = [], span, blank, shop, foot } = paper;
  const one = (at) => {
    const now = { ...paper, runs, span: at };
    const look = blank ? list.look : lookOf(list, runs);
    const { blocks, ...sheet } = (look === 'grid' ? grid : lines)(p, now);
    return bind(blocks, { ...sheet, foot, path: '/phone/checklist', name: [list.name, list.place, at && spanText(at), shop].filter(Boolean).join(', '), open: titled(p, list, at, sheet.left, sheet.wide) });
  };
  const all = Array.from({ length: span ? months : 1 }, (_, i) => one(span && moveSpan(span, i)));
  return { ...all[0], pages: all.flatMap(({ pages }) => pages) };
}
