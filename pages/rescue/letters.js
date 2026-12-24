// 글자표(인코딩). 바이트를 글로 풀고, 이미 깨진 채로 저장된 글을 되돌리고, 옛 프로그램이 읽는 완성형(CP949)으로 적는다
const LOST = '\uFFFD';
export const HOLE = '□'; // 되살릴 수 없는 글자
const has = /[^\0-\x7F]/;
const HANGUL = /[가-힣]/;

// ---- 완성형 표. 브라우저의 euc-kr 은 한글 11,172자를 모두 알지만, 2,350자만 아는 곳도 있어서 나머지는 차례를 세어 채운다
let pages;
function korean() {
  if (pages) {
    return pages;
  }
  const [chars, codes, basic] = [new Map(), new Map(), new TextDecoder('euc-kr')];
  const put = (code, char) => {
    chars.set(code, char);
    codes.has(char) || codes.set(char, code);
  };
  for (let a = 0xA1; a <= 0xFE; a++) {
    for (let b = 0xA1; b <= 0xFE; b++) {
      const char = basic.decode(Uint8Array.of(a, b));
      char.length === 1 && char !== LOST && put(a << 8 | b, char);
    }
  }
  put(0xA2E6, '€'); // 나중에 넣은 두 글자
  put(0xA2E7, '®');
  const rest = [];
  for (let n = 0xAC00; n <= 0xD7A3; n++) { // 가 … 힣
    const char = String.fromCharCode(n);
    codes.has(char) || rest.push(char);
  }
  for (let [a, i] = [0x81, 0]; i < rest.length; a++) {
    for (const [from, to] of [[0x41, 0x5A], [0x61, 0x7A], [0x81, a < 0xA1 ? 0xFE : 0xA0]]) {
      for (let b = from; b <= to && i < rest.length; b++, i++) {
        put(a << 8 | b, rest[i]);
      }
    }
  }
  pages = { chars, codes };
  return pages;
}
// 앞의 한 바이트만 사라진 글자. 흔히 쓰는 2,350자 가운데 뒤의 두 바이트가 같은 것이 하나뿐이면 그 글자다
let common;
function guess(b, c) {
  if (!common) {
    common = new Map();
    for (const [code, char] of korean().chars) {
      if (code >= 0xB0A1 && code <= 0xC8FE && (code & 0xFF) > 0xA0) {
        const n = char.charCodeAt(0);
        const end = (n >> 6 & 63 | 128) << 8 | n & 63 | 128;
        common.set(end, common.has(end) ? '' : char);
      }
    }
  }
  return common.get(b << 8 | c) ?? '';
}
let native;
const able = () => native ??= new TextDecoder('euc-kr').decode(Uint8Array.of(0x8C, 0x63)) === '똠';

// 완성형으로 푼다. 풀지 못한 곳은 LOST
export function fromKorean(bytes) {
  if (able()) {
    return new TextDecoder('euc-kr').decode(bytes);
  }
  const { chars } = korean();
  const list = [];
  let some = '';
  for (let i = 0; i < bytes.length; i++) {
    const a = bytes[i];
    if (a < 0x80) {
      some += String.fromCharCode(a);
    }
    else {
      const char = chars.get(a << 8 | bytes[i + 1]);
      some += char ?? LOST;
      i += char || bytes[i + 1] >= 0x80 ? 1 : 0;
    }
    if (some.length > 8000) {
      list.push(some);
      some = '';
    }
  }
  return list.join('') + some;
}
// 완성형으로 적는다. { bytes, lost: 적을 수 없어서 ? 로 바꾼 글자 수 }
export function toKorean(text) {
  const { codes } = korean();
  const bytes = new Uint8Array(text.length * 2);
  let [at, lost] = [0, 0];
  for (const char of text) {
    const code = char.codePointAt(0) < 0x80 ? char.charCodeAt(0) : codes.get(char);
    if (code === undefined) {
      lost += 1;
    }
    if (code > 0xFF) {
      bytes[at++] = code >> 8;
    }
    bytes[at++] = code === undefined ? 0x3F : code & 0xFF;
  }
  return { bytes: bytes.subarray(0, at), lost };
}

// ---- 깨진 채로 저장된 글
// UTF-8 을 완성형으로 잘못 읽은 글(?대쫫, �씠由�)과 서유럽 글자로 잘못 읽은 글(ÇÑ±Û, í•œê¸€)
const WEST = new Map(Array.from('€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ', (char, i) => [char, 0x80 + i]));
const west = char => WEST.get(char) ?? (char.charCodeAt(0) < 0x100 ? char.charCodeAt(0) : undefined);

