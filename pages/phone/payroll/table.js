// 한 달 급여대장을 엑셀 파일로 만든다. 계와 합계는 식이라서 엑셀에서 금액을 고치면 다시 셈한다. 둘째 시트에는 날마다 일한 시간을 적는다
import { full, parts, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { letter, sheetNames, xlsx } from '../core/xlsx.js';
import { monthOf as monthText } from '../../wage/words.js';
import { lastDay } from './model.js';
import { againText, gridOf } from './ledger.js';

const [BLUE, RED, WASH, LINE, YELLOW] = ['1B4C9E', 'C43328', 'E9F0FB', 'C4D3EA', 'FFF6CC'];
const cell = { line: LINE };
const head = { ...cell, bold: true, color: BLUE, fill: WASH, align: 'center', wrap: true };
const words = { ...cell, align: 'left', indent: 1 };
const money = { ...cell, num: '#,##0;-#,##0;', align: 'right', indent: 1 }; // 0 은 비워 보인다
const time = { ...cell, num: '[h]:mm;;', align: 'center' };
const strong = { bold: true, color: BLUE };
const add = list => list.reduce((a, b) => a + b, 0);
const KINDS = { free: '사업소득(프리랜서)' };
const WORK = { gone: '결근', off: '쉼', paid: '유급' };
const nameWidth = rows => Math.max(18, ...rows.map(({ person }) => Math.ceil(1 + add(Array.from(person.name, one => (one < '\u1100' ? 1.5 : 2)))))); // 이름이 길면 칸을 넓힌다. 옆 칸에 글이 있어서 넘친 글은 가려진다

export function workbook(data, month, when, now) {
  const { all, rows, earn, cut } = gridOf(data, month);
  const [first, last] = [6, 5 + rows.length];
  const sum = last + 1;

  // 왼쪽부터: 이름, 소득 종류, 일한 것들, 준 돈들과 계, 뗀 돈들과 계, 실지급액, 사장님 몫
  const hours = [['일한 시간', x => x.sums.work], ['연장', x => x.sums.over], ['휴일', x => x.sums.red1 + x.sums.red2], ['야간', x => x.night]]
    .filter(([, of], i) => !i || rows.some(({ now }) => of(now) > 0)); // 한 분도 없는 것은 칸을 만들지 않는다
  const work = [
    ['시급·월급', ({ now }) => [now.way === 'sum' ? null : now.wage, money], 12],
    ['일한 날', ({ now }) => [now.sums.days || null, { ...cell, align: 'center' }], 12],
    ...hours.map(([name, of]) => [name, ({ now }) => [of(now) / 1440, time], 12]),
  ];
  const start = 3 + work.length; // 준 돈의 첫 칸(1부터 센 번호)
  const grossAt = start + earn.length;
  const cutsAt = grossAt + cut.length + 1;
  const [netAt, bossAt] = [cutsAt + 1, cutsAt + 2];
  const at = n => letter(n - 1);
  const plus = (from, to, y, v, look) => [{ f: `SUM(${at(from)}${y}:${at(to)}${y})`, v }, { ...money, ...look }];
  const down = (n, v, look) => [{ f: `SUM(${at(n)}${first}:${at(n)}${last})`, v }, look];
  const bottom = { ...head, wrap: false };
  const under = { ...bottom, num: '#,##0;-#,##0;0', align: 'right', indent: 1 };

  const table = rows.map((x, i) => {
    const y = first + i;
    const { now, won } = x;
    return {
      h: 21,
      cells: [
        [x.person.name, { ...words, bold: true }],
        [KINDS[now.kind] ?? '근로소득', { ...cell, align: 'center' }],
        ...work.map(([, of]) => of(x)),
        ...earn.map(([key]) => [won[key] ?? 0, money]),
        plus(start, grossAt - 1, y, now.gross, { bold: true }),
        ...cut.map(([key]) => [won[key] ?? 0, money]),
        cut.length ? plus(grossAt + 1, cutsAt - 1, y, now.gross - now.net, { bold: true }) : [0, money],
        [{ f: `${at(grossAt)}${y}-${at(cutsAt)}${y}`, v: now.net }, { ...money, ...strong }],
        [now.out.boss, money],
      ],
    };
  });
  const sums = key => add(rows.map(x => x.won[key] ?? 0));
  const blank = n => Array.from({ length: n }, () => ['', head]);
  const kinds = all.kinds.map(({ name, many, gross, tax, local }, i) => {
    const y = sum + 3 + i; // 합계 아래로 빈 줄과 머리 줄 하나씩
    const pick = (n, v) => (n ? [{ f: `SUMIF($B$${first}:$B$${last},$A${y},${at(n)}$${first}:${at(n)}$${last})`, v }, { ...money, num: '#,##0' }] : [0, { ...money, num: '#,##0' }]);
    const spot = key => cut.findIndex(([x]) => x === key) + 1 && grossAt + 1 + cut.findIndex(([x]) => x === key);
    return { h: 20, cells: [[name, words], [{ f: `COUNTIF($B$${first}:$B$${last},$A${y})`, v: many }, { ...cell, align: 'center' }], pick(grossAt, gross), pick(spot('tax'), tax), pick(spot('local'), local)] };
  });
  const wide = bossAt;
  const book = {
    cols: [nameWidth(rows), 17, ...work.map(([, , w]) => w), ...earn.map(() => 12), 13, ...cut.map(() => 12), 13, 13, 13],
    freeze: 5,
    repeat: [4, 5],
    wide: true,
    merges: [`A1:${at(wide)}1`, `A2:${at(wide)}2`, 'A4:A5', 'B4:B5', `C4:${at(start - 1)}4`, `${at(start)}4:${at(grossAt)}4`, `${at(grossAt + 1)}4:${at(cutsAt)}4`, `${at(netAt)}4:${at(netAt)}5`, `${at(bossAt)}4:${at(bossAt)}5`],
    rows: [
      { h: 32, cells: [[`${monthText(month)} 급여대장`, { size: 18, bold: true, align: 'center' }]] },
      { h: 20, cells: [[[data.shop, `급여 주는 날 ${full(all.payday)}`, when && `${when}에 만듦`].filter(Boolean).join(', '), { align: 'center' }]] },
      { h: 8, cells: [] },
      { h: 20, cells: [['이름', head], ['소득 종류', head], ['일한 것', head], ...blank(work.length - 1), ['지급', head], ...blank(earn.length), ['공제', head], ...blank(cut.length), ['실지급액', head], ['사장님이 낼 보험료', head]] },
      { h: 32, cells: [['', head], ['', head], ...work.map(([name]) => [name, head]), ...earn.map(([, name]) => [name, head]), ['지급액 계', head], ...cut.map(([, name]) => [name, head]), ['공제액 계', head], ['', head], ['', head]] },
      ...table,
      {
        h: 24,
        cells: [
          [`합계 ${rows.length}명`, bottom], ['', bottom], ['', bottom], ['', bottom],
          ...hours.map(([, of], i) => down(5 + i, add(rows.map(({ now }) => of(now))) / 1440, { ...bottom, num: '[h]:mm;;' })),
          ...earn.map(([key], i) => down(start + i, sums(key), under)),
          down(grossAt, all.gross, under),
          ...cut.map(([key], i) => down(grossAt + 1 + i, sums(key), under)),
          down(cutsAt, all.cuts, under), down(netAt, all.net, { ...under, fill: YELLOW }), down(bossAt, all.boss, under),
        ],
      },
      { h: 14, cells: [] },
      { h: 20, cells: ['소득 종류', '사람 수', '지급액 계', '소득세', '지방소득세'].map(name => [name, head]) },
      ...kinds,
      { h: 14, cells: [] },
      ...[againText(rows), '사장님이 낼 보험료에 산재보험료는 넣지 않았습니다. 공단 고지서나 홈택스의 금액과 다르면 그쪽이 맞습니다.'].filter(Boolean).map(text => ({ h: 18, cells: [[text, {}]] })),
    ],
  };

  // ---- 날마다 일한 시간
  const many = Number(lastDay(month).slice(8));
  const days = Array.from({ length: many }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const own = rows.filter(({ now }) => now.way !== 'sum');
  const byDay = own.length > 0 && {
    cols: [nameWidth(own), ...days.map(() => 5.6), 10],
    freeze: 3,
    wide: true,
    merges: [`A1:${letter(many + 1)}1`],
    rows: [
      { h: 30, cells: [[`${monthText(month)} 날마다 일한 시간`, { size: 16, bold: true, align: 'center' }]] },
      { h: 8, cells: [] },
      { h: 32, cells: [['이름', head], ...days.map(day => [`${parts(day)[2]}\n${weekday(day)}`, { ...head, color: isRed(day) ? RED : BLUE }]), ['합계', head]] },
      ...own.map(({ person, now }, i) => {
        const y = 4 + i;
        const found = new Map(now.sums.weeks.flatMap(x => x.days).map(x => [x.day, x]));
        return {
          h: 21,
          cells: [
            [person.name, { ...words, bold: true }],
            ...days.map((day) => {
              const x = found.get(day);
              const word = x.kind === 'off' && !x.agreed ? '' : WORK[x.kind] ?? (x.red && !x.kind ? WORK.paid : ''); // 나오기로 하지 않은 날에 안 나온 것은 빈칸이다
              return word ? [word, { ...cell, size: 9, align: 'center', color: x.kind === 'gone' ? RED : BLUE }] : [x.work / 1440, { ...time, size: 9 }];
            }),
            [{ f: `SUM(B${y}:${letter(many)}${y})`, v: now.sums.work / 1440 }, { ...time, ...strong }],
          ],
        };
      }),
      { h: 10, cells: [] },
      { h: 18, cells: [['시간은 시:분으로 적었습니다. \'유급\'은 쉬고 돈을 준 날이고, 빈칸은 나오지 않은 날입니다.', {}]] },
    ],
  };
  const names = sheetNames([`${monthText(month)} 급여대장`, '날마다 일한 시간']);
  return xlsx([{ name: names[0], ...book }, byDay && { name: names[1], ...byDay }].filter(Boolean), now);
}
