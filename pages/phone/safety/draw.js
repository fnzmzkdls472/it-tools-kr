// A4 서류 넷: 작업 전 안전회의 일지, 한 달 기록, 사람마다 모인 시간, 위험성평가표(눕힌 A4)
// 적을 것은 종이 양식(scripts/blank-safety.mjs)과 같다. 돌려주는 것은 { height, pages: [그리는 함수(붓), …] } 이고 늘 A4 로만 나눈다
import { full } from '../core/day.js';
import { drawSign, unpack } from '../core/ink.js';
import { marks } from '../core/marks.js';
import { A4 } from '../core/paper.js';
import { BLUE, INK, LINE, RED, SUB, YELLOW, step, writing } from '../core/stack.js';
import { HEAD, flow, gap, paint, row } from '../core/table.js';
import { CHECKS, GRADES, KINDS, WAYS, dayText, gradeText, halfText, headText, hoursOf, meanings, meetsOf, minutes, monthsOf, spanText, sumOf, timeText } from './model.js';

const HOME = 'https://too-liz.com';
const [LEFT, TOP] = [13, 12];
const WIDE = A4.w - LEFT * 2;
const FOOT = 17; // 맨 아래에서 이만큼은 쪽 번호 자리다
const FLAT = { w: A4.h, h: A4.w }; // 눕힌 A4
const [SIDE, BROAD] = [12, FLAT.w - 24];

// 쪽마다 머리와 쪽 번호를 얹는다. open: 첫 쪽의 제목 { height, draw(붓) }, name: 다음 쪽의 머리에 적을 말, path: 작은 글씨를 누르면 열릴 곳
// photo(번호): 사진을 여는 약속. 사진이 든 쪽은 그릴 때 연다
function bind(blocks, { sheet = A4, left = LEFT, wide = WIDE, open, name, site, path, photo }) {
  const pages = flow(blocks, page => TOP + (page ? 8 : open.height), sheet.h - FOOT);
  return {
    height: Number.POSITIVE_INFINITY,
    sheet,
    pages: pages.map((list, number) => async (brush) => {
      const ids = list.flatMap(({ photos = [] }) => photos);
      const found = new Map(await Promise.all(ids.map(async id => [id, await photo(id)])));
      number ? brush.text(name, left, TOP - 1, wide - 20, 6, { size: 9, color: SUB, pad: 0 }) : open.draw(brush);
      paint(brush, list, left, wide, found);
      const at = sheet.h - 12;
      pages.length > 1 && brush.text(`${number + 1} / ${pages.length}`, left, at, wide, 5, { size: 9, color: SUB, align: 'center', pad: 0 });
      site.foot && brush.text('too-liz.com에서 만든 서류입니다', left, at, wide, 5, { size: 8.5, color: SUB, align: 'right', pad: 0, link: HOME + path });
    }),
  };
}

const big = { size: 10.5 };
const center = { align: 'center' };
const none = { height: 0, draw() {} };

