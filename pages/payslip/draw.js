// 임금명세서 한 사람 것을 종이에 그린다. 적는 것은 법에 나온 여섯 가지(근로기준법 시행령 제27조의2)와 실지급액이다
import { full } from '../phone/core/day.js';
import { comma } from '../phone/core/money.js';
import { A4 } from '../phone/core/paper.js';

const [INK, SUB, LINE, DEEP, WASH, PALE] = ['#1F2933', '#55627A', '#9DB1CF', '#1B4C9E', '#EAF0FA', '#8A96A8'];
const [LEFT, WIDE] = [15, 180];
const HALF = WIDE / 2;
const TITLE = '임금명세서';
export const SHEET = { top: 13, height: 270 }; // 종이 한 장을 다 쓸 때
export const TWICE = [{ top: 7, height: 136 }, { top: 155.5, height: 136 }]; // 한 장에 두 사람을 담을 때

const nbsp = text => String(text).replace(/ /g, '\u00A0');
const minus = n => (n < 0 ? `-${comma(-n)}` : comma(n)); // 돌려준 돈
// '2026년 12월분', '2026년 12월 상여'
export const forMonth = ({ month, kind }) => month ? `${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월${kind ? ` ${kind}` : '분'}` : kind || '';

// 계산방법 표. 긴 글은 두 줄로 적고 그 줄만 높인다
const WAYS = [44, 102, 34]; // 항목, 계산방법, 금액
const PT = 25.4 / 72;
function wayLine(p, way, row) {
  if (p.measure(way, Math.min(9, row * 1.5)) <= WAYS[1] - 4.8) {
    return { high: row, look: {} };
  }
  const size = row > 6 ? 9 : 7.5;
  return { high: Math.max(row, size * PT * 2.3 + 1.6), look: { size, lines: 2, lead: 1.15 } };
}
const waysHigh = (p, one, row) => one.ways.reduce((sum, [, way]) => sum + wayLine(p, way, row).high, 0);

// 줄의 높이. 종이가 남으면 넉넉히, 모자라면 줄인다. 그래도 모자라면 계산방법을 다음 쪽으로 넘긴다
function sizes(p, one, height) {
  const facts = Math.ceil(one.facts.length / 2);
  const lines = Math.max(3, one.earn.length, one.cut.length);
  const work = one.work.length ? Math.max(1, wrapped(p, one.work.map(nbsp).join(' · '), WIDE - 34, 9.5)) : 0;
  const note = one.note ? Math.min(6, wrapped(p, one.note, WIDE - 8, 9)) : 0;
  const over = one.ways.length > 0 ? 6 : 0; // 계산방법이 다음 쪽에 있다는 말
  const need = (row, tight, ways) => 23 - tight * 5 + 8 + facts * (8.4 - tight * 2) + 3 + 7.4 - tight + lines * row + 8.6 - tight + 12.5 - tight * 2
    + (work ? 3 - tight + 3 + work * 4.8 : 0) + (ways ? 4 - tight * 1.5 + 7 - tight + waysHigh(p, one, Math.min(row, 7.6)) : 0) + (note ? 3 + note * 4.6 + 3 : 0) + 6;
  for (const [row, tight] of [[8.6, 0], [8, 0], [7.4, 0.3], [6.8, 0.6], [6.2, 1], [5.6, 1], [5, 1], [4.4, 1]]) {
    if (need(row, tight, one.ways.length) <= height) {
      return { row, tight, together: true, work, note };
    }
  }
  const row = [7.4, 6.2, 5.2, 4.4, 3.8].find(x => need(x, 1, 0) + over <= height) ?? 3.8;
  return { row, tight: 1, together: false, work, note };
}
function wrapped(p, text, w, size) {
  return p.fit(text, w, { size, lines: 99, min: size }).lines.length;
}

