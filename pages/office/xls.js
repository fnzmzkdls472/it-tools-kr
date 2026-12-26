// 옛 엑셀 파일(.xls)에서 시트와 값만 읽는다. 계산식은 마지막에 계산된 값으로 읽고, 색과 그림은 보지 않는다. [MS-XLS]
import { Shut, look } from '../check/book.js';
import { u16, u32 } from '../check/zip.js';
import { fromKorean } from '../rescue/letters.js';
import { dayText } from '../rescue/view.js';
import { openXls } from './xls-lock.js';

const [BOF, EOF, CONTINUE] = [0x0809, 0x000A, 0x003C];
const COLS = 256; // 옛 엑셀의 칸 수
const ERRORS = { 0: '#NULL!', 7: '#DIV/0!', 15: '#VALUE!', 23: '#REF!', 29: '#NAME?', 36: '#NUM!', 42: '#N/A' };

// 숫자를 네 바이트에 줄여 적은 것
const real = (b, at) => new DataView(b.buffer, b.byteOffset + at, 8).getFloat64(0, true);
function small(b, at) {
  const n = u32(b, at);
  let value;
  if (n & 2) {
    value = (n | 0) >> 2;
  }
  else {
    const view = new DataView(new ArrayBuffer(8));
    view.setUint32(4, n & 0xFFFFFFFC, true);
    value = view.getFloat64(0, true);
  }
  return n & 1 ? value / 100 : value;
}

// 한 글자가 한 바이트이거나 두 바이트다
function text16(b, at, count, wide) {
  let out = '';
  for (let i = 0; i < count; i += 4000) {
    const some = Array.from({ length: Math.min(4000, count - i) }, (_, k) => wide ? u16(b, at + 2 * (i + k)) : b[at + i + k]);
    out += String.fromCharCode(...some);
  }
  return out;
}

// 여러 토막에 걸친 글을 차례로 읽는다. 글자가 끊긴 자리에는 새 토막 앞에 글자의 크기가 다시 적혀 있다
function reader(parts) {
  let [part, at] = [0, 0];
  const settle = () => {
    while (part < parts.length && at >= parts[part].length) {
      at -= parts[part].length;
      part += 1;
    }
    return part < parts.length;
  };
  const byte = () => {
    if (!settle()) {
      throw new RangeError('end');
    }
    at += 1;
    return parts[part][at - 1];
  };
  const two = () => byte() | (byte() << 8);
  const four = () => two() + two() * 65536;
  return {
    four,
    more: settle,
    string() {
      const count = two();
      let flags = byte();
      const [runs, extra] = [flags & 8 ? two() : 0, flags & 4 ? four() : 0];
      let out = '';
      for (let left = count; left > 0;) {
        if (at >= parts[part].length) {
          if (!settle()) {
            throw new RangeError('end');
          }
          flags = (flags & ~1) | (byte() & 1);
        }
        const size = flags & 1 ? 2 : 1;
        const some = Math.min(left, Math.floor((parts[part].length - at) / size));
        if (!some) { // 두 바이트 글자의 가운데서 끊기는 일은 없다
          throw new RangeError('half');
        }
        out += text16(parts[part], at, some, size === 2);
        at += some * size;
        left -= some;
      }
      at += runs * 4 + extra;
      return out;
    },
  };
}

// 기록을 차례로: [종류, 속, 이어진 토막들까지 모두]. 긴 글은 여러 토막으로 이어진다
function* records(b, from = 0) {
  const at = { now: from };
  const take = () => {
    const [kind, size] = [u16(b, at.now), u16(b, at.now + 2)];
    const data = b.subarray(at.now + 4, at.now + 4 + size);
    at.now += 4 + size;
    return [kind, data];
  };
  while (at.now + 4 <= b.length) {
    const [kind, data] = take();
    if (at.now > b.length && kind !== 0x00FC) { // 파일이 끊겼다. 반만 남은 칸은 쓰지 않는다
      return;
    }
    const parts = [data];
    while (at.now + 4 <= b.length && u16(b, at.now) === CONTINUE) {
      parts.push(take()[1]);
    }
    yield [kind, data, parts];
  }
}
// 글을 읽다가 파일이 끊긴 것을 알면 못 읽은 글은 비워 둔다
function safely(read) {
  try {
    return read();
  }
  catch (error) {
    if (error instanceof RangeError) {
      return undefined;
    }
    throw error;
  }
}

