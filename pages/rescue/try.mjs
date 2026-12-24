// 시험에서만 부른다. 엑셀을 일부러 망가뜨리고, 살린 파일을 다시 열어 원래 것과 견준다
import { EMPTY } from '../check/book.js';
import { make } from '../check/make.mjs';
import { openZip, u16 } from '../check/zip.js';
import { pack } from '../mask/pack.js';
import { join, read } from '../mask/try.mjs';
import { session } from './session.js';
import { decode } from './xml.js';

const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

// 조각의 글을 바꾸거나(changes: { 이름: 글 => 글 }) 빼고(lost: [이름, …]) 다시 묶는다
export async function edit(bytes, changes = {}, lost = []) {
  const files = openZip(bytes);
  const now = new Map(Object.entries(changes).map(([name, turn]) => [name.toLowerCase(), turn(decode(files.get(name.toLowerCase()).read()))]));
  return join(await pack(files, now, new Set(lost.map(x => x.toLowerCase()))));
}

// 진짜 엑셀은 통합 문서 조각을 시트보다 앞에 적는다. 적은 이름의 조각을 앞으로 옮긴다
export async function ahead(bytes, ...names) {
  const files = openZip(bytes);
  const first = names.map(x => x.toLowerCase());
  return join(await pack(new Map([...first.map(key => [key, files.get(key)]), ...Array.from(files).filter(([key]) => !first.includes(key))]), new Map()));
}

// 조각의 내용이 담긴 자리: [처음, 끝]
export function placeOf(bytes, name) {
  const { at, packed } = openZip(bytes).get(name.toLowerCase());
  const start = at + 30 + u16(bytes, at + 26) + u16(bytes, at + 28);
  return [start, start + packed];
}
export function put(bytes, at, ...some) {
  const now = Uint8Array.from(bytes);
  now.set(some, at);
  return now;
}

// 빠진 것 없는 작은 엑셀. make 가 만들지 않는 내용 목록까지 넣는다
export function whole(sheets, { more = [], ...options } = {}) {
  const parts = Object.keys(sheets).map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`);
  return make(sheets, { ...options, more: [...more, ['[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/>${parts.join('')}</Types>`]] });
}

// 파일을 고른 것과 같다. open('whole' 이나 'bare') 은 만든 파일을 다시 연다
export async function rescue(bytes, name = '장부.xlsx') {
  const { info, make: write } = await session(bytes, { name });
  return {
    info,
    write,
    async open(as = 'whole') {
      const made = await write({ as });
      const out = join(made.parts);
      return { name: made.name, bytes: out, parts: openZip(out), ...await read(out) };
    },
  };
}

// 살린 파일의 칸을 원래 칸과 하나씩 견준다. { same: 같은 칸, slips: 글자가 사라져 번호로 적힌 칸, raw: 계산된 값이 없어서 식을 글자로 적은 칸, other: 다른 칸들, forms: 남은 식 }
export function compare(was, now) {
  const told = { same: 0, slips: 0, raw: 0, other: [], forms: 0 };
  now.sheets.forEach((sheet) => {
    const old = was.sheets.find(x => x.name === sheet.name) ?? was.sheets.find(x => x.path.toLowerCase() === sheet.path.toLowerCase());
    const at = new Map(old.row.map((row, i) => [`${row},${old.col[i]}`, i]));
    sheet.value.forEach((value, i) => {
      const k = at.get(`${sheet.row[i]},${sheet.col[i]}`);
      told.forms += sheet.formula[i] >= 0 ? 1 : 0;
      if (k !== undefined && value === old.value[k]) {
        told.same += 1;
      }
      else if (k !== undefined && typeof old.value[k] === 'string' && /^〔글자 \d+〕$/.test(value)) {
        told.slips += 1;
      }
      else if (k !== undefined && old.kind[k] === EMPTY && old.formula[k] >= 0 && String(value).startsWith('=')) {
        told.raw += 1;
      }
      else {
        told.other.push(`${sheet.name} ${sheet.row[i]},${sheet.col[i]}: ${JSON.stringify(old.value[k])} → ${JSON.stringify(value)}`);
      }
    });
  });
  return { ...told, other: told.other.slice(0, 3) }; // 많으면 앞의 셋만 보인다
}
export const countOf = book => book.sheets.reduce((n, x) => n + x.value.length, 0);