// p: 붓(phone/core/paper.js), one: { called 서류 이름(없으면 임금명세서), month, kind, payday, firm, facts: [[이름표, 글]], earn, cut: [[이름, 돈]], gross, cuts, net, work: ['근무일수 22일'], ways: [[이름, 셈, 돈]], note, foot, example }
export function slip(p, one, { top, height } = SHEET) {
  const { row, tight, together, work, note } = sizes(p, one, height);
  const RIGHT = LEFT + WIDE;
  const text = (str, x, y, w, h, look) => str !== '' && str !== undefined && p.text(str, x, y, w, h, { size: 10, color: INK, pad: 2.4, ...look });
  const across = (y, thick = 0.2, color = LINE) => p.line(LEFT, y, RIGHT, y, color, thick);
  const down = (x, y, h, color = LINE) => p.line(x, y, x, y + h, color);
  const small = Math.min(10.5, row * 1.5);
  let y = top;

  // ---- 제목, 회사, 지급일
  text([...(one.called ?? TITLE).replace(/ /g, '')].join(' '), LEFT, y, WIDE, 13 - tight * 3, { size: 20 - tight * 3, bold: true, align: 'center' });
  y += 13 - tight * 3;
  text(forMonth(one), LEFT, y, WIDE, 7, { size: 12, align: 'center', color: DEEP, bold: true });
  y += 10 - tight * 2;
  text(one.firm, LEFT, y, 108, 7, { size: 12, bold: true, pad: 0.6, min: 8 });
  one.payday && text(`지급일 ${full(one.payday)}`, LEFT + 108, y, WIDE - 108, 7, { size: 10.5, align: 'right', pad: 0.6 });
  y += 8;

  // ---- 누구의 것인지
  const h = 8.4 - tight * 2;
  const pairs = one.facts;
  const first = y;
  for (let i = 0; i < pairs.length; i += 2) {
    pairs.slice(i, i + 2).forEach(([label, value], k) => {
      const x = LEFT + k * HALF;
      const w = i + 1 === pairs.length ? WIDE : HALF;
      p.box(x, y, 26, h, { fill: WASH });
      text(label, x, y, 26, h, { size: 9.5, color: SUB, align: 'center' });
      text(value, x + 26, y, w - 26, h, label === '성명' ? { size: 12, bold: true, min: 7.5 } : { size: 10.5, min: 7 });
    });
    y += h;
    across(y);
  }
  across(first, 0.5, DEEP);
  y += 3;

  // ---- 지급과 공제
  const head = 7.4 - tight;
  const lines = Math.max(3, one.earn.length, one.cut.length);
  p.box(LEFT, y, WIDE, head, { fill: WASH });
  across(y, 0.5, DEEP);
  text('지급', LEFT, y, HALF, head, { size: 10, bold: true, align: 'center', color: DEEP });
  text('공제', LEFT + HALF, y, HALF, head, { size: 10, bold: true, align: 'center', color: DEEP });
  const from = y;
  y += head;
  across(y);
  for (let i = 0; i < lines; i++) {
    [one.earn[i], one.cut[i]].forEach((item, k) => {
      const x = LEFT + k * HALF;
      if (item) {
        text(item[0], x, y, HALF - 32, row, { size: small, min: 6 });
        text(minus(item[1]), x + HALF - 34, y, 34, row, { size: small, align: 'right', min: 7 });
      }
    });
    y += row;
    across(y, 0.12);
  }
  const sum = 8.6 - tight;
  p.box(LEFT, y, WIDE, sum, { fill: '#F6F8FC' });
  across(y);
  [['지급액 계', one.gross], ['공제액 계', one.cuts]].forEach(([label, n], k) => {
    text(label, LEFT + k * HALF, y, 40, sum, { size: 10.5, bold: true });
    text(minus(n), LEFT + k * HALF + 40, y, HALF - 40, sum, { size: 11.5, bold: true, align: 'right' });
  });
  y += sum;
  across(y);
  down(LEFT + HALF, from, y - from);
  const net = 12.5 - tight * 2;
  p.box(LEFT, y, WIDE, net, { fill: WASH });
  text('실지급액', LEFT, y, 50, net, { size: 12, bold: true });
  text(`${minus(one.net)}원`, LEFT + 50, y, WIDE - 50, net, { size: 17 - tight * 2, bold: true, align: 'right', color: DEEP });
  y += net;
  across(y, 0.5, DEEP);

  // ---- 일한 날과 시간
  if (work) {
    y += 3 - tight;
    const high = 3 + work * 4.8;
    text('일한 날과 시간', LEFT, y, 30, high, { size: 9.5, color: SUB, pad: 0.6 });
    text(one.work.map(nbsp).join(' · '), LEFT + 30, y, WIDE - 30, high, { size: 9.5, lines: work, pad: 1 });
    y += high;
    across(y, 0.12);
  }
  // ---- 계산방법
  if (one.ways.length && together) {
    y = ways(p, one, y + 4 - tight * 1.5, Math.min(row, 7.6), tight);
  }
  if (note) {
    y += 3;
    text(one.note, LEFT, y, WIDE, note * 4.6 + 3, { size: 9, lines: note, pad: 1, color: SUB, lead: 1.35 });
    y += note * 4.6 + 3;
  }
  !together && one.ways.length > 0 && text('계산방법은 다음 쪽에 있습니다.', LEFT, y + 1, WIDE, 5, { size: 9, color: SUB, pad: 0.6 });
  const end = top + height - 5;
  one.example && text('이름과 금액은 모두 예시입니다.', LEFT, end, WIDE, 5, { size: 8.5, bold: true, color: SUB, align: 'center' });
  one.foot && y <= end && text('too-liz.com에서 만든 서류입니다', LEFT, end, 70, 5, { size: 7.5, pad: 0.6, color: PALE, link: `https://too-liz.com${one.foot === true ? '/excel/payslips' : one.foot}` });
}