function readSheet(b, start, { strings, dates, old, letters }) {
  const [rows, merges, low, shut] = [[], [], [], []]; // low: 숨기거나 거른 줄, shut: 숨긴 칸들의 [처음, 끝]
  let [depth, last] = [0, undefined]; // depth: 시트 안에 든 차트도 시트처럼 적혀 있다
  const put = (row, col, value) => {
    rows[row] ??= [];
    rows[row][col] = value;
  };
  const two = n => String(n).padStart(2, '0');
  const clock = (n = 0) => `${two(Math.floor(n / 60))}:${two(n % 60)}`; // 날짜 없이 시각이나 시간만 적은 칸
  const day = (value, style) => dates.has(style) && value >= 0 && value < 2958466
    ? value < 1 || dates.long.has(style) ? clock(Math.round(value * 1440)) : dayText(value + dates.shift, value % 1 ? 1 : 0)
    : dates.zeros.has(style) && Number.isInteger(value) && value >= 0 ? String(value).padStart(dates.zeros.get(style), '0') : value; // '0000' 서식의 7 은 0007 이다
  const words = (parts, from) => old ? letters(parts[0].subarray(from + 2, from + 2 + u16(parts[0], from))) : safely(reader([parts[0].subarray(from), ...parts.slice(1)]).string) ?? '';
  for (const [kind, data, parts] of records(b, start)) {
    if (kind === BOF) {
      depth += 1;
    }
    else if (kind === EOF) {
      depth -= 1;
      if (depth <= 0) {
        break;
      }
    }
    if (depth !== 1 || data.length < 4) {
      continue;
    }
    const [row, col, style] = [u16(data, 0), u16(data, 2), data.length > 5 ? u16(data, 4) : 0];
    if (kind === 0x00FD) { // 글 목록의 몇 번째
      put(row, col, strings[u32(data, 6)] ?? '');
    }
    else if (kind === 0x0203) {
      put(row, col, day(real(data, 6), style));
    }
    else if (kind === 0x027E) {
      put(row, col, day(small(data, 6), style));
    }
    else if (kind === 0x00BD) { // 옆으로 이어진 숫자들
      for (let i = 0; 4 + 6 * i + 6 <= data.length - 2; i++) {
        put(row, col + i, day(small(data, 6 + 6 * i), u16(data, 4 + 6 * i)));
      }
    }
    else if (kind === 0x0204 || kind === 0x00D6) {
      put(row, col, words(parts, 6));
    }
    else if (kind === 0x0205) {
      put(row, col, data[7] ? ERRORS[data[6]] ?? '#N/A' : data[6] ? 'TRUE' : 'FALSE');
    }
    else if ((kind & 0xF0FF) === 0x0006 && data.length > 13) { // 계산식. 마지막에 계산된 값이 함께 적혀 있다
      last = undefined;
      if (u16(data, 12) !== 0xFFFF) {
        put(row, col, day(real(data, 6), style));
      }
      else if (data[6] === 0) { // 글이면 바로 뒤에 따로 적는다
        last = [row, col];
      }
      else if (data[6] !== 3) {
        put(row, col, data[6] === 1 ? data[8] ? 'TRUE' : 'FALSE' : ERRORS[data[8]] ?? '#N/A');
      }
    }
    else if (kind === 0x0207 && last) {
      put(...last, words(parts, 0));
      last = undefined;
    }
    else if (kind === 0x00E5) {
      for (let i = 0; i < u16(data, 0) && 2 + 8 * i + 8 <= data.length; i++) {
        const [r1, r2, c1, c2] = [0, 2, 4, 6].map(k => u16(data, 2 + 8 * i + k));
        merges.push([r1, c1, r2, c2]);
      }
    }
    else if (kind === 0x0208) { // 줄 하나의 높이
      data.length > 13 && u16(data, 12) & 0x20 && low.push(row);
    }
    else if (kind === 0x007D) { // 이어진 칸들의 너비. 앞의 두 수가 처음 칸과 끝 칸이다
      data.length > 9 && u16(data, 8) & 1 && shut.push([row + 1, col < COLS - 1 ? col + 1 : 16384]); // 끝까지 숨긴 것은 xlsx 처럼 적는다
    }
  }
  const wide = rows.reduce((n, x) => Math.max(n, x.length), 0);
  return { rows, merges, hidden: low.filter(r => rows[r]), tucked: shut.flatMap(([a, b]) => Array.from({ length: Math.max(0, Math.min(b, wide) - a + 1) }, (_, k) => a - 1 + k)), shut };
}

