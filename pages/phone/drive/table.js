// 고른 기간의 운행을 엑셀 파일로 만든다. 거리와 합계, 비율은 모두 식이라서 엑셀에서 고쳐도 다시 셈한다
import { date, parts } from '../core/day.js';
import { sheetNames, xlsx } from '../core/xlsx.js';
import { TITLES, carText, distance, rowsOf, spanOf, spanText, sumOf } from './model.js';

const [BLUE, WASH, LINE, YELLOW] = ['1B4C9E', 'E9F0FB', 'C4D3EA', 'FFF6CC'];
const cell = { line: LINE };
const head = { ...cell, bold: true, color: BLUE, fill: WASH, align: 'center', wrap: true };
const words = { ...cell, align: 'left', indent: 1 };
const total = { ...head, wrap: false };

export function workbook(data, car, range, now) {
  const rows = rowsOf(data, car.id, range);
  const sum = sumOf(rows);
  const span = spanOf(range);
  const whole = rows.every(row => [row.from, row.to, row.go, row.work].every(Number.isInteger));
  const km = { ...cell, num: whole ? '#,##0' : '#,##0.0', align: 'right', indent: 1 }; // 소수가 없으면 점을 보이지 않는다
  const some = { ...km, num: whole ? '#,##0;-#,##0;' : '#,##0.0;-#,##0.0;' }; // 0 은 비워 보인다
  const [first, last] = [8, 7 + rows.length];
  const all = last + 1;
  const range8 = column => `${column}${first}:${column}${last}`;
  const add = (column, v) => [{ f: `SUM(${range8(column)})`, v }, { ...total, num: km.num, align: 'right', indent: 1 }];
  const fact = (name, value) => [[name, head], [value, words]];
  const share = { ...cell, bold: true, color: BLUE, num: '0.0%', align: 'center' };
  const ratio = (use, whole, v) => ({ f: `IF(${whole}=0,0,${use}/${whole})`, v });
  const rate = sum.all ? sum.use / sum.all : 0;

  const log = {
    cols: [18, 16, 14, 13, 12, 12, 14, 40],
    freeze: 7,
    repeat: [6, 7],
    merges: ['A1:H1', 'B3:C3', 'E3:F3', 'B4:C4', 'E4:F4', 'A6:A7', 'B6:B7', 'C6:E6', 'F6:G6', 'H6:H7', `A${all}:D${all}`, `A${all + 2}:B${all + 2}`, `A${all + 3}:B${all + 3}`, `A${all + 4}:B${all + 4}`],
    rows: [
      { h: 34, cells: [[TITLES[data.title], { size: 18, bold: true, align: 'center' }]] },
      { h: 8, cells: [] },
      { h: 22, cells: [...fact('사용 기간', spanText(span)), ['', cell], ...fact('상호(법인명)', data.name), ['', cell], ...fact('사업자등록번호', data.no)] },
      { h: 22, cells: [...fact('차종', car.kind), ['', cell], ...fact('자동차등록번호', car.plate), ['', cell], ['업무사용비율', head], [ratio(`(F${all}+G${all})`, `E${all}`, rate), { ...share, align: 'left', indent: 1 }]] },
      { h: 8, cells: [] },
      { h: 20, cells: ['사용일자(요일)', '사용자', '운행 내역 (km)', '', '', '업무용 사용거리 (km)', '', '비고'].map(name => [name, head]) },
      { h: 20, cells: ['', '', '주행 전', '주행 후', '주행거리', '출퇴근용', '일반 업무용', ''].map(name => [name, head]) },
      ...rows.map((row, i) => {
        const y = first + i;
        return {
          h: row.memo.length > 24 || row.who.length > 9 ? 32 : 19,
          cells: [
            [{ day: row.day }, { ...cell, num: '[$-412]yyyy-mm-dd (ddd)', align: 'center' }],
            [row.who, { ...cell, align: 'center', wrap: true }],
            [row.from, km], [row.to, km],
            [{ f: `D${y}-C${y}`, v: distance(row) }, { ...km, bold: true }],
            [row.go, some], [row.work, some],
            [row.memo, { ...words, wrap: true }],
          ],
        };
      }),
      { h: 22, cells: [['합계', total], ['', total], ['', total], ['', total], add('E', sum.all), add('F', sum.go), add('G', sum.work), ['', total]] },
      { h: 10, cells: [] },
      ...[['총 주행 거리', { f: `E${all}`, v: sum.all }, km.num], ['업무용 사용거리', { f: `F${all}+G${all}`, v: sum.use }, km.num], ['업무사용비율', ratio(`C${all + 3}`, `C${all + 2}`, rate), '0.0%']].map(([name, value, num]) => ({ h: 22, cells: [[name, head], ['', head], [value, { ...cell, bold: true, color: BLUE, fill: YELLOW, num, align: 'right', indent: 1 }]] })),
    ],
  };

  // 여러 달이면 달마다 더한 표를 붙인다
  const months = [...new Set(rows.map(({ day }) => day.slice(0, 7)))];
  const [name, byMonth] = sheetNames([carText({ plate: car.plate }), '달마다 합계']);
  const at = `'${name.replace(/'/g, '\'\'')}'!`;
  const fixed = column => `${at}$${column}$${first}:$${column}$${last}`;
  const pick = (column, y, v) => [{ f: `SUMIFS(${fixed(column)},${fixed('A')},">="&A${y},${fixed('A')},"<"&EDATE(A${y},1))`, v }, km];
  const end = 3 + months.length;
  const summary = months.length > 1 && {
    name: byMonth,
    cols: [16, 14, 14, 14, 16, 14],
    freeze: 3,
    merges: ['A1:F1'],
    rows: [
      { h: 30, cells: [[`${carText(car)} 달마다 합계`, { size: 15, bold: true, align: 'center' }]] },
      { h: 8, cells: [] },
      { h: 24, cells: ['달', '총 주행 (km)', '출퇴근용 (km)', '일반 업무용 (km)', '업무용 합계 (km)', '업무사용비율'].map(name => [name, head]) },
      ...months.map((month, i) => {
        const y = 4 + i;
        const one = sumOf(rows.filter(({ day }) => day.startsWith(month)));
        const [year, m] = parts(month);
        return { h: 20, cells: [[{ day: date(year, m, 1) }, { ...cell, num: 'yyyy"년" m"월"', align: 'center' }], pick('E', y, one.all), pick('F', y, one.go), pick('G', y, one.work), [{ f: `C${y}+D${y}`, v: one.use }, { ...km, bold: true }], [ratio(`E${y}`, `B${y}`, one.all ? one.use / one.all : 0), share]] };
      }),
      { h: 24, cells: [['합계', total], ...[['B', sum.all], ['C', sum.go], ['D', sum.work], ['E', sum.use]].map(([column, v]) => [{ f: `SUM(${column}4:${column}${end})`, v }, { ...total, num: km.num, align: 'right', indent: 1 }]), [ratio(`E${end + 1}`, `B${end + 1}`, rate), { ...share, fill: YELLOW }]] },
    ],
  };
  return xlsx([{ name, ...log }, summary].filter(Boolean), now);
}
