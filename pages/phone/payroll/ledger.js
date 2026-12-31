// 한 달 급여대장. 눕힌 A4 에 한 분을 한 줄로 적는다. 그달에 없는 항목은 칸을 만들지 않는다
import { full } from '../core/day.js';
import { comma } from '../core/money.js';
import { BROAD, FLAT, SIDE, bind } from '../core/bind.js';
import { BLUE, INK, LINE, SUB, WASH } from '../core/stack.js';
import { HEAD, gap, row } from '../core/table.js';
import { timeText } from '../../wage/month.js';
import { againOf, monthOf as monthText, won } from '../../wage/words.js';
import { LINES, monthOf } from './model.js';

const total = list => list.reduce((a, b) => a + b, 0);
const signed = n => (n < 0 ? `-${comma(-n)}` : comma(n));
const [PLUS, MINUS] = ['그 밖에 준 돈', '그 밖에 뺀 돈'].map(name => name.replace(/ (?=밖|돈)/g, '\u00A0')); // 좁으면 '그 밖에' 다음에서 줄을 바꾼다

// 표의 칸들과 줄들. 엑셀 파일(table.js)도 이것으로 만든다
// earn, cut: 그달에 한 분이라도 있는 항목 [[열쇠, 이름]], rows: [{ person, now, won: { 열쇠: 금액 } }]
export function gridOf(data, month) {
  const all = monthOf(data, month);
  const rows = all.rows.map(({ person, now }) => ({
    person,
    now,
    won: {
      ...Object.fromEntries(now.items.map(x => [x.key, x.won])),
      meal: now.meal,
      plus: total(now.plus.map(x => x.won)),
      ...Object.fromEntries(Object.keys(LINES).map(key => [key, now.out[key]])),
      again: againOf(now)?.tax,
      againLocal: againOf(now)?.local,
      minus: total(now.minus.map(x => x.won)),
    },
  }));
  const some = list => list.filter(([key]) => key === 'base' || rows.some(x => x.won[key]));
  const plain = rows.every(({ now }) => now.way === 'hour');
  return {
    all,
    rows,
    earn: some([['base', plain ? '기본급' : '기본급 (월급)'], ['rest', '주휴수당'], ['paid', '유급휴일 연차'], ['over', '연장수당'], ['more', '추가근무 수당'], ['night', '야간수당'], ['red', '휴일수당'], ['meal', '식대'], ['plus', PLUS]]),
    cut: some([...Object.entries(LINES), ['again', '연말정산 소득세'], ['againLocal', '연말정산 지방소득세'], ['minus', MINUS]]),
  };
}

// 소득 종류마다 더한 표에는 달마다 떼는 세금만 있다. 연말정산을 넣었으면 그 말을 적는다
export function againText(rows) {
  const some = rows.filter(({ now }) => againOf(now)?.sum).map(({ person, now }) => ({ name: person.name || '이름 없음', sum: againOf(now).sum }));
  const who = some.length > 2 ? `${some[0].name} 외 ${some.length - 1}명, 모두 ${won(total(some.map(x => x.sum)))}` : some.map(x => `${x.name} ${won(x.sum)}`).join(', ');
  return who && `소득 종류마다 더한 소득세와 지방소득세에는 연말정산으로 돌려주거나 더 뗀 세금(${who})을 넣지 않았습니다.`;
}

// 이름 아래의 작은 글: 일한 날과 시간
export const workText = ({ way, sums }) => (way === 'sum' ? '' : sums.work ? `${sums.days}일, ${timeText(sums.work)}` : '일한 날 없음');

const NAME = 35;
const TITLES = 13; // 표의 머리 두 줄
const GROUP = 5;