// 'Workbook' 을 읽는다. files: openOle 이 준 것. password: 암호를 건 파일이면
export function readXls(files, password) {
  const file = files.get('workbook') ?? files.get('book');
  if (!file) {
    throw new Shut('other');
  }
  const b = openXls(file.read(), password);
  const [version, kind] = [u16(b, 4), u16(b, 6)];
  if (u16(b, 0) !== BOF || kind !== 5) { // 1995년보다 앞선 엑셀이거나 차트 하나만 든 파일
    throw new Shut('xls');
  }
  const old = version < 0x0600;
  let page = 1252;
  const letters = bytes => page === 949 || page === 1361 ? fromKorean(bytes) : text16(bytes, 0, bytes.length, false);
  const [sheets, codes, styles, strings] = [[], new Map(), [], []];
  let shift = 0;
  for (const [id, data, parts] of records(b)) {
    if (id === EOF) {
      break;
    }
    if (id === 0x00FC) { // 글 목록
      const words = reader(parts);
      words.four();
      const count = words.four();
      safely(() => {
        while (strings.length < count && words.more()) {
          strings.push(words.string());
        }
      });
    }
    else if (id === 0x0042) {
      page = u16(data, 0);
    }
    else if (id === 0x0022) {
      shift = u16(data, 0) ? 1462 : 0; // 1904년부터 세는 파일
    }
    else if (id === 0x0085) {
      const name = old ? letters(data.subarray(7, 7 + data[6])) : text16(data, 8, data[6], data[7] & 1);
      sheets.push({ at: u32(data, 0), state: ['visible', 'hidden', 'veryHidden'][data[4] & 3] ?? 'visible', kind: data[5], name });
    }
    else if (id === 0x041E) {
      codes.set(u16(data, 0), old ? letters(data.subarray(3, 3 + data[2])) : safely(reader([data.subarray(2)]).string) ?? '');
    }
    else if (id === 0x00E0) {
      styles.push(u16(data, 2));
    }
  }
  const isDate = id => codes.has(id) ? Boolean(look(codes.get(id)).date) : (id > 13 && id < 23) || (id > 26 && id < 37) || (id > 44 && id < 48) || (id > 49 && id < 59);
  const dates = Object.assign(new Set(styles.flatMap((id, i) => isDate(id) ? [i] : [])), {
    shift,
    long: new Set(styles.flatMap((id, i) => id === 46 || /\[h+\]/i.test(codes.get(id) ?? '') ? [i] : [])),
    zeros: new Map(styles.flatMap((id, i) => codes.has(id) && look(codes.get(id)).zeros ? [[i, look(codes.get(id)).zeros]] : [])),
  });
  return { sheets: sheets.filter(x => x.kind === 0).map(({ at, name, state }) => ({ name, state, ...readSheet(b, at, { strings, dates, old, letters }) })) };
}
