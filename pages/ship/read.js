// 주문 파일, 택배사 양식, 송장번호 파일을 줄과 칸으로 읽는다. 어떤 형식이든 [[값, …], …] 이 된다. 화면과 떨어진 작업자(worker)에서 돈다
import { BOOL, NUMBER, Shut, openBook } from '../check/book.js';
import { isLocked, unlock } from '../office/lock.js';
import { isOle, openOle } from '../office/ole.js';
import { readXls } from '../office/xls.js';
import { bare } from '../rescue/columns.js';
import { endOf, kindOf } from '../rescue/kind.js';
import { sheetsOf } from '../rescue/sheets.js';
import { dayText } from '../rescue/view.js';

const MOST = 60000; // 글이 든 줄이 이보다 많으면 나누어 달라고 한다
function counted() {
  let n = 0;
  return () => {
    n += 1;
    if (n > MOST) {
      throw new Shut('long');
    }
  };
}

// 엑셀 화면에 보이는 대로. 날짜는 글로, '0000' 서식의 7 은 '0007' 로. late: 날짜를 1904년부터 세는 파일. 시각과 몇 백 시간까지의 길이는 어느 쪽이나 같다
const shown = (one, look, late) => look?.date ? dayText(late && one >= 366 ? one + 1462 : one, one % 1 ? 1 : 0) : look?.zeros && Number.isInteger(one) && one >= 0 ? String(one).padStart(look.zeros, '0') : one;

function fromSheet({ name, state, row, col, kind, value, style, formula, hiddenRows, hiddenCols, merges }, looks, late) {
  const [rows, count, blind] = [[], counted(), []];
  for (let i = 0; i < row.length; i++) {
    const one = value[i];
    formula?.[i] >= 0 && one === '' && blind.push([row[i] - 1, col[i] - 1]);
    if (one !== '') {
      if (!rows[row[i] - 1]) {
        rows[row[i] - 1] = [];
        count();
      }
      rows[row[i] - 1][col[i] - 1] = kind[i] === NUMBER ? shown(one, looks[style[i]], late) : kind[i] === BOOL ? String(one).toUpperCase() : one;
    }
  }
  const wide = rows.reduce((n, x) => Math.max(n, x?.length ?? 0), 0);
  const tucked = (hiddenCols ?? []).flatMap(([a, b]) => Array.from({ length: Math.max(0, Math.min(b, wide) - a + 1) }, (_, k) => a - 1 + k));
  return { name, state, rows, merges, hidden: Array.from(hiddenRows ?? [], r => r - 1).filter(r => rows[r]), tucked, blind, shut: hiddenCols ?? [] };
}
// 빈 줄과 빈 칸을 채워서 고르게 한다
const even = sheets => sheets.map(({ name, state = 'visible', rows, hidden = [], tucked = [], merges = [], blind = [], shut = [] }) => ({ name, state, hidden, tucked, merges, blind, shut, rows: Array.from(rows, cells => Array.from(cells ?? [], x => x ?? '')) }));

// 묶음의 첫 조각 이름이 엑셀의 것인지
const isExcel = bytes => /^(?:\[Content_Types\]\.xml|_rels\/|docProps\/|xl\/)/.test(String.fromCharCode(...bytes.subarray(30, 60)));
// { sheets: [{ name, state, rows, hidden: 숨기거나 거른 줄의 번호들, tucked: 숨긴 칸의 번호들, shut: 숨긴 칸들의 [처음, 끝](1부터), merges: 합친 칸들 [위, 왼쪽, 아래, 오른쪽] }], type: 'xlsx' | 'xls' | 'csv', locked: 암호를 풀고 읽었는지, bytes: 엑셀 파일(암호를 푼 것), paths: 시트 조각의 이름, csv: { code, bom, sign } }
// 못 열면 Shut(까닭). 암호가 걸렸으면 Shut('password'), 적은 암호가 틀렸으면 Shut('wrong')
export async function readFile(bytes, { name = '', password, rest = async () => {} } = {}) {
  const kind = kindOf(bytes, name);
  if (kind.is === 'zip') {
    const book = await openBook(bytes, { rest }).catch((error) => { // 끝에 있는 목록까지 받지 못한 엑셀
      throw error instanceof Shut && error.message === 'other' && isExcel(bytes) ? new Shut('torn') : error;
    });
    return { sheets: even(book.sheets.map(x => fromSheet(x, book.styles.list, book.late))), paths: book.sheets.map(x => x.path), type: 'xlsx', bytes };
  }
  if (kind.is === 'password' || kind.is === 'xls') {
    const files = openOle(bytes);
    if (!files) {
      throw new Shut('xls');
    }
    if (isLocked(files)) {
      const open = unlock(files, password);
      if (!open) {
        throw new Shut(password ? 'wrong' : 'password');
      }
      return { ...await readFile(open, { name, rest }), locked: true };
    }
    try {
      return { sheets: even(readXls(files, password).sheets), type: 'xls', locked: Boolean(password) };
    }
    catch (error) {
      throw error instanceof Shut && error.message === 'password' && password ? new Shut('wrong') : error;
    }
  }
  if (['text', 'html', 'xml', 'mht'].includes(kind.is)) {
    const { sheets, about } = sheetsOf(bytes, kind.is, { name: name.replace(/\.[a-z0-9]{1,10}$/i, '') });
    const list = sheets.map((source) => {
      const [rows, count] = [[], counted()];
      source.each((cells) => {
        const line = cells.map(x => typeof x === 'string' ? bare(x) : x);
        line.some(x => x !== '') && count();
        rows.push(line);
      });
      return { name: source.name, rows, merges: source.merges };
    });
    if (!list.length) {
      throw new Shut(kind.is === 'html' || kind.is === 'mht' ? 'page' : 'empty');
    }
    return { sheets: even(list), type: kind.is === 'text' ? 'csv' : endOf(name) === 'xls' ? 'xls' : 'xlsx', csv: { code: about?.code, bom: Boolean(about?.bom), sign: sheets[0].sign } };
  }
  throw new Shut(kind.is === 'other' && isOle(bytes) ? 'xls' : kind.is); // 끊겨서 목록이 없는 옛 엑셀
}
