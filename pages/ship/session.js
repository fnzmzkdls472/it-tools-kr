// 파일 하나를 읽어 표를 찾아 두고, 나중에 그 파일에 송장번호를 적어 준다. 화면과 떨어진 작업자(worker)에서 돈다
import { Shut } from '../check/book.js';
import { csv, sheetFile } from './out.js';
import { readFile } from './read.js';
import { stamp } from './stamp.js';
import { tablesOf } from './table.js';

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
  const { sheets, type, locked = false, paths, bytes: open, csv: how } = file;
  const tables = tablesOf(sheets);
  if (!tables.length) {
    return { info: { shut: 'blank' }, make: async () => undefined };
  }
  return {
    info: { type, locked, csv: how, tables },
    // plan: { sheet: 몇 번째 시트, cells: [[줄, 칸, 글], …] } 모두 0부터. 원래 파일에 적어 넣는다
    make: async ({ sheet: at, cells }) => {
      if (paths) {
        return { parts: await stamp(open, paths[at], cells.map(([row, col, text]) => [row + 1, col + 1, text])), kept: true };
      }
      const rows = sheets[at].rows.map(x => x.slice());
      const size = Math.max(...rows.map(x => x.length), ...cells.map(x => x[1] + 1));
      cells.forEach(([row, col, text]) => {
        while (rows[row].length < size) {
          rows[row].push('');
        }
        rows[row][col] = text;
      });
      return type === 'csv' ? csv(rows, how) : sheetFile({ sheet: sheets[at].name, rows, head: Math.max(0, tables.find(x => x.sheet === at).head), type });
    },
  };
}
