// 옛 엑셀 파일(.xls)을 적는다. 아직도 .xls 만 받는 택배사와 쇼핑몰이 있다. 값과 제목 줄, 칸 넓이만 담는다. [MS-XLS], [MS-CFB]
import { sheetNames } from '../phone/core/xlsx.js';

export const [ROWS, COLS] = [65536, 256]; // 옛 엑셀의 시트 하나가 담는 줄과 칸
const PART = 8224; // 기록 하나에 담을 수 있는 바이트
const LONG = 32767;
const ODD = /(?![\t\n])\p{Cc}|[\uFFFE\uFFFF]/gu;

const hex = text => Uint8Array.from(text.match(/../g) ?? [], x => Number.parseInt(x, 16));
const two = n => [n & 255, (n >> 8) & 255];
const four = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24];
const letters = text => Array.from({ length: text.length }, (_, i) => two(text.charCodeAt(i))).flat();

// 바이트를 이어 적는 종이. 모자라면 두 배로 늘린다
function paper(size = 65536) {
  let [bytes, at] = [new Uint8Array(size), 0];
  return {
    get at() {
      return at;
    },
    put(list) {
      if (at + list.length > bytes.length) {
        const more = new Uint8Array(Math.max(bytes.length * 2, at + list.length));
        more.set(bytes);
        bytes = more;
      }
      bytes.set(list, at);
      at += list.length;
    },
    set: (place, list) => bytes.set(list, place),
    all: () => bytes.subarray(0, at),
  };
}

// 늘 똑같이 적는 앞부분: 누가 적었는지, 보호를 걸지 않았는지, 창의 크기
const BEFORE = [
  [0x00E1, 'b004'], [0x00C1, '0000'], [0x00E2, ''], [0x005C, '20'.repeat(112)], [0x0042, 'b004'], [0x0161, '0000'], [0x013D, ''], [0x009C, '0e00'],
  [0x0019, '0000'], [0x0012, '0000'], [0x0063, '0000'], [0x0013, '0000'], [0x01AF, '0000'], [0x01BC, '0000'], [0x0040, '0000'], [0x008D, '0000'],
  [0x003D, 'e0015a00cf3f4e2a38000000000001005802'], [0x0022, '0000'], [0x000E, '0100'], [0x01B7, '0000'], [0x00DA, '0000'],
];
const SETTINGS = [
  [0x000D, '0100'], [0x000C, '6400'], [0x000F, '0100'], [0x0011, '0000'], [0x0010, 'fca9f1d24d62503f'], [0x005F, '0000'], [0x0080, '0000000001000100'],
  [0x0225, '0000ff00'], [0x0081, '010c'],
];
const PAGE = [
  [0x002A, '0000'], [0x002B, '0000'], [0x0082, '0100'], [0x001B, '0000'], [0x001A, '0000'], [0x0083, '0000'], [0x0084, '0000'],
  [0x00A1, '0900640001000100010083002c012c019a9999999999b93f9a9999999999b93f0100'], [0x0012, '0000'], [0x00DD, '0000'], [0x0019, '0000'], [0x0063, '0000'], [0x0013, '0000'],
];
// 모양의 번호: 16개는 엑셀이 쓰는 바탕이고 그 다음부터 칸에 쓴다
const [PLAIN, HEAD, TEXT] = [16, 17, 18];
function font(bold) {
  const name = '맑은 고딕';
  return [...two(220), bold ? 1 : 0, 0, ...two(0x7FFF), ...two(bold ? 700 : 400), 0, 0, 0, 3, 129, 0, name.length, 1, ...letters(name)];
}
const shape = (kind, face, form) => [...two(face), ...two(form), ...two(kind === 'base' ? 0xFFF5 : 1), 0x20, 0, 0, kind === 'base' ? 0xF4 : 0xF8, ...four(0), ...four(kind === 'head' ? 0x04000000 : 0), ...(kind === 'head' ? [0x9F, 0x20] : [0xC0, 0x20])];

