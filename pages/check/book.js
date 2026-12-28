// 엑셀 파일을 읽어 시트와 칸, 계산식으로 만든다. 무엇이 틀렸는지는 모른다(그것은 look-*.js 가 본다)
import { COLS, ROWS, column, parse, pin } from './formula.js';
import { openZip } from './zip.js';

export const [EMPTY, NUMBER, TEXT, BOOL, ERROR] = [0, 1, 2, 3, 4];

// ---- XML
const SIGNS = { lt: '<', gt: '>', amp: '&', quot: '"', apos: '\'' };
export function plain(text) {
  return text.includes('&') ? text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, ten, name) => name ? SIGNS[name] ?? all : String.fromCodePoint(hex ? Number.parseInt(hex, 16) : Number(ten))) : text;
}
// 엑셀은 글자 안의 줄바꿈 같은 것을 _x000D_ 로 적기도 한다
export const words = text => plain(text).replace(/_x([0-9A-F]{4})_/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));

export function attrs(text) {
  const all = {};
  for (const [, name, a, b] of text.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    all[name.replace(/^\w+:/, '')] ??= plain(a ?? b);
  }
  return all;
}
// 안에 같은 이름이 겹치지 않는 꼬리표들: [[속성, 속], …]
export function tags(xml, name) {
  return Array.from(xml.matchAll(new RegExp(`<${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${name}>)`, 'g')), ([, a, inside]) => [attrs(a), inside ?? '']);
}
const inner = (xml, name) => new RegExp(`<${name}\\b[^>]*?(?:/>|>([\\s\\S]*?)</${name}>)`).exec(xml)?.[1] ?? '';

// <x:row> 처럼 앞에 이름을 붙여 적는 프로그램이 있다. 엑셀의 조각과 파일 목록에 붙은 것을 찾는다
export const OWN = /xmlns:(\w+)="http:\/\/(?:(?:schemas\.openxmlformats\.org|purl\.oclc\.org\/ooxml)\/spreadsheetml\/(?:2006\/)?main|schemas\.openxmlformats\.org\/package\/2006\/(?:content-types|relationships))"/;
// 글로 푼다. 앞에 붙은 이름은 뗀다
function reader(files) {
  const letters = { 8: new TextDecoder(), 16: new TextDecoder('utf-16le') };
  return (path) => {
    const file = files.get(path.toLowerCase());
    if (!file) {
      return '';
    }
    const bytes = file.read();
    const text = letters[bytes[0] === 0xFF && bytes[1] === 0xFE ? 16 : 8].decode(bytes);
    const prefix = OWN.exec(text.slice(0, 3000))?.[1];
    return prefix ? text.replaceAll(`<${prefix}:`, '<').replaceAll(`</${prefix}:`, '</') : text;
  };
}

// 'xl/worksheets/sheet1.xml' 옆의 '../tables/table1.xml' 이 어디인지
export function beside(path, target) {
  if (target.startsWith('/')) {
    return target.slice(1);
  }
  const way = path.split('/').slice(0, -1);
  target.split('/').forEach((step) => {
    if (step === '..') {
      way.pop();
    }
    else if (step !== '.') {
      way.push(step);
    }
  });
  return way.join('/');
}
function relations(read, path) {
  const at = path.lastIndexOf('/') + 1;
  const list = tags(read(`${path.slice(0, at)}_rels/${path.slice(at)}.rels`), 'Relationship').map(([x]) => ({
    id: x.Id,
    type: (x.Type ?? '').split('/').pop(),
    outside: x.TargetMode === 'External',
    path: x.TargetMode === 'External' ? x.Target : beside(path, x.Target ?? ''),
  }));
  return Object.assign(list, { of: id => list.find(x => x.id === id)?.path ?? '', kind: type => list.filter(x => x.type === type).map(x => x.path) });
}

// ---- 못 여는 파일. 까닭마다 할 말이 다르다(words.js 의 SHUT)
export class Shut extends Error {}
const shut = why => new Shut(why);

