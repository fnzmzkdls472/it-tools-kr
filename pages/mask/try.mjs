// 시험에서만 부른다. 작은 엑셀을 만들어 가려 보고, 만든 파일을 다시 열어 칸과 속에 든 글을 본다
import { EMPTY, ERROR, openBook } from '../check/book.js';
import { letters, show } from '../check/formula.js';
import { make } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { session } from './session.js';
import { open } from './xml.js';

export function join(parts) {
  const bytes = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let at = 0;
  parts.forEach((x) => {
    bytes.set(x, at);
    at += x.length;
  });
  return bytes;
}

// 파일을 열어 'A1' 로 칸의 값을, 'A1' 로 식을 보는 함수를 돌려준다. 시트 이름을 안 적으면 첫 시트다
export async function read(bytes) {
  const book = await openBook(bytes);
  const spot = (at, sheet) => {
    const s = sheet === undefined ? book.sheets[0] : book.sheets.find(x => x.name === sheet);
    const i = s.row.findIndex((row, j) => `${letters(s.col[j])}${row}` === at);
    return [s, i];
  };
  return {
    book,
    value(at, sheet) {
      const [s, i] = spot(at, sheet);
      return i < 0 || s.kind[i] === EMPTY ? undefined : s.kind[i] === ERROR ? `오류 ${s.value[i]}` : s.value[i];
    },
    formula(at, sheet) {
      const [s, i] = spot(at, sheet);
      return i < 0 || s.formula[i] < 0 ? undefined : show(book.formulas[s.formula[i]], s.row[i], s.col[i]);
    },
  };
}

// 파일 속의 글을 모두 이어서 돌려준다. 압축을 풀어 XML 을 그대로 본다
export const inside = bytes => Array.from(openZip(bytes)).filter(([key]) => /\.(?:xml|rels|vml)$/.test(key)).map(([key, file]) => `${key}\n${open(file)}`).join('\n');

// 가리는 화면에서 모두 켜 둔 채로 만든 것과 같다. plan 으로 바꿔 볼 수 있다
export async function cover(bytes, plan = {}) {
  const { info, make: write } = await session(bytes);
  const all = {
    star: false,
    on: info.groups.map(g => g.id),
    loose: true,
    said: info.said.map(([name]) => name),
    extra: [],
    tabs: true,
    pictures: true,
    notes: true,
    name: '고객.xlsx',
  };
  const made = await write({ ...all, ...plan });
  const out = join(made.parts);
  return { info, made, bytes: out, ...await read(out), inside: inside(out) };
}
export const coverSheets = (sheets, plan, more) => cover(make(sheets, more), plan);

// 찾은 묶음을 '이름 3' 처럼 짧게
export const found = info => info.groups.map(g => `${g.title} ${g.count}`);
