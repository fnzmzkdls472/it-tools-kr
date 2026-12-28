// 파일 하나를 줄과 칸으로 읽어 두고, 나중에 그 파일의 빈 칸에 결과를 적어 준다. 화면과 떨어진 작업자(worker)에서 돈다
import { Shut } from '../check/book.js';
import { crew } from '../check/crew.js';
import { write } from '../rescue/grid.js';
import { sheetOf } from '../ship/out.js';
import { readFile } from '../ship/read.js';
import { stamp } from '../ship/stamp.js';
import { columnsOf } from './find.js';

// 금액 칸의 글을 수로 바꾼다. CSV 와 붙여 넣은 표에서는 모두 글이라서, 그대로 두면 엑셀에서 합계가 0 이 된다. 번호와 코드는 건드리지 않는다
// 세 자리마다 쉼표를 찍은 칸은 제목이 무엇이든 금액이다. 쉼표가 없으면 제목으로 안다
const MONEY = /금액|지급액|수령액|공급가|세액|부가세|단가|수량|합계|급여|수당|잔액|매출|매입|미수|미지급|월세|보험|연금|기본급|식대|[건일횟좌]수|[료비세금액](?:$|[\s(])/;
const NOT = /번호|코드|계좌|통장|사번/;
const WHEN = /(?:일자?|날짜|일시)$/; // ‘매출일’에 20261226 이라고 적은 것
const NUMBER = /^[₩￦\\]?\s?-?[₩￦\\]?\s?(?:\d{1,3}(?:,\d{3})+|0|[1-9]\d{0,11})$/;
const isEmpty = x => typeof x === 'string' && /^\s*-?\s*$/.test(x); // 회계 서식의 0 은 '-' 로 나온다
function amounts(rows, head) {
  rows[head]?.forEach((title, col) => {
    const list = rows.slice(head + 1).filter(x => !isEmpty(x[col]));
    const isMoney = list.length > 0 && !NOT.test(title) && ((MONEY.test(title) && !WHEN.test(String(title).trim())) || list.some(x => /\d,\d{3}/.test(x[col])));
    isMoney && list.every(x => typeof x[col] === 'number' || NUMBER.test(String(x[col]).trim())) && list.forEach((x) => {
      x[col] = Number(String(x[col]).replace(/[,₩￦\\\s]/g, ''));
    });
  });
}
// 새 엑셀 파일로. 옛 엑셀과 CSV, 붙여 넣은 표는 값만 옮긴다. 번호가 없는 시트도 함께 옮긴다
// plans: [{ sheet: 몇 번째 시트, head: 제목 줄, cells: [[줄, 칸, 글], …] }] 모두 0부터
export async function fresh(sheets, plans) {
  const by = new Map(plans.map(x => [x.sheet, x]));
  const all = sheets.flatMap(({ rows, state = 'visible' }, sheet) => by.has(sheet) ? [by.get(sheet)] : state === 'visible' && rows.some(x => x.some(y => y !== '')) ? [{ sheet, head: 0, cells: [] }] : []);
  const made = all.map(({ sheet: at, head, cells }) => {
    const rows = sheets[at].rows.map(x => x.slice());
    const size = cells.reduce((n, x) => Math.max(n, x[1] + 1), rows.reduce((n, x) => Math.max(n, x.length), 0)); // 줄이 많으면 Math.max(...) 가 인자를 다 받지 못한다
    rows.forEach(x => x.push(...Array.from({ length: size - x.length }, () => '')));
    amounts(rows, head);
    cells.forEach(([row, col, text]) => {
      rows[row][col] = text;
    });
    return sheetOf({ sheet: sheets[at].name || 'Sheet1', rows, head: Math.max(0, head) });
  });
  return { parts: await write(made) };
}

export async function session(bytes, { name = '', password, rest = async () => {} } = {}) {
  let file;
  try {
    file = await readFile(bytes, { name, password, rest });
  }
  catch (error) {
    if (error instanceof Shut) {
      return { info: { shut: error.message }, make: async () => undefined };
    }
    throw error;
  }
  const { sheets, type, locked = false, paths, bytes: open } = file;
  if (!sheets.some(x => x.rows.some(cells => cells.some(y => y !== '')))) {
    return { info: { shut: 'blank' }, make: async () => undefined };
  }
  return {
    // 새 파일로 옮겨 적으면 숨긴 칸도 펴진다. found: 칸이 많은 파일에서는 몇 초가 걸린다. 여기서 찾아야 화면이 멈추지 않는다
    info: { type, locked, sheets: paths ? sheets : sheets.map(x => ({ ...x, shut: [] })), own: Boolean(paths), found: columnsOf(sheets) },
    make: async ({ plans }) => {
      if (!paths) {
        return fresh(sheets, plans);
      }
      // 원래 파일의 그 칸에만 적는다. 다른 것은 한 글자도 바꾸지 않는다
      let [now, parts] = [open];
      for (const { sheet, cells } of plans) {
        parts = await stamp(now, paths[sheet], cells.map(([row, col, text]) => [row + 1, col + 1, text]), true);
        now = plans.length > 1 ? new Uint8Array(await new Blob(parts).arrayBuffer()) : now;
      }
      return { parts, kept: true };
    },
  };
}
export const { hire, work } = crew(session);
