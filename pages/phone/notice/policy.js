// CCTV 운영·관리 방침을 A4 한 장에 그린다. 적을 말은 model.js 의 clausesOf 가 정한다
import { full } from '../core/day.js';
import { A4 } from '../core/paper.js';
import { clausesOf, opening, titleOf } from './model.js';

const [INK, SUB, LINE, HEAD, BLUE] = ['#1B1B1F', '#5F5F6B', '#9DB2D6', '#EAF0FA', '#1B4C9E'];
const [LEFT, WIDE] = [17, A4.w - 34]; // 표의 왼쪽과 너비(mm)
const [NAME, PAD] = [44, 4]; // 제목 칸의 너비, 내용 칸의 양옆 빈틈
const [TOP, BOTTOM] = [50, 262]; // 표가 들어갈 자리의 위와 아래
const LEAD = 1.55; // 줄 사이
const high = size => size * LEAD * 25.4 / 72; // 글자 크기(pt)로 한 줄의 높이(mm)를 낸다

export function policyPage(p, note, { shop, foot }) {
  const rows = (str, w, size, bold = false) => p.fit(str, w, { size, bold, lines: 99 }).lines;
  const clauses = clausesOf(note);
  // 한 장에 다 들어가는 가장 큰 글자로 놓는다. 남는 자리는 줄마다 나누어 갖는다
  const lay = size => clauses.map(([name, lines], i) => {
    const names = rows(`${i + 1}. ${name}`, NAME - PAD * 2, size, true);
    const body = lines.flatMap(line => rows(line, WIDE - NAME - PAD * 2, size));
    return { names, body, h: Math.max(names.length, body.length) * high(size) + 3.4 };
  });
  const tall = list => list.reduce((sum, { h }) => sum + h, 0);
  let size = 11;
  while (size > 6 && tall(lay(size)) > BOTTOM - TOP) {
    size -= 0.25;
  }
  const list = lay(size);
  const more = Math.min(3, Math.max(0, (BOTTOM - TOP - tall(list)) / list.length));

  p.text(titleOf(note), LEFT, 15, WIDE, 12, { size: 20, bold: true, align: 'center', color: INK, pad: 0 });
  rows(opening(shop), WIDE, 10.5).forEach((row, i) => p.text(row, LEFT, 32 + i * high(10.5), WIDE, high(10.5), { size: 10.5, color: INK, pad: 0 }));

  let y = TOP;
  for (const { names, body, h: own } of list) {
    const h = own + more;
    const put = (lines, x, w, style) => lines.forEach((row, i) => p.text(row, x, y + h / 2 + (i - lines.length / 2) * high(size), w, high(size), { size, pad: 0, ...style }));
    p.box(LEFT, y, WIDE, h, { line: LINE, thick: 0.25 });
    p.box(LEFT, y, NAME, h, { fill: HEAD, line: LINE, thick: 0.25 });
    put(names, LEFT + PAD, NAME - PAD * 2, { bold: true, color: BLUE });
    put(body, LEFT + NAME + PAD, WIDE - NAME - PAD * 2, { color: INK });
    y += h;
  }
  p.text(full(note.from), LEFT, y + 4, WIDE, 7, { size: 11, align: 'center', color: INK });
  p.text(shop, LEFT, y + 11, WIDE, 9, { size: 15, bold: true, align: 'center', color: INK });
  if (foot) {
    p.text('CCTV 방침 만들기 too-liz.com', LEFT, 287, WIDE, 5, { size: 7.5, align: 'right', color: SUB, pad: 0, link: 'https://too-liz.com/phone/shop-notice' });
  }
}