// ---- 작업 전 안전회의 일지 하루치. photo(번호): 사진을 여는 약속. 이 휴대폰에 없으면 null
export function meetPaper(p, meet, site, photo) {
  const blocks = [];
  const line = (cells, more) => blocks.push(row(p, LEFT, cells, more));
  const facts = { least: 8.6, frame: 'facts' };
  line([[24, '사업장', HEAD], [70, site.name, big], [24, '날짜', HEAD], [66, `${full(meet.day).slice(0, 5)} ${dayText(meet.day)}`, big]], facts);
  line([[24, '장소', HEAD], [70, meet.place, big], [24, '시각', HEAD], [66, spanText(meet), big]], facts);
  line([[24, '진행한 사람', HEAD], [70, meet.lead, big], [24, '모인 사람', HEAD], [66, headText(meet), big]], facts);
  line([[24, '오늘 할 일', HEAD], [160, meet.work, { size: 11, bold: true }]], { ...facts, least: 10 });

  if (meet.risks.length) {
    blocks.push(gap(4));
    const head = row(p, LEFT, [[9, '', HEAD], [75, '오늘 조심할 것', HEAD], [100, '이렇게 합니다', HEAD]], { least: 7, frame: 'risks', join: true });
    blocks.push(head);
    meet.risks.forEach(({ what, how }, i) => line([[9, `${i + 1}`, HEAD], [75, what, big], [100, how, big]], { least: 9, frame: 'risks', head }));
  }
  blocks.push(gap(4));
  line([[24, '함께 확인', HEAD], [160, marks(p, Object.entries(CHECKS).map(([key, text]) => [text, meet.checks.includes(key)]), 156, 9.5)]], { frame: 'checks' });
  meet.talk && line([[24, '나온 의견과 고친 것', HEAD], [160, meet.talk, big]], { frame: 'checks' });

  // 이름과 서명은 한 줄에 네 사람씩
  if (meet.people.length) {
    blocks.push(gap(4));
    const head = row(p, LEFT, [0, 1, 2, 3].flatMap(() => [[22, '이름', { ...HEAD, size: 9 }], [24, '서명', { ...HEAD, size: 9 }]]), { least: 6, frame: 'people', join: true });
    blocks.push(head);
    for (let i = 0; i < meet.people.length; i += 4) {
      line([0, 1, 2, 3].flatMap((at) => {
        const { name = '', here = true, ink } = meet.people[i + at] ?? {};
        return [[22, name, { size: 10, pad: 1, ...center, color: here ? INK : SUB }], [24, ink && here ? { height: 9, draw: (brush, x, y) => drawSign(brush, unpack(ink), [x, y, 21.4, 9]) } : here ? '' : '빠짐', { size: 9, color: SUB, pad: 1.3, ...center }]];
      }), { least: 11, frame: 'people', head });
    }
  }
  for (let i = 0; i < meet.photos.length; i += 2) { // 사진은 두 장씩
    const two = meet.photos.slice(i, i + 2);
    blocks.push(gap(4), {
      height: 64,
      photos: two,
      draw: (brush, y, found) => two.forEach((id, at) => {
        const [x, picture] = [LEFT + at * 94, found.get(id)];
        brush.box(x, y, 90, 64, { line: LINE });
        picture ? brush.image(picture, x + 0.5, y + 0.5, 89, 63) : brush.text('사진이 이 휴대폰에 없습니다', x, y, 90, 64, { size: 9, color: SUB, ...center });
      }),
    });
  }
  if (meet.fixed) { // 서명한 뒤에 내용을 고쳤으면 언제인지 종이에 남긴다
    const words = writing(p, `서명을 받은 뒤 ${full(meet.fixed)}에 내용을 고쳤습니다.`, WIDE, { size: 9, color: SUB });
    blocks.push(gap(2), { height: words.height, draw: (brush, y) => words.draw(brush, LEFT, y) });
  }
  return bind(blocks, {
    site,
    photo,
    path: '/phone/tbm-log',
    name: ['작업 전 안전회의 일지', full(meet.day), site.name].filter(Boolean).join(', '),
    open: {
      height: 16,
      draw(brush) {
        const title = '작업 전 안전회의 일지';
        const [wide, more] = [p.measure(title, 21, true), p.measure('TBM', 12, true) + 3];
        const x = LEFT + (WIDE - wide - more) / 2;
        brush.text(title, x, TOP, wide + 1, 11, { size: 21, bold: true, color: INK, pad: 0 });
        brush.text('TBM', x + wide + 3, TOP + 1.6, more + 1, 11, { size: 12, bold: true, color: BLUE, pad: 0 });
      },
    },
  });
}

// 왼쪽에 제목, 오른쪽에 언제의 것인지와 사업장
function titled(title, when, site) {
  return {
    height: 16,
    draw(brush) {
      brush.text(title, LEFT, TOP, 112, 11, { size: 18, min: 12, bold: true, color: INK, pad: 0 });
      brush.text(when, LEFT + 112, TOP, WIDE - 112, site.name ? 6 : 11, { size: 12, bold: true, color: BLUE, align: 'right', pad: 0 });
      site.name && brush.text(site.name, LEFT + 112, TOP + 6, WIDE - 112, 5, { size: 9.5, color: SUB, align: 'right', pad: 0 });
    },
  };
}

