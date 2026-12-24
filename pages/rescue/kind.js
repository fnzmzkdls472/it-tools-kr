// 파일이 실제로 무엇인지. 이름이 아니라 담긴 것을 보고 가린다. 안 열리는 파일의 절반은 깨진 것이 아니라 이름만 다른 것이다
import { salvage } from './salvage.js';
import { read } from './letters.js';

const starts = (bytes, ...marks) => marks.every((n, i) => bytes[i] === n);
const ascii = (bytes, from, to) => Array.from(bytes.subarray(from, to), n => n > 31 && n < 127 ? String.fromCharCode(n) : ' ').join('');

// 앞의 몇 바이트만 보면 아는 것: [무엇, 맞는 확장자, 표시]
const MARKS = [
  ['pdf', 'pdf', b => /^\W{0,8}%PDF-/.test(ascii(b, 0, 16))],
  ['picture', 'png', b => starts(b, 0x89, 0x50, 0x4E, 0x47)],
  ['picture', 'jpg', b => starts(b, 0xFF, 0xD8, 0xFF)],
  ['picture', 'gif', b => ascii(b, 0, 4) === 'GIF8'],
  ['picture', 'webp', b => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP'],
  ['picture', 'heic', b => ascii(b, 4, 8) === 'ftyp' && /hei|mif/.test(ascii(b, 8, 12))],
  ['packed', 'rar', b => ascii(b, 0, 4) === 'Rar!'],
  ['packed', '7z', b => starts(b, 0x37, 0x7A, 0xBC, 0xAF)],
  ['packed', 'alz', b => starts(b, 0x41, 0x4C, 0x5A, 0x01)],
  ['packed', 'egg', b => ascii(b, 0, 4) === 'EGGA'],
  ['packed', 'gz', b => starts(b, 0x1F, 0x8B)],
  ['rtf', 'rtf', b => ascii(b, 0, 5) === '{\\rtf'],
  ['program', 'exe', b => ascii(b, 0, 2) === 'MZ' && b.length > 1000],
];
// 문서 보안 프로그램이 잠근 파일
const LOCKED = /DRMONE|SCDSA|NASCA|FASOO|SOFTCAMP|MARKANY|WATERWALL|DOCUMENT ?SAFER/i;

// 옛 오피스 파일(OLE)은 그 안에 이름이 두 바이트씩 적혀 있다
const INSIDE = [['EncryptedPackage', 'password'], ['Workbook', 'xls'], ['Book', 'xls'], ['WordDocument', 'doc', 'doc'], ['PowerPoint Document', 'ppt', 'ppt'], ['HwpSummaryInformation', 'hwp', 'hwp'], ['__properties_version1.0', 'mail', 'msg']];
function hasName(bytes, name) {
  const codes = Array.from(name, x => x.charCodeAt(0));
  for (let at = bytes.indexOf(codes[0]); at >= 0; at = bytes.indexOf(codes[0], at + 1)) {
    if (codes.every((n, i) => bytes[at + 2 * i] === n && bytes[at + 2 * i + 1] === 0)) {
      return true;
    }
  }
  return false;
}
function insideOle(bytes) {
  const [, is, ext] = INSIDE.find(([name]) => hasName(bytes, name) || hasName(bytes, name.toUpperCase())) ?? ['', 'other'];
  return { is, ext: ext ?? (is === 'xls' ? 'xls' : 'xlsx') };
}

// 얼마나 고르게 흩어져 있는지(0–8). 암호로 뒤섞은 파일은 8에 가깝다
function spread(bytes) {
  const some = bytes.subarray(0, 65536);
  const many = new Uint32Array(256);
  some.forEach(n => many[n] += 1);
  return many.reduce((sum, n) => n ? sum - n / some.length * Math.log2(n / some.length) : sum, 0);
}
function isText(bytes) {
  const some = bytes.subarray(0, 65536);
  const odd = some.reduce((n, b) => n + (b < 9 || (b > 13 && b < 32 && b !== 27) ? 1 : 0), 0);
  if (odd <= some.length * 0.002) {
    return true;
  }
  const { code, text } = read(some.length & 1 ? some.subarray(0, -1) : some); // 두 바이트씩 적은 글에는 0 이 많다
  return code.startsWith('utf-16') && !/(?![\t\n\r])\p{Cc}/u.test(text.slice(0, 2000));
}

// { is, ext: 맞는 확장자 }
// is: empty zeros owner drm password xls doc ppt hwp mail zip pdf picture packed rtf program html xml json text scrambled other
export function kindOf(bytes, name = '') {
  if (!bytes.length) {
    return { is: 'empty' };
  }
  if (/^~\$/.test(name) && bytes.length < 1000) { // 엑셀이 열어 둔 동안만 만드는 작은 파일
    return { is: 'owner' };
  }
  if (LOCKED.test(ascii(bytes, 0, 600))) {
    return { is: 'drm' };
  }
  if (starts(bytes, 0x50, 0x4B, 0x03, 0x04)) {
    return { is: 'zip' };
  }
  if (starts(bytes, 0xD0, 0xCF, 0x11, 0xE0)) {
    return insideOle(bytes);
  }
  const [is, ext] = MARKS.find(([, , found]) => found(bytes)) ?? [];
  if (is) {
    return { is, ext };
  }
  if (bytes[0] === 0x09 && [0, 2, 4, 8].includes(bytes[1]) && bytes[2] < 17 && !bytes[3]) { // 1990년대 엑셀
    return { is: 'xls', ext: 'xls' };
  }
  if (bytes.every(n => n === 0)) {
    return { is: 'zeros' };
  }
  if (isText(bytes)) {
    const head = read(bytes.subarray(0, 6000)).text.trimStart().slice(0, 4000);
    if (/urn:schemas-microsoft-com:office:spreadsheet|progid="Excel\.Sheet"/i.test(head)) {
      return { is: 'xml', ext: 'xls' };
    }
    if (/^<(?:!doctype html|html|\?xml|table|head|meta|style|body|script|div|form|br|!--)/i.test(head)) {
      return { is: 'html', ext: 'html' };
    }
    if (/^MIME-Version:|^From:[^\n]*\n(?:[\w-]+:[^\n]*\n){2}/i.test(head)) { // 웹 화면을 한 파일로 저장한 것
      return { is: 'mht', ext: 'mht' };
    }
    return { is: /^(?:\{\s*"|\[\s*\{\s*")/.test(head) ? 'json' : 'text', ext: 'csv' };
  }
  if (salvage(bytes).pieces.size) { // 앞부분만 사라진 엑셀 파일
    return { is: 'zip' };
  }
  return { is: spread(bytes) > 7.6 && bytes.length > 4000 ? 'scrambled' : 'other' };
}

export const endOf = name => /\.([a-z0-9]{1,10})$/i.exec(name)?.[1].toLowerCase() ?? '';
// 내려받다 만 파일에 브라우저가 붙이는 이름
export const isHalf = name => /\.(?:crdownload|part|partial|download|tmp)$/i.test(name) || /^확인되지 않음 \d+/.test(name);
