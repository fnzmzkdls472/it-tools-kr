// 파일 하나를 줄과 칸으로 읽어 준다. 화면과 떨어진 작업자(worker)에서 돈다
import { Shut } from '../check/book.js';
import { readFile } from '../ship/read.js';

export async function session(bytes, { name = '', password, rest = async () => {} } = {}) {
  try {
    const { sheets, type, locked = false } = await readFile(bytes, { name, password, rest });
    const some = sheets.filter(x => x.rows.some(cells => cells.some(y => y !== '')));
    return { info: some.length ? { type, locked, sheets: some } : { shut: 'blank' }, make: async () => undefined };
  }
  catch (error) {
    if (error instanceof Shut) {
      return { info: { shut: error.message }, make: async () => undefined };
    }
    throw error;
  }
}