function ways(p, one, top, row, tight) {
  const cols = WAYS;
  const spot = [LEFT, LEFT + cols[0], LEFT + cols[0] + cols[1]];
  const head = 7 - tight;
  const text = (str, i, y, h, look) => str !== '' && p.text(str, spot[i], y, cols[i], h, { size: Math.min(10, row * 1.5), color: INK, pad: 2.4, ...look });
  let y = top;
  p.box(LEFT, y, WIDE, head, { fill: WASH });
  p.line(LEFT, y, LEFT + WIDE, y, DEEP, 0.4);
  ['항목', '계산방법', '금액'].forEach((x, i) => text(x, i, y, head, { size: 9.5, bold: true, color: DEEP, align: 'center' }));
  y += head;
  one.ways.forEach(([label, way, n]) => {
    const { high, look } = wayLine(p, way, row);
    p.line(LEFT, y, LEFT + WIDE, y, LINE, 0.12);
    text(label, 0, y, high, { min: 6 });
    text(way, 1, y, high, { min: 6, ...look });
    text(minus(n), 2, y, high, { align: 'right' });
    y += high;
  });
  p.line(LEFT, y, LEFT + WIDE, y, LINE, 0.2);
  return y;
}

// 한 사람 것이 몇 쪽인지에 따라 쪽마다 그리는 함수들
export function pagesOf(p, one) {
  if (!one.ways.length || sizes(p, one, SHEET.height).together) {
    return [() => slip(p, one)];
  }
  return [() => slip(p, one), () => {
    p.text(`${forMonth(one)} ${one.called ?? TITLE} 계산방법`.trim(), LEFT, SHEET.top, WIDE, 10, { size: 14, bold: true, color: INK, pad: 0.6 });
    p.text([one.firm, one.facts[0][1]].filter(Boolean).join(' · '), LEFT, SHEET.top + 10, WIDE, 7, { size: 11, color: INK, pad: 0.6 });
    const room = SHEET.height - 32;
    ways(p, one, SHEET.top + 20, [8, 7, 6, 5.2, 4.4, 3.8].find(row => waysHigh(p, one, row) <= room) ?? 3.4, 0);
  }];
}
// 한 장에 두 사람을 담을 수 있는지
export function isShort(p, one) {
  const { row, together } = sizes(p, one, TWICE[0].height);
  return together && row >= 5;
}
export function pairOf(p, two) {
  return () => {
    two.forEach((one, i) => slip(p, one, TWICE[i]));
    for (let x = 6; x < A4.w - 6; x += 4) { // 자르는 줄
      p.line(x, A4.h / 2, x + 2, A4.h / 2, '#B9C4D6', 0.15);
    }
  };
}