// 글 목록. 글 하나가 기록의 끝에 걸리면 다음 토막에 이어 적고, 토막 앞에 글자의 크기를 다시 적는다
function wordList(out, record, words, said) {
  let now = paper(PART);
  now.put([...four(said), ...four(words.length)]);
  let kind = 0x00FC;
  const flush = () => {
    record(kind, now.all());
    kind = 0x003C;
    now = paper(PART);
  };
  words.forEach((text) => {
    const wide = /[^\0-\u00FF]/.test(text);
    const size = wide ? 2 : 1;
    if (now.at + 3 + size > PART) {
      flush();
    }
    now.put([...two(text.length), wide ? 1 : 0]);
    for (let i = 0; i < text.length;) {
      const some = Math.min(text.length - i, Math.floor((PART - now.at) / size));
      now.put(Uint8Array.from({ length: some * size }, (_, k) => wide ? (text.charCodeAt(i + (k >> 1)) >> (k & 1 ? 8 : 0)) & 255 : text.charCodeAt(i + k)));
      i += some;
      if (i < text.length) {
        flush();
        now.put([wide ? 1 : 0]);
      }
    }
  });
  flush();
}

// 작은 디스크처럼 생긴 묶음 안에 파일 하나를 담는다
function disk(name, body) {
  const [sector, each] = [512, 128];
  const pages = Math.ceil(Math.max(body.length, 4096) / sector); // 4096바이트보다 작은 파일은 다른 곳에 담게 되어 있어서 늘려 둔다
  const turns = n => Math.max(0, Math.ceil((n - 109) / (each - 1)));
  let tables = 1;
  while (tables * each < pages + 1 + tables + turns(tables)) {
    tables += 1;
  }
  const more = turns(tables);
  const [list, first] = [pages, pages + 1]; // 차례표가 놓이는 조각, 이어진 차례를 적은 표가 놓이는 첫 조각
  const out = new Uint8Array((1 + pages + 1 + tables + more) * sector);
  const view = new DataView(out.buffer);
  const u32 = (at, n) => view.setUint32(at, n, true);
  out.set(hex('d0cf11e0a1b11ae100000000000000000000000000000000'));
  out.set(hex('3e000300feff090006000000'), 24);
  u32(44, tables);
  u32(48, list);
  u32(56, 4096);
  u32(60, 0xFFFFFFFE);
  u32(68, more ? first + tables : 0xFFFFFFFE);
  u32(72, more);
  for (let i = 0; i < 109; i++) {
    u32(76 + 4 * i, i < tables ? first + i : 0xFFFFFFFF);
  }
  out.set(body, sector);
  const entry = (n, text, { kind, start, size, child = -1 }) => {
    const at = (list + 1) * sector + n * 128;
    out.set(letters(text), at);
    view.setUint16(at + 64, text ? text.length * 2 + 2 : 0, true);
    out[at + 66] = kind;
    out[at + 67] = kind ? 1 : 0;
    [68, 72].forEach(k => u32(at + k, 0xFFFFFFFF));
    u32(at + 76, child);
    u32(at + 116, start);
    u32(at + 120, size);
  };
  entry(0, 'Root Entry', { kind: 5, start: 0xFFFFFFFE, size: 0, child: 1 });
  entry(1, name, { kind: 2, start: 0, size: pages * sector });
  [2, 3].forEach(n => entry(n, '', { kind: 0, start: 0, size: 0 }));
  const map = n => (first + 1) * sector + 4 * n;
  for (let i = 0; i < tables * each; i++) {
    u32(map(i), i < pages - 1 ? i + 1 : i <= list ? 0xFFFFFFFE : i < first + tables ? 0xFFFFFFFD : i < first + tables + more ? 0xFFFFFFFC : 0xFFFFFFFF);
  }
  for (let k = 0; k < more; k++) {
    const at = (first + tables + k + 1) * sector;
    for (let i = 0; i < each - 1; i++) {
      const n = 109 + k * (each - 1) + i;
      u32(at + 4 * i, n < tables ? first + n : 0xFFFFFFFF);
    }
    u32(at + sector - 4, k < more - 1 ? first + tables + k + 1 : 0xFFFFFFFE);
  }
  return out;
}