// p 는 글자 너비를 재는 데만 쓴다. when: 만든 날
export function ledger(p, data, month, when) {
  const { all, rows, earn, cut } = gridOf(data, month);
  const cols = [
    ...earn.map(([key, name]) => ({ name, of: x => x.won[key] ?? 0 })),
    { name: '지급액 계', of: x => x.now.gross, bold: true },
    ...cut.map(([key, name]) => ({ name, of: x => x.won[key] ?? 0 })),
    { name: '공제액 계', of: x => x.now.gross - x.now.net, bold: true },
    { name: '실지급액', of: x => x.now.net, bold: true, color: BLUE },
  ].map(col => ({ ...col, sum: total(rows.map(col.of)) }));

  // 칸의 너비는 가장 긴 금액에 맞춘다. 다 들어가지 않으면 표의 금액을 모두 똑같이 줄이고, 머리의 글씨도 함께 줄인다
  const room = BROAD - NAME;
  const headSize = size => Math.min(8.5, Math.max(6, size - 1));
  const need = size => cols.map(({ name, of, sum }) => Math.max(...name.split(' ').map(word => p.measure(word, headSize(size), true) + 2), ...[sum, ...rows.map(of)].map(n => p.measure(signed(n), size, true) + 3)));
  let size = 10;
  while (size > 6 && total(need(size)) > room) {
    size -= 0.25;
  }
  const least = need(size);
  const spare = Math.max(0, room - total(least)) / cols.length;
  const shrink = Math.min(1, room / total(least));
  let at = SIDE + NAME;
  least.forEach((w, i) => {
    Object.assign(cols[i], { x: at, w: (w + spare) * shrink });
    at += cols[i].w;
  });
  const [mid, end] = [earn.length + 1, cols.length - 1];

  const head = {
    height: TITLES,
    frame: 'pay',
    draw(brush, y) {
      const style = { size: 8.5, min: 5, bold: true, color: BLUE, align: 'center', pad: 0.6, lines: 2, lead: 1.15 };
      brush.box(SIDE, y, BROAD, TITLES, { fill: WASH });
      brush.text('이름', SIDE, y, NAME, TITLES, style);
      [['지급', 0, mid], ['공제', mid, end]].forEach(([name, from, to]) => {
        const [x, right] = [cols[from].x, cols[to].x];
        brush.text(name, x, y, right - x, GROUP, style);
        brush.line(x, y + GROUP, right, y + GROUP, LINE);
      });
      cols.forEach(({ name, x, w }, i) => {
        const top = i === end ? 0 : GROUP;
        brush.text(name, x, y + top, w, TITLES - top, { ...style, size: headSize(size) });
        brush.line(x, y + (i === mid || !i || i === end ? 0 : GROUP), x, y + TITLES, LINE);
      });
      brush.line(SIDE, y + TITLES, SIDE + BROAD, y + TITLES, BLUE, 0.3);
    },
  };
  const line = ({ name, small, of, height, fill, color = INK, bold = false, join = false }) => ({
    height,
    join,
    head,
    frame: 'pay',
    draw(brush, y) {
      fill && brush.box(SIDE, y, BROAD, height, { fill });
      brush.text(name, SIDE, y + (small ? 0.9 : 0), NAME, small ? height * 0.52 : height, { size: 10, min: 4.5, bold: true, color, pad: 1.8 }); // 스무 자까지 적을 수 있다
      small && brush.text(small, SIDE, y + height * 0.5, NAME, height * 0.42, { size: 8, min: 6, color: SUB, pad: 1.8 });
      cols.forEach((col) => {
        const n = of(col);
        n && brush.text(signed(n), col.x, y, col.w, height, { size, min: 4.5, bold: bold || col.bold, align: 'right', pad: 1.3, color: col.color ?? color });
        brush.line(col.x, y, col.x, y + height, LINE);
      });
      brush.line(SIDE, y + height, SIDE + BROAD, y + height, LINE);
    },
  });

  const table = [[BROAD - 203, '소득 종류'], [27, '사람 수'], [46, '지급액 계'], [46, '떼지 않는 식대'], [42, '소득세'], [42, '지방소득세']];
  const cells = (list, look) => row(p, SIDE, table.map(([w], i) => [w, list[i], look(i)]), { frame: 'kinds', join: true, least: 7 });
  const others = [
    `4대보험: 직원 몫 ${won(all.own)}, 사장님 몫 ${won(all.boss)}(산재보험료는 넣지 않았습니다)`,
    againText(rows),
    '이 표는 적은 대로 계산한 것입니다. 공단 고지서나 홈택스의 금액과 다르면 그쪽이 맞습니다.',
  ].filter(Boolean);
  const blocks = [
    head,
    ...rows.map((x, i) => line({ name: x.person.name || '이름 없음', small: workText(x.now), of: col => col.of(x), height: 10.4, fill: i % 2 ? '#F8FAFD' : '', join: i === rows.length - 1 })), // 합계만 다음 쪽으로 넘어가지 않게
    line({ name: `합계 ${rows.length}명`, of: col => col.sum, height: 9, fill: WASH, color: BLUE, bold: true, join: true }),
    gap(5),
    cells(table.map(([, name]) => name), () => ({ ...HEAD, size: 8.5 })),
    ...all.kinds.map(x => cells([x.name, `${x.many}명`, ...[x.gross, x.meal, x.tax, x.local].map(comma)], i => ({ size: 9.5, align: i ? 'right' : 'left' }))),
    gap(1.5),
    { height: others.length * 5 + 0.5, draw: (brush, y) => others.forEach((text, i) => brush.text(text, SIDE, y + i * 5, BROAD, 5, { size: 8.5, color: SUB, pad: 0 })) },
  ];
  blocks[0].join = true;
  const title = `${monthText(month)} 급여대장`;
  return bind(blocks, {
    sheet: FLAT,
    left: SIDE,
    wide: BROAD,
    name: [title, data.shop].filter(Boolean).join(', '),
    foot: data.foot,
    path: '/phone/payroll',
    open: {
      height: 19,
      draw(brush) {
        brush.text(title, SIDE, 10, 130, 10, { size: 20, bold: true, color: INK, pad: 0 });
        brush.text(data.shop, SIDE + 130, 10, BROAD - 130, 10, { size: 12.5, min: 8, bold: true, color: INK, align: 'right', pad: 0 });
        brush.text([`급여 주는 날 ${full(all.payday)}`, when && `${when}에 만듦`].filter(Boolean).join(', '), SIDE, 20.5, BROAD, 6, { size: 9.5, color: SUB, pad: 0 });
      },
    },
  });
}