function fromWest(text) {
  const bytes = [];
  for (const char of text) {
    const byte = west(char);
    if (byte === undefined) {
      return undefined;
    }
    bytes.push(byte);
  }
  const all = Uint8Array.from(bytes);
  try {
    const good = new TextDecoder('utf-8', { fatal: true }).decode(all);
    return HANGUL.test(good) ? { text: good, lost: 0, found: good.length } : undefined;
  }
  catch {
    const good = fromKorean(all);
    const marks = good.match(/[^\0-\x7F]/g) ?? [];
    const hangul = marks.filter(x => HANGUL.test(x)).length;
    return !good.includes(LOST) && hangul > 1 && hangul >= marks.length * 0.7 ? { text: good, lost: 0, found: hangul } : undefined;
  }
}

// 글자가 사라진 자리의 물음표들. 한글 곁에 붙은 것과, 깨진 파일에서 둘 넘게 이어진 것이다. 하나만 있으면 정말 물음표다
function gaps(text, sure) {
  const places = new Set();
  for (const { 0: some, index } of text.matchAll(/\?+/g)) {
    if ((sure && some.length > 1) || has.test(text[index - 1] ?? '') || has.test(text[index + some.length] ?? '')) {
      Array.from(some).forEach((_, i) => places.add(index + i));
    }
  }
  return places;
}

// 완성형 글자를 도로 바이트로 바꾸고, 그 바이트를 UTF-8 로 읽는다. 사라진 바이트(물음표나 �)는 -1
function fromMixed(text, sure) {
  const { codes } = korean();
  const [bytes, gone] = [[], gaps(text, sure)];
  let at = 0;
  Array.from(text).forEach((char) => {
    const code = codes.get(char);
    const lost = char === LOST || gone.has(at);
    at += char.length;
    if (code !== undefined) {
      bytes.push(code >> 8, code & 0xFF);
    }
    else if (lost) {
      bytes.push(-1);
    }
    else {
      const n = char.codePointAt(0);
      bytes.push(n < 0x80 || west(char) === undefined ? n + (n < 0x80 ? 0 : 0x10000) : west(char)); // 표에 없는 글자는 그대로 둔다
    }
  });
  let [out, found, lost] = ['', 0, 0];
  const next = x => x >= 0x80 && x < 0xC0;
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    const more = b >= 0xC2 && b < 0xE0 ? 1 : b >= 0xE0 && b < 0xF0 ? 2 : b >= 0xF0 && b < 0xF5 ? 3 : 0;
    const some = bytes.slice(i, i + more + 1);
    if (more && some.length > more && some.slice(1).every(next)) {
      const char = new TextDecoder().decode(Uint8Array.from(some));
      out += char;
      found += HANGUL.test(char) ? 1 : 0;
      i += more + 1;
    }
    else if (b >= 0 && b < 0x80) {
      out += String.fromCharCode(b);
      i += 1;
    }
    else if (b >= 0x10000) {
      out += String.fromCodePoint(b - 0x10000);
      i += 1;
    }
    else { // 한 글자가 세 바이트다. 이어지는 조각까지 한 글자로 친다
      const first = b === -1 && next(bytes[i + 1]) && next(bytes[i + 2]); // 앞의 한 바이트만 사라졌다
      const sure = first ? guess(bytes[i + 1], bytes[i + 2]) : '';
      out += sure || HOLE;
      found += sure ? 1 : 0;
      lost += sure ? 0 : 1;
      let taken = first ? 3 : b === -1 ? 2 : 1;
      i += first ? 3 : 1;
      while (taken < 3 && i < bytes.length && (next(bytes[i]) || bytes[i] === -1)) {
        taken += bytes[i] === -1 ? 2 : 1;
        i += 1;
      }
    }
  }
  return sure || (found && found >= lost * 0.3) ? { text: out, found, lost } : undefined;
}

// 글 한 줄을 되돌린다. 깨진 글이 아니면 undefined. sure: 다른 줄들을 보아 깨진 파일인 것을 알 때
// { text, found: 되찾은 글자 수, lost: 사라진 글자 수 }
export function unmix(text, sure = false) {
  if (!has.test(text)) {
    return undefined;
  }
  return Array.from(text).every(x => west(x) !== undefined) ? fromWest(text) : fromMixed(text, sure);
}