// ---- 한 달 기록. 하루하루의 서명은 일지에 있다
export function monthPaper(p, data, month) {
  const { site } = data;
  const meets = meetsOf(data, month);
  const [y, m] = month.split('-').map(Number);
  const cols = [15, 26, 14, 14, 10, 24, 19, 62];
  const cells = list => list.map((cell, i) => [cols[i], ...[cell].flat()]);
  const head = row(p, LEFT, cells(['날', '장소', '시작', '끝', '분', '진행한 사람', '모인 사람', '할 일과 조심할 것'].map(name => [name, { ...HEAD, size: 9 }])), { least: 7.6, frame: 'month', join: true });
  const small = { size: 9, pad: 1.2 };
  const rows = meets.map((meet) => {
    const day = dayText(meet.day).split(' ');
    const risks = meet.risks.map(({ what }) => what).join(', ');
    const [work, more] = [writing(p, meet.work, 59.6, { ...small, bold: true, lines: 2 }), risks ? writing(p, risks, 59.6, { ...small, size: 8.5, color: SUB, lines: 3 }) : none];
    return row(p, LEFT, cells([
      [`${day[1]} (${day[2][0]})`, { ...small, ...center }],
      [meet.place, small],
      [meet.from, { ...small, ...center }],
      [meet.to, { ...small, ...center }],
      [`${minutes(meet)}`, { ...small, ...center }],
      [meet.lead, { ...small, ...center }],
      [`${meet.people.filter(({ here }) => here).length} / ${meet.people.length}`, { ...small, ...center }],
      [{
        height: work.height + more.height,
        draw(brush, x, y) {
          work.draw(brush, x, y);
          more.draw(brush, x, y + work.height);
        },
      }, small],
    ]), { least: 7.6, frame: 'month', head });
  });
  const sum = row(p, LEFT, [[41, '한 달 합계', HEAD], [WIDE - 41, `${meets.length}번 모여 ${timeText(sumOf(meets))}`, { size: 11, bold: true, color: BLUE }]], { least: 9, frame: 'month', head });
  return bind([head, ...rows, sum], { site, path: '/phone/tbm-log', name: `작업 전 안전회의 기록, ${y}년 ${m}월`, open: titled('작업 전 안전회의 한 달 기록', `${y}년 ${m}월`, site) });
}

// ---- 사람마다 모인 시간. 빠진 회의의 시간은 넣지 않는다
export function hoursPaper(p, data, half) {
  const { site } = data;
  const cols = [9, 37, 16, 16, 16, 16, 16, 16, 18, 24];
  const cells = (list, style) => list.map((text, i) => [cols[i], text, { size: 9.5, ...center, ...i === 1 && { align: 'left' }, ...style }]);
  const head = row(p, LEFT, cells(['', '이름', ...monthsOf(half).map(m => `${m}월`), '모인 횟수', '모두'], HEAD), { least: 7.6, frame: 'hours', join: true });
  const rows = hoursOf(data, half).map(({ name, count, missed, months, total }, i) => row(p, LEFT, [
    ...cells([`${i + 1}`, name, ...months.map(n => (n ? `${n}분` : ''))]),
    [18, `${count}번${missed ? `\n빠짐 ${missed}` : ''}`, { size: 9, pad: 0.6, ...center }],
    [24, timeText(total), { size: 10, bold: true, color: BLUE, pad: 0.6, ...center }],
  ], { least: 9, frame: 'hours', head }));
  const words = writing(p, '작업 전 안전회의에 온 시간만 더했습니다. 빠진 회의의 시간은 넣지 않았습니다. 날마다 적은 일지에 진행한 사람과 시각, 서명이 있습니다.', WIDE, { size: 8.5, color: SUB });
  return bind([head, ...rows, gap(2), { height: words.height, draw: (brush, y) => words.draw(brush, LEFT, y) }], { site, path: '/phone/tbm-log', name: `사람마다 모인 시간, ${halfText(half)}`, open: titled('작업 전 안전회의에 모인 시간', halfText(half), site) });
}