export function refuse(bytes) {
  if (bytes.length < 100) {
    return shut('empty');
  }
  const head = Array.from(bytes.subarray(0, 600), n => (n > 31 && n < 127 ? String.fromCharCode(n) : ' ')).join('');
  if (/DRMONE|SCDSA|NASCA|FASOO|SOFTCAMP|MARKANY|WATERWALL|DOCUMENT ?SAFER/i.test(head)) {
    return shut('drm');
  }
  if (bytes[0] === 0xD0 && bytes[1] === 0xCF) { // 옛 형식(.xls)이거나 암호를 건 새 형식이다. 안의 이름은 두 바이트씩 적혀 있다
    const name = Array.from('EncryptedPackage', c => c.charCodeAt(0));
    const [first] = name;
    for (let i = 0; i < bytes.length - 40; i++) {
      if (bytes[i] === first && name.every((n, k) => bytes[i + 2 * k] === n && !bytes[i + 2 * k + 1])) {
        return shut('password');
      }
    }
    return shut('xls');
  }
  if (/urn:schemas-microsoft-com:office:spreadsheet|progid="Excel\.Sheet"/i.test(head)) {
    return shut('xml');
  }
  return shut(/^\W*%PDF-/.test(head) ? 'pdf' : /^\W*<(?:!doctype|html|\?xml|table|head|meta|style)/i.test(head) ? 'html' : 'other');
}