// 글 전체가 깨진 채 저장된 것이면 되돌린다. 아니면 undefined. { text, found, lost }
export function unmixAll(text) {
  const lines = text.split('\n');
  const some = lines.filter(x => has.test(x)).slice(0, 400);
  const bad = some.filter(x => unmix(x)).length;
  if (!bad || bad < some.length * 0.6) {
    return undefined;
  }
  let [found, lost] = [0, 0];
  const made = lines.map((line) => {
    const now = unmix(line, true);
    found += now?.found ?? 0;
    lost += now?.lost ?? 0;
    return now?.text ?? line;
  });
  return { text: made.join('\n'), found, lost };
}

// ---- 바이트를 글로
const NAMES = { 'utf-8': 'UTF-8', 'cp949': 'CP949', 'utf-16le': 'UTF-16', 'utf-16be': 'UTF-16', 'shift_jis': 'Shift_JIS', 'gb18030': 'GB18030', 'windows-1252': 'Windows-1252' };
export const nameOf = code => NAMES[code] ?? code;
function strict(code, bytes) {
  try {
    return new TextDecoder(code, { fatal: true }).decode(bytes, { stream: true }); // 끝이 잘린 글자 하나는 봐준다
  }
  catch {
    return undefined;
  }
}
const count = (text, char) => text.split(char).length - 1;

// 두 바이트마다 한쪽이 0 이면 두 바이트로 적는 글자표다
function wide(bytes) {
  const n = Math.min(bytes.length, 4000) & ~1;
  const zeros = [0, 0];
  for (let i = 0; i < n; i++) {
    zeros[i & 1] += bytes[i] === 0 ? 1 : 0;
  }
  return n < 4 ? '' : zeros[1] > n * 0.15 && zeros[0] < n * 0.02 ? 'utf-16le' : zeros[0] > n * 0.15 && zeros[1] < n * 0.02 ? 'utf-16be' : '';
}

// 줄마다 글자표가 다른 파일. 서로 다른 프로그램이 적은 것을 이어 붙이면 이렇게 된다
function byLine(bytes) {
  const [list, seen] = [[], { 'utf-8': 0, 'cp949': 0 }];
  for (let at = 0; at < bytes.length;) {
    const end = bytes.indexOf(0x0A, at) + 1 || bytes.length;
    const line = bytes.subarray(at, end);
    const text = strict('utf-8', line);
    const good = text ?? fromKorean(line);
    has.test(good) && (seen[text === undefined ? 'cp949' : 'utf-8'] += 1);
    list.push(good);
    at = end;
  }
  return { text: list.join(''), seen };
}

// { text, code, bom, lost: 풀지 못한 글자 수, mixed: 글자표가 섞였는지, plain: 글자표를 따질 것이 없는지(영어와 숫자뿐) }
export function read(bytes, want) {
  const [a, b, c] = bytes;
  const mark = a === 0xEF && b === 0xBB && c === 0xBF ? 'utf-8' : a === 0xFF && b === 0xFE ? 'utf-16le' : a === 0xFE && b === 0xFF ? 'utf-16be' : '';
  const body = mark ? bytes.subarray(mark === 'utf-8' ? 3 : 2) : bytes;
  const done = (text, code, more = {}) => ({ text, code, bom: Boolean(mark), lost: count(text, LOST), mixed: false, plain: !has.test(text), ...more });
  const whole = code => code === 'cp949' ? fromKorean(body) : new TextDecoder(code).decode(body);
  if (want) {
    return done(whole(want), want);
  }
  const pair = mark.startsWith('utf-16') ? mark : wide(body);
  if (pair) {
    return done(whole(pair), pair);
  }
  const eight = strict('utf-8', body);
  if (eight !== undefined) {
    return done(eight, 'utf-8');
  }
  const korean = fromKorean(body);
  if (!korean.includes(LOST)) {
    return done(korean, 'cp949');
  }
  const { text, seen } = byLine(body);
  if (seen['utf-8'] && seen.cp949) {
    return done(text, seen['utf-8'] > seen.cp949 ? 'utf-8' : 'cp949', { mixed: true });
  }
  if (count(korean, LOST) > korean.length * 0.02) { // 우리말이 아닐 수도 있다
    const japan = strict('shift_jis', body);
    if (japan && /[\u3041-\u30FE]/.test(japan)) {
      return done(japan, 'shift_jis');
    }
    const china = strict('gb18030', body);
    if (china && !/[\uE000-\uF8FF]/.test(china)) {
      return done(china, 'gb18030');
    }
  }
  return done(text, seen['utf-8'] ? 'utf-8' : 'cp949');
}
