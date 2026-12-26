// 파일 하나를 줄과 칸으로 읽어 두고, 나중에 그 파일의 빈 칸에 결과를 적어 준다. 화면과 떨어진 작업자(worker)에서 돈다
import { Shut } from '../check/book.js';
import { crew } from '../check/crew.js';
import { write } from '../rescue/grid.js';
import { sheetOf } from '../ship/out.js';
import { readFile } from '../ship/read.js';
import { stamp } from '../ship/stamp.js';

// 새 엑셀 파일로. 옛 엑셀과 CSV, 붙여 넣은 표는 값만 옮긴다
// plans: [{ sheet: 몇 번째 시트, head: 제목 줄, cells: [[줄, 칸, 글], …] }] 모두 0부터
export async function fresh(sheets, plans) {
  const made = plans.map(({ sheet: at, head, cells }) => {
    const rows = sheets[at].rows.map(x => x.slice());
    const size = cells.reduce((n, x) => Math.max(n, x[1] + 1), rows.reduce((n, x) => Math.max(n, x.length), 0)); // 줄이 많으면 Math.max(...) 가 인자를 다 받지 못한다
    rows.forEach(x => x.push(...Array.from({ length: size - x.length }, () => '')));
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
    info: { type, locked, sheets },
    make: async ({ plans }) => {
      if (!paths) {
        return fresh(sheets, plans);
      }
      // 원래 파일의 그 칸에만 적는다. 다른 것은 한 글자도 바꾸지 않는다
      let [now, parts] = [open];
      for (const { sheet, cells } of plans) {
        parts = await stamp(now, paths[sheet], cells.map(([row, col, text]) => [row + 1, col + 1, text]));
        now = plans.length > 1 ? new Uint8Array(await new Blob(parts).arrayBuffer()) : now;
      }
      return { parts, kept: true };
    },
  };
}
export const { hire, work } = crew(session);