// ---- 모양: 숫자를 어떻게 보이는지
const CODES = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 41: '#,##0', 42: '#,##0', 43: '#,##0.00', 44: '#,##0.00', 49: '@' };
const zerosIn = part => (/^\s*0[0-]*0\s*$/.test(part) ? part.replace(/[^0]/g, '').length : 0); // '0000': 7 이 0007 로 보인다. 사번이나 우편번호다. '000000-0000000' 은 주민등록번호다
// 서식대로 앞의 0 을 채운다. zeros: 자릿수. 값에 따라 다르면 [나누는 수, 그보다 작을 때, 클 때]
export function padded(value, zeros) {
  const size = typeof zeros === 'number' ? zeros : zeros[value > zeros[0] ? 2 : 1];
  return size ? String(value).padStart(size, '0') : value;
}
// { date: 날짜나 시각인지, text: 글자 칸인지, places: 보이는 소수점 자리. 정해 두지 않았으면 undefined, zeros: 앞에 0 을 채워 보이는 자릿수 }
export function look(code) {
  const [first, second = ''] = code.replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '').split(';');
  // 사업자등록번호와 주민등록번호를 한 칸에 적는 '[>9999999999]000000-0000000;000-00-00000'
  const [, sign, edge] = /\[([<>])=?(\d+)\]/.exec(code) ?? [];
  const sizes = edge ? (sign === '<' ? [first, second] : [second, first]).map(zerosIn) : [];
  if (sizes.some(Boolean)) {
    return { places: 0, zeros: [Number(edge), ...sizes] };
  }
  if (first.trim() === '@') {
    return { text: true };
  }
  if (/^\s*(?:General|G\/표준)?\s*$/i.test(first)) {
    return {};
  }
  if (/[ymdhs]|\[h/i.test(first.replace(/General|G\/표준/gi, ''))) {
    return { date: true };
  }
  if (/E[+-]|\?\/|General|G\/표준/i.test(first)) {
    return {};
  }
  if (zerosIn(first)) {
    return { places: 0, zeros: zerosIn(first) };
  }
  const thousands = /,+(?=[^0#?,]*$)/.exec(first.split('.')[0]) && !/[0#?],[0#?]/.test(first) ? 3 : /,(?=\s*$)/.test(first) ? 3 : 0;
  return { places: (/\.([0#?]+)/.exec(first)?.[1].length ?? 0) + (first.includes('%') ? 2 : 0) - thousands };
}
function readStyles(xml) {
  const codes = new Map(Object.entries(CODES).map(([id, code]) => [Number(id), code]));
  tags(inner(xml, 'numFmts'), 'numFmt').forEach(([x]) => codes.set(Number(x.numFmtId), x.formatCode ?? ''));
  const known = new Map();
  const list = tags(inner(xml, 'cellXfs'), 'xf').map(([x]) => {
    const id = Number(x.numFmtId ?? 0);
    if (!known.has(id)) {
      known.set(id, codes.has(id) ? look(codes.get(id)) : { date: (id > 13 && id < 37) || (id > 44 && id < 48) || (id > 49 && id < 59) });
    }
    return known.get(id);
  });
  return { list, count: list.length, named: Number(attrs(/<cellStyles\b([^>]*)>/.exec(xml)?.[1] ?? '').count ?? 0) };
}

// 새 엑셀의 오류(#SPILL!, #CALC!)와 칸 안에 넣은 그림은 옛 엑셀을 위해 #VALUE! 로 적혀 있고, 진짜 값은 따로 있다.
// 칸의 vm 번호 → metadata.xml 의 묶음 → rdrichvalue.xml 의 값 → 그 값의 모양이 _error 이면 errorType 이 오류 번호다
const CODE = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '', '#SPILL!', '#CONNECT!', '#BLOCKED!', '#UNKNOWN!', '#FIELD!', '#CALC!'];
function readRich(read, near) {
  const [meta, values, shapes] = ['sheetMetadata', 'rdRichValue', 'rdRichValueStructure'].map(kind => read(near.kind(kind)[0] ?? ''));
  const types = tags(inner(meta, 'metadataTypes'), 'metadataType').map(([x]) => x.name);
  const [, future] = tags(meta, 'futureMetadata').find(([x]) => x.name === 'XLRICHVALUE') ?? ['', ''];
  const at = tags(future, 'bk').map(([, x]) => Number(/:rvb\b[^>]*\bi="(\d+)"/.exec(x)?.[1] ?? -1));
  const place = tags(shapes, 's').map(([x, body]) => x.t === '_error' ? tags(body, 'k').findIndex(([k]) => k.n === 'errorType') : -1);
  const real = tags(values, 'rv').map(([x, body]) => {
    const n = place[Number(x.s)] ?? -1;
    return n < 0 ? '' : CODE[Number(tags(body, 'v')[n]?.[1])] || '#VALUE!'; // 빈 글자는 오류가 아니다(그림이나 자료 묶음)
  });
  return tags(inner(meta, 'valueMetadata'), 'bk').map(([, x]) => {
    const [rc] = tags(x, 'rc')[0] ?? [];
    return rc && types[Number(rc.t) - 1] === 'XLRICHVALUE' ? real[at[Number(rc.v)]] : undefined;
  });
}

// ---- 시트 하나
const STEP = 4000; // 칸을 이만큼 읽을 때마다 화면이 쉴 틈을 준다
async function readSheet(xml, { strings, formulas, keep, rich, rest }) {
  const at = xml.indexOf('<sheetData');
  const end = xml.indexOf('</sheetData>', at);
  const cells = at < 0 || end < 0 ? '' : xml.slice(at, end);
  const sheet = { row: [], col: [], kind: [], value: [], style: [], formula: [], cols: new Map(), hiddenRows: new Set(), waiting: 0, blank: 0, tail: 0, tailRows: 0, lastRow: 0, lastCol: 0, farRow: 0 };
  const [shared, filled] = [new Map(), []];
  let [row, col, n] = [0, 0, 0];
  const push = (kind, value, style, formula) => {
    const i = sheet.row.length;
    sheet.row.push(row);
    sheet.col.push(col);
    sheet.kind.push(kind);
    sheet.value.push(value);
    sheet.style.push(style);
    sheet.formula.push(formula);
    sheet.cols.has(col) ? sheet.cols.get(col).push(i) : sheet.cols.set(col, [i]);
    [sheet.tail, sheet.tailRows, sheet.lastRow, sheet.lastCol] = [0, 0, Math.max(sheet.lastRow, row), Math.max(sheet.lastCol, col)];
  };
  for (const [, line, head, body] of cells.matchAll(/<row\b([^>]*)>|<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    n += 1;
    if (n % STEP === 0) {
      await rest();
    }
    if (line !== undefined) {
      const r = /\br="(\d+)"/.exec(line);
      row = r ? Number(r[1]) : row + 1;
      col = 0;
      sheet.tailRows += 1;
      sheet.farRow = row;
      if (/\bhidden="(?:1|true)"/.test(line)) {
        sheet.hiddenRows.add(row);
      }
      continue;
    }
    const where = /\br="([A-Z]+)\d+"/.exec(head);
    col = where ? column(where[1]) : col + 1;
    const style = Number(/\bs="(\d+)"/.exec(head)?.[1] ?? 0);
    if (!body) {
      sheet.blank += 1;
      sheet.tail += 1;
      continue;
    }
    const type = /\bt="(\w+)"/.exec(head)?.[1] ?? 'n';
    const [f, v] = [/<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(body), /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)];
    let formula = -1;
    if (f) {
      const [how, group] = [/\bt="(\w+)"/.exec(f[1])?.[1], /\bsi="(\d+)"/.exec(f[1])?.[1]];
      const text = plain(f[2] ?? '').trim();
      if (text || how === 'dataTable') {
        formula = keep(parse(how === 'dataTable' ? 'TABLE()' : text, row, col));
        if (how === 'shared') {
          shared.set(group, formula);
        }
      }
      else if (how === 'shared') {
        formula = shared.get(group) ?? -1;
      }
      if (how === 'array' || how === 'dataTable') {
        const [a, b] = (/\bref="([^"]+)"/.exec(f[1])?.[1] ?? '').split(':');
        if (b && formula >= 0) { // 여러 칸에 걸친 계산식. 첫 칸 말고는 값만 적혀 있다
          const [r1, c1, r2, c2] = [a, b].flatMap(x => [Number(x.replace(/\D/g, '')), column(x.replace(/[^A-Z]/gi, ''))]);
          filled.push({ area: { r1, c1, r2, c2 }, formula, row, col });
        }
      }
    }
    if (type === 'inlineStr') {
      push(TEXT, words(Array.from(body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g), ([, t]) => t).join('')), style, formula);
    }
    else if (!v || (type !== 'str' && !v[1].trim())) { // 파이썬 같은 프로그램은 계산하지 않은 식에 빈 <v></v> 를 적는다
      if (f) {
        push(type === 'str' ? TEXT : EMPTY, '', style, formula);
        sheet.waiting += type === 'str' ? 0 : 1; // 한 번도 계산하지 않고 저장한 파일
      }
      else {
        sheet.blank += 1;
        sheet.tail += 1;
      }
    }
    else if (type === 's') {
      push(TEXT, strings[Number(v[1])] ?? '', style, formula);
    }
    else if (type === 'str') {
      push(TEXT, words(v[1]), style, formula);
    }
    else if (type === 'e') {
      const real = rich[Number(/\bvm="(\d+)"/.exec(head)?.[1] ?? 0) - 1];
      real === '' ? push(TEXT, '그림', style, formula) : push(ERROR, real ?? plain(v[1]), style, formula);
    }
    else if (type === 'b') {
      push(BOOL, v[1] === '1' || v[1] === 'true', style, formula);
    }
    else if (type === 'd') {
      push(NUMBER, Date.parse(`${v[1].slice(0, 10)}T00:00:00Z`) / 864e5 + 25569, style, formula);
    }
    else {
      push(NUMBER, Number(v[1]), style, formula);
    }
  }
  inOrder(sheet);
  filled.forEach(({ area, formula, ...first }) => {
    const one = keep(pin(formulas[formula], first.row, first.col));
    within(sheet, area, (i) => {
      if (sheet.formula[i] < 0) {
        sheet.formula[i] = one;
      }
    });
  });
  return Object.assign(sheet, { head: at < 0 ? xml : xml.slice(0, at), foot: end < 0 ? '' : xml.slice(end) });
}

// 줄 차례로 적지 않는 프로그램도 있다. 반씩 줄여 가며 찾으려면 차례가 맞아야 한다
function inOrder(sheet) {
  const { row, col } = sheet;
  if (row.every((r, i) => !i || row[i - 1] < r || (row[i - 1] === r && col[i - 1] < col[i]))) {
    return;
  }
  const list = row.map((_, i) => i).sort((a, b) => row[a] - row[b] || col[a] - col[b]);
  ['row', 'col', 'kind', 'value', 'style', 'formula'].forEach((name) => {
    const old = sheet[name];
    sheet[name] = list.map(i => old[i]);
  });
  sheet.cols = new Map();
  sheet.col.forEach((c, i) => sheet.cols.has(c) ? sheet.cols.get(c).push(i) : sheet.cols.set(c, [i]));
}

// 시트에서 칸 말고 볼 것: 조건부 서식, 데이터 유효성, 합친 칸, 숨은 열
function readRest(sheet) {
  const { head, foot } = sheet;
  const formulas = (xml, tag) => tags(xml, tag).map(([, text]) => plain(text));
  sheet.rules = tags(foot, 'conditionalFormatting').map(([x, body]) => ({ at: x.sqref ?? '', count: (body.match(/<cfRule\b/g) ?? []).length, formulas: formulas(body, 'formula') }));
  sheet.checks = tags(foot, 'dataValidation').map(([x, body]) => ({ at: x.sqref ?? '', formulas: [...formulas(body, 'formula1'), ...formulas(body, 'formula2')] }));
  tags(foot, 'x14:conditionalFormatting').forEach(([, body]) => sheet.rules.push({ at: inner(body, 'xm:sqref'), count: (body.match(/<x14:cfRule\b/g) ?? []).length, formulas: formulas(body, 'xm:f') }));
  tags(foot, 'x14:dataValidation').forEach(([, body]) => sheet.checks.push({ at: inner(body, 'xm:sqref'), formulas: formulas(body, 'xm:f') }));
  sheet.hiddenCols = tags(inner(head, 'cols'), 'col').filter(([x]) => x.hidden === '1' || x.hidden === 'true').map(([x]) => [Number(x.min), Number(x.max)]);
  sheet.merges = tags(foot, 'mergeCell').map(([x]) => { // 합친 칸. [위, 왼쪽, 아래, 오른쪽], 0부터
    const [a, b = a] = (x.ref ?? 'A1').split(':').map(s => [Number(s.replace(/\D/g, '')) - 1, column(s.replace(/[^A-Z]/gi, '')) - 1]);
    return [...a, ...b];
  });
  sheet.showsFormulas = /<sheetView\b[^>]*\bshowFormulas="(?:1|true)"/.test(head);
  sheet.filtered = /<filterColumn\b/.test(foot) || /<sheetPr\b[^>]*\bfilterMode="(?:1|true)"/.test(head);
  delete sheet.head;
  delete sheet.foot;
}

// 시트에 얹은 그림과 도형. 넓이가 없는 것은 눈에 보이지 않는다
function readObjects(xml) {
  const count = tag => (xml.match(new RegExp(`<xdr:${tag}\\b(?!:)`, 'g')) ?? []).length;
  const thin = /<a:ext\b[^>]*\bc[xy]="0"[^>]*\bc[xy]="0"|<xdr:ext\b[^>]*\bc[xy]="0"[^>]*\bc[xy]="0"/;
  const boxes = xml.split(/<xdr:(?:twoCell|oneCell|absolute)Anchor\b/).slice(1);
  const unseen = boxes.filter(x => /<xdr:cNvPr\b[^>]*\bhidden="1"/.test(x) || thin.test(x)).length;
  return { all: boxes.length, pictures: count('pic'), shapes: count('sp') + count('cxnSp'), charts: count('graphicFrame'), unseen };
}

// 파일을 연다. tell(몇 번째 시트, 모두 몇 장, 이름) 을 부르며 읽고, rest() 로 화면에 쉴 틈을 준다
export async function openBook(bytes, { tell = () => {}, rest = async () => {} } = {}) {
  let files;
  try {
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4B) { // 'PK' 로 시작하지 않으면 묶음이 아니다. 옛 형식(.xls) 안에도 작은 묶음이 들어 있어서 먼저 본다
      throw new Error('zip');
    }
    files = openZip(bytes);
  }
  catch {
    throw refuse(bytes);
  }
  const read = reader(files);
  const has = path => files.has(path.toLowerCase());
  const root = relations(read, '').kind('officeDocument')[0] ?? 'xl/workbook.xml';
  if (!has(root) || !/workbook[^/]*\.xml$/i.test(root)) {
    const other = [['xlsb', () => has('xl/workbook.bin') || /\.bin$/i.test(root)], ['docx', () => has('word/document.xml')], ['pptx', () => has('ppt/presentation.xml')], ['ods', () => /opendocument\.spreadsheet/.test(read('mimetype'))], ['hwpx', () => /hwp/.test(read('mimetype'))], ['numbers', () => has('index/document.iwa') || has('index.zip')]].find(([, is]) => is());
    throw shut(other ? other[0] : 'other');
  }
  const top = read(root);
  const near = relations(read, root);
  const strings = tags(read(near.kind('sharedStrings')[0] ?? ''), 'si').map(([, x]) => words(Array.from(x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g), ([, t]) => t ?? '').join('')));
  const styles = readStyles(read(near.kind('styles')[0] ?? ''));
  const rich = readRich(read, near);

  // 같은 모양의 계산식은 한 번만 담는다
  const [formulas, ids] = [[], new Map()];
  const keep = (one) => {
    if (!ids.has(one.key)) {
      ids.set(one.key, formulas.length);
      formulas.push(one);
    }
    return ids.get(one.key);
  };

  const list = tags(inner(top, 'sheets'), 'sheet').map(([x]) => ({ name: x.name ?? '', state: x.state ?? 'visible', path: near.of(x.id) }));
  if (!list.length || list.some(x => !files.has(x.path.toLowerCase()))) { // 못 본 시트가 있는데 다 본 것처럼 말하면 안 된다
    throw shut('torn');
  }
  const [sheets, tables] = [[], []];
  for (const [i, one] of list.entries()) {
    tell(i, list.length, one.name);
    await rest();
    const xml = /chartsheet|dialogsheet|macrosheet/i.test(one.path) ? '' : read(one.path);
    const sheet = Object.assign(await readSheet(xml, { strings, formulas, keep, rich, rest }), one, { index: i, size: files.get(one.path.toLowerCase())?.packed ?? 0, long: xml.length });
    readRest(sheet);
    const by = relations(read, one.path);
    sheet.objects = by.kind('drawing').map(path => ({ path, ...readObjects(read(path)) }))[0] ?? { all: 0, pictures: 0, shapes: 0, charts: 0, unseen: 0 };
    sheet.notes = by.kind('comments').reduce((sum, path) => sum + (read(path).match(/<comment\b/g) ?? []).length, 0);
    by.kind('table').forEach((path) => {
      const xml = read(path);
      const x = attrs(/<table\b([^>]*)>/.exec(xml)?.[1] ?? '');
      const [a, b] = (x.ref ?? 'A1:A1').split(':').map(s => [Number(s.replace(/\D/g, '')), column(s.replace(/[^A-Z]/gi, ''))]);
      tables.push({ name: x.displayName ?? x.name ?? '', sheet: i, r1: a[0], c1: a[1], r2: (b ?? a)[0], c2: (b ?? a)[1], head: Number(x.headerRowCount ?? 1), foot: Number(x.totalsRowCount ?? 0), columns: tags(inner(xml, 'tableColumns'), 'tableColumn').map(([y]) => words(y.name ?? '')) });
    });
    sheets.push(sheet);
  }

  // 다른 파일과의 연결. 계산식의 [1] 은 이 차례의 첫째 것이다
  const links = tags(inner(top, 'externalReferences'), 'externalReference').map(([x]) => {
    const path = near.of(x.id);
    const to = relations(read, path).find(y => /externalLinkPath|externalLink|oleObject/i.test(y.type))?.path ?? '';
    let file = to;
    try {
      file = decodeURIComponent(to);
    }
    catch {
      // 글자가 깨진 주소는 있는 그대로 보인다
    }
    return { path, file: file.replace(/^file:\/\/\/?/i, ''), size: files.get(path.toLowerCase())?.packed ?? 0 };
  });
  const calc = attrs(/<calcPr\b([^>]*)>/.exec(top)?.[1] ?? '');
  const yes = x => x === '1' || x === 'true';
  const core = read('docProps/core.xml');
  return {
    size: bytes.length,
    files: Array.from(files.values(), ({ name, size, packed }) => ({ name, size, packed })),
    sheets,
    formulas,
    styles,
    tables,
    links,
    names: tags(inner(top, 'definedNames'), 'definedName').map(([x, text]) => ({ name: x.name ?? '', hidden: yes(x.hidden), sheet: x.localSheetId === undefined ? -1 : Number(x.localSheetId), text: plain(text) })),
    manual: calc.calcMode === 'manual',
    stale: yes(calc.fullCalcOnLoad), // 열 때 다시 계산하라고 적힌 파일. 담긴 값은 아직 엑셀이 계산한 것이 아니다
    asShown: calc.fullPrecision === '0' || calc.fullPrecision === 'false',
    loops: yes(calc.iterate),
    late: yes(attrs(/<workbookPr\b([^>]*)>/.exec(top)?.[1] ?? '').date1904), // 날짜를 1904년부터 세는 파일(옛 맥에서 만든 것)
    macros: has('xl/vbaProject.bin'),
    charts: Array.from(files.values()).filter(({ name }) => /^xl\/charts\/chart[^/]*\.xml$/i.test(name)).map(({ name }) => ({ name, formulas: Array.from(read(name).matchAll(/<(?:c:)?f>([\s\S]*?)<\/(?:c:)?f>/g), ([, f]) => plain(f)) })),
    pivots: Array.from(files.values()).filter(({ name }) => /^xl\/pivotCache\/pivotCacheDefinition[^/]*\.xml$/i.test(name)).map(({ name }) => ({ name, outside: relations(read, name).some(x => x.outside) })),
    people: ['dc:creator', 'cp:lastModifiedBy'].map(tag => words(inner(core, tag))).filter((x, i, all) => x && all.indexOf(x) === i),
  };
}

// ---- 칸 찾기
// 열마다 위에서 아래로 적혀 있으므로 반씩 줄여 가며 찾는다. 그 열에서 줄이 row 이상인 첫 자리
export function from(sheet, list, row) {
  let [a, b] = [0, list.length];
  while (a < b) {
    const m = (a + b) >> 1;
    sheet.row[list[m]] < row ? (a = m + 1) : (b = m);
  }
  return a;
}
export function find(sheet, row, col) {
  const list = sheet.cols.get(col);
  if (!list) {
    return -1;
  }
  const i = list[from(sheet, list, row)];
  return i !== undefined && sheet.row[i] === row ? i : -1;
}
// 어떤 칸들만 골라 열마다 모아 둔다. 오류 칸처럼 드문 것을 큰 자리에서 빨리 찾으려고 쓴다
export function gather(sheet, test) {
  const cols = new Map();
  sheet.cols.forEach((list, col) => {
    const some = list.filter(i => test(i));
    some.length && cols.set(col, some);
  });
  return cols;
}
// 자리 안의 칸을 하나씩 부른다(골라 둔 cols 를 주면 그 가운데서만). fn 이 true 를 주면 그만둔다
export function within(sheet, { r1, c1, r2, c2 }, fn, cols = sheet.cols) {
  const wide = c2 - c1 > cols.size ? Array.from(cols.keys()).filter(c => c >= c1 && c <= c2) : undefined;
  for (let k = 0; k < (wide ? wide.length : c2 - c1 + 1); k++) {
    const list = cols.get(wide ? wide[k] : c1 + k);
    if (!list) {
      continue;
    }
    for (let i = from(sheet, list, r1); i < list.length && sheet.row[list[i]] <= r2; i++) {
      if (fn(list[i])) {
        return true;
      }
    }
  }
  return false;
}
export const whole = { r1: 1, c1: 1, r2: ROWS, c2: COLS };