// ---- 위험성평가표. 눕힌 A4 에 위험 하나를 한 줄로 적는다
const short = day => day.slice(2).replaceAll('-', '.');
const TONE = { high: { fill: '#FBE3E1', color: RED }, mid: { fill: YELLOW }, low: {} };
export function riskPaper(p, sheet, site) {
  const blocks = [];
  const line = (cells, more) => blocks.push(row(p, SIDE, cells, more));
  const ways = (list, on, width) => marks(p, Object.entries(list).map(([key, text]) => [text, on(key)]), width, 9.5);
  const facts = { least: 8.4, frame: 'facts' };
  line([[24, '작업(공정)', HEAD], [70, sheet.title, { ...big, bold: true }], [22, '평가한 날', HEAD], [44, sheet.day && full(sheet.day), big], [18, '종류', HEAD], [95, ways(KINDS, key => key === sheet.kind, 91)]], facts);
  line([[24, '함께한 사람', HEAD], [136, sheet.with, big], [18, '담당자', HEAD], [95, sheet.lead, big]], facts);
  line([[24, '알린 날', HEAD], [70, sheet.told && full(sheet.told), big], [22, '알린 방법', HEAD], [157, ways(WAYS, key => sheet.ways.includes(key), 153)]], facts);
  blocks.push(gap(3.4));

  const cols = [9, 30, 54, 44, 15, 53, 19, 17, 17, 15];
  const names = ['', '작업', '위험 요인', '지금 하고 있는 조치', '위험성', '줄일 대책', '맡은 사람', '언제까지', '끝낸 날', '고친 뒤'];
  const head = row(p, SIDE, names.map((name, i) => [cols[i], name, { ...HEAD, size: 9, pad: 0.6 }]), { least: 8, frame: 'items', join: true });
  blocks.push(head);
  const grade = key => [gradeText(key), { size: 12, bold: true, pad: 0.6, ...center, ...TONE[key] }];
  sheet.items.forEach((item, i) => line([
    [`${i + 1}`, HEAD],
    [item.work],
    [item.risk, { bold: true }],
    [item.now],
    grade(item.grade),
    [item.plan],
    [item.who, { size: 9, pad: 0.8, ...center }],
    ...[item.due, item.done].map(day => [day && short(day), { size: 9, pad: 0.6, ...center }]),
    grade(item.after),
  ].map((cell, at) => [cols[at], ...cell]), { least: 9.6, frame: 'items', head }));
  blocks.push(gap(3.4));
  const mean = meanings(site);
  const third = (BROAD - 30) / 3;
  line([[30, '위험성을 나누는 기준', { ...HEAD, size: 9 }], ...Object.keys(GRADES).map((key) => {
    const words = writing(p, mean[key], third - 13, { size: 9 });
    return [third, {
      height: words.height,
      draw(brush, x, y) {
        brush.text(gradeText(key), x, y, 7, step(9), { size: 10, bold: true, color: TONE[key].color ?? INK, pad: 0 });
        words.draw(brush, x + 7, y);
      },
    }];
  })], { least: 8 });
  return bind(blocks, {
    sheet: FLAT,
    left: SIDE,
    wide: BROAD,
    site,
    path: '/phone/risk-assessment',
    name: ['위험성평가표', sheet.title, sheet.day && full(sheet.day)].filter(Boolean).join(', '),
    open: {
      height: 14.5,
      draw(brush) {
        brush.text('위험성평가표', SIDE, TOP - 1, BROAD, 11, { size: 21, bold: true, color: INK, ...center, pad: 0 });
        site.name && brush.text(site.name, SIDE + BROAD - 90, TOP + 1, 90, 9, { size: 11, bold: true, color: INK, align: 'right', pad: 0 });
      },
    },
  });
}