// sheets: [{ name, rows: [[글이나 숫자, …], …], head: 제목 줄이 몇 번째인지, wide: 칸마다 넓이(글자 수) }]
export function xls(sheets) {
  const out = paper(1 << 20);
  const record = (kind, data) => {
    out.put([...two(kind), ...two(data.length)]);
    out.put(data);
  };
  const fixed = list => list.forEach(([kind, text]) => record(kind, hex(text)));
  const [ids, words] = [new Map(), []];
  let said = 0;
  const word = (text) => {
    said += 1;
    if (!ids.has(text)) {
      ids.set(text, words.length);
      words.push(text);
    }
    return ids.get(text);
  };
  // 시트를 먼저 적어야 쓰인 글을 안다. 묶을 때는 글 목록이 앞에 온다
  const pages = sheets.map(({ rows, head = -1, wide = [] }) => {
    const page = paper(1 << 18);
    const put = (kind, data) => page.put([...two(kind), ...two(data.length), ...data]);
    const count = Math.min(rows.length, ROWS);
    const width = Math.min(rows.reduce((n, x) => Math.max(n, x.length), 0), COLS);
    page.put([...two(0x0809), ...two(16), ...hex('00061000bb0dcc070000000006000000')]);
    SETTINGS.forEach(([kind, text]) => put(kind, hex(text)));
    wide.slice(0, width).forEach((n, i) => put(0x007D, [...two(i), ...two(i), ...two(Math.round(Math.max(6, Math.min(50, n + 2)) * 256)), ...two(15), 0, 0, 0, 0]));
    put(0x0200, [...four(0), ...four(count), 0, 0, ...two(width), 0, 0]);
    PAGE.forEach(([kind, text]) => put(kind, hex(text)));
    const eight = new DataView(new ArrayBuffer(8));
    for (let r = 0; r < count; r++) {
      const cells = rows[r];
      put(0x0208, [...two(r), 0, 0, ...two(Math.min(cells.length, COLS)), ...two(330), 0, 0, 0, 0, 0, 1, 15, 0]);
      for (let c = 0; c < cells.length && c < COLS; c++) {
        const value = cells[c];
        if (value === '' || value === undefined || value === null) {
          continue;
        }
        if (typeof value === 'number') {
          eight.setFloat64(0, value, true);
          put(0x0203, [...two(r), ...two(c), ...two(r === head ? HEAD : PLAIN), ...new Uint8Array(eight.buffer)]);
        }
        else {
          put(0x00FD, [...two(r), ...two(c), ...two(r === head ? HEAD : TEXT), ...four(word(String(value).replace(ODD, '').slice(0, LONG)))]);
        }
      }
    }
    put(0x023E, hex('b60200000000400000000000000000000000'));
    put(0x000A, []);
    return page.all();
  });

  record(0x0809, hex('00060500bb0dcc070000000006000000'));
  BEFORE.forEach(([kind, text]) => kind === 0x013D ? record(kind, sheets.flatMap((_, i) => two(i + 1))) : record(kind, hex(text)));
  for (let i = 0; i < 7; i++) {
    record(0x0031, font(i === 6));
  }
  for (let i = 0; i < 16; i++) {
    record(0x00E0, shape('base', 0, 0));
  }
  [['plain', 0, 0], ['head', 7, 49], ['text', 0, 49]].forEach(one => record(0x00E0, shape(...one))); // 글꼴의 네 번째 번호는 비워 두는 것이 약속이라 일곱 번째 글꼴을 7로 부른다
  fixed([[0x0293, '008000ff'], [0x0160, '0100']]);
  const names = sheetNames(sheets.map(x => x.name));
  const places = names.map((name) => { // 시트가 어디서 시작하는지는 다 적은 뒤에 채운다
    record(0x0085, [0, 0, 0, 0, 0, 0, name.length, 1, ...letters(name)]);
    return out.at - 8 - 2 * name.length;
  });
  wordList(out, record, words, said);
  record(0x000A, []);
  pages.forEach((page, i) => {
    out.set(places[i], four(out.at));
    out.put(page);
  });
  return disk('Workbook', out.all());
}
