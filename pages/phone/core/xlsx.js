// 엑셀 파일(.xlsx)을 만든다. 무슨 표인지는 모른다
// 엑셀 파일은 XML 몇 개를 zip 으로 묶은 것이다. 글뿐이라 크지 않아서 압축하지 않고 담는다(옛 아이폰에는 압축하는 기능이 없다)

export const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// ---- zip
const encoder = new TextEncoder();
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  }
  return c;
});
// before: 앞의 토막까지 센 것. 나누어 셀 때 쓴다
export function crc(bytes, before = 0) {
  let c = ~before;
  for (const byte of bytes) {
    c = CRC[(c ^ byte) & 255] ^ (c >>> 8);
  }
  return ~c >>> 0;
}
// [숫자, 몇 바이트] 들을 작은 자리부터 적는다
export const binary = (...list) => Uint8Array.from(list.flatMap(([n, size]) => Array.from({ length: size }, (_, i) => (n >>> (8 * i)) & 255)));

// files: [[이름, 글이나 파일의 바이트], …]
export function zip(files, now) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const [parts, list] = [[], []]; // 담은 것과, 맨 뒤에 붙일 차례표
  let at = 0;
  const put = (...some) => some.forEach((part) => {
    parts.push(part);
    at += part.length;
  });
  for (const [title, body] of files) {
    const [name, bytes] = [title, body].map(one => (typeof one === 'string' ? encoder.encode(one) : one));
    const same = [[0x0800, 2], [0, 2], [time, 2], [date, 2], [crc(bytes), 4], [bytes.length, 4], [bytes.length, 4], [name.length, 2], [0, 2]];
    list.push(binary([0x02014B50, 4], [20, 2], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
    put(binary([0x04034B50, 4], [20, 2], ...same), name, bytes);
  }
  const start = at;
  put(...list);
  put(binary([0x06054B50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [at - start, 4], [start, 4], [0, 2]));
  return parts;
}

// ---- XML
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const MARKS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = text => String(text).replace(/[^\P{C}\n\t]/gu, '').replace(/[&<>"]/g, mark => MARKS[mark]);
export const letter = n => (n < 26 ? '' : letter(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + n % 26); // 0 은 A, 26 은 AA
export const serial = day => (Date.parse(`${day}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 864e5; // 엑셀은 날짜를 1900년부터 센 날수로 적는다

// 같은 것은 한 번만 적고, 몇 번째인지로 가리킨다
function table(...first) {
  const list = new Map(first.map((one, i) => [one, i]));
  return {
    all: () => [...list.keys()].join(''),
    each: () => [...list],
    get size() {
      return list.size;
    },
    of(one) {
      list.has(one) || list.set(one, list.size);
      return list.get(one);
    },
  };
}

// 모양: { size 글자 크기, bold, color 글자색, fill 바탕색, line 테두리색, align, indent 옆을 띄울 칸 수, wrap 줄 바꿈, num 숫자 꼴 }. 색은 '1B4C9E' 처럼 적는다
function looks() {
  const font = ({ size = 10, bold, color = '15233C' }) => `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>`;
  const fonts = table(font({}));
  const fills = table('<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>');
  const lines = table('<border><left/><right/><top/><bottom/><diagonal/></border>');
  const nums = table();
  const cells = table('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');
  return {
    of(look = {}) {
      const { fill, line, align = '', indent = 0, wrap = false, num } = look;
      const side = name => `<${name} style="thin"><color rgb="FF${line}"/></${name}>`;
      const ids = [
        num ? 164 + nums.of(num) : 0,
        fonts.of(font(look)),
        fill ? fills.of(`<fill><patternFill patternType="solid"><fgColor rgb="FF${fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0,
        line ? lines.of(`<border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border>`) : 0,
      ];
      return cells.of(`<xf numFmtId="${ids[0]}" fontId="${ids[1]}" fillId="${ids[2]}" borderId="${ids[3]}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment${align && ` horizontal="${align}"`} vertical="center"${indent ? ` indent="${indent}"` : ''}${wrap ? ' wrapText="1"' : ''}/></xf>`);
    },
    xml() {
      const formats = nums.size ? `<numFmts count="${nums.size}">${nums.each().map(([num, i]) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(num)}"/>`).join('')}</numFmts>` : '';
      return `${HEAD}<styleSheet xmlns="${MAIN}">${formats}<fonts count="${fonts.size}">${fonts.all()}</fonts><fills count="${fills.size}">${fills.all()}</fills><borders count="${lines.size}">${lines.all()}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${cells.size}">${cells.all()}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    },
  };
}

// sheets: [{ name 시트 이름, cols: [칸의 너비(글자 수), …], rows: [{ h 높이(pt), cells: [칸, …] }, …], merges: ['A1:H1', …],
//           freeze: 위에 붙박아 둘 줄 수, repeat: 쪽마다 다시 찍을 줄 [처음, 끝], wide: 가로로 뽑을지 }]
// 칸은 값이거나 [값, 모양] 이다. 값은 글, 숫자, null, { day: '2027-01-08' }, { f: 'SUM(A1:A3)', v: 셈한 값 }
export function xlsx(sheets, now = new Date()) {
  const [style, words] = [looks(), table()];
  let said = 0; // 글이 든 칸의 수
  const text = (str) => {
    said++;
    return `t="s"><v>${words.of(`<si><t xml:space="preserve">${esc(str)}</t></si>`)}</v>`;
  };
  const cell = (one, x, y) => {
    const [value, look] = Array.isArray(one) ? one : [one];
    const head = `<c r="${letter(x)}${y}"${look ? ` s="${style.of(look)}"` : ''} `;
    if (value === null || value === undefined || value === '') {
      return look ? `${head}/>` : '';
    }
    if (typeof value === 'number') {
      return `${head}><v>${value}</v></c>`;
    }
    if (value.day) {
      return `${head}><v>${serial(value.day)}</v></c>`;
    }
    if (value.f) {
      return `${head}${typeof value.v === 'string' ? 't="str"' : ''}><f>${esc(value.f)}</f><v>${esc(value.v)}</v></c>`;
    }
    return `${head}${text(value)}</c>`;
  };
  const sheet = ({ cols, rows, merges = [], freeze = 0, wide = false }) => [
    `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`,
    `<sheetViews><sheetView showGridLines="0" workbookViewId="0">${freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freeze + 1}" sqref="A${freeze + 1}"/>` : ''}</sheetView></sheetViews>`,
    '<sheetFormatPr defaultRowHeight="18"/>',
    `<cols>${cols.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>`,
    `<sheetData>${rows.map(({ h = 18, cells }, i) => `<row r="${i + 1}" ht="${h}" customHeight="1">${cells.map((one, x) => cell(one, x, i + 1)).join('')}</row>`).join('')}</sheetData>`,
    merges.length ? `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` : '',
    '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.55" header="0.3" footer="0.3"/>',
    `<pageSetup paperSize="9" orientation="${wide ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter></worksheet>`,
  ].join('');

  const made = sheets.map(sheet); // 모양과 글을 모으므로 먼저 만든다
  const names = sheets.map(({ repeat }, i) => (repeat ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(sheets[i].name).replace(/'/g, '\'\'')}'!$${repeat[0]}:$${repeat[1]}</definedName>` : '')).join('');
  const link = (id, type, target) => `<Relationship Id="rId${id}" Type="${OFFICE}/${type}" Target="${target}"/>`;
  const links = list => `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${list.join('')}</Relationships>`;
  const kind = (part, type) => `<Override PartName="/xl/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml"/>`;
  return new Blob(zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${kind('workbook', 'sheet.main')}${made.map((_, i) => kind(`worksheets/sheet${i + 1}`, 'worksheet')).join('')}${kind('styles', 'styles')}${kind('sharedStrings', 'sharedStrings')}</Types>`],
    ['_rels/.rels', links([link(1, 'officeDocument', 'xl/workbook.xml')])],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${sheets.map(({ name }, i) => `<sheet name="${esc(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${names && `<definedNames>${names}</definedNames>`}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', links([...made.map((_, i) => link(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)), link(made.length + 1, 'styles', 'styles.xml'), link(made.length + 2, 'sharedStrings', 'sharedStrings.xml')])],
    ...made.map((xml, i) => [`xl/worksheets/sheet${i + 1}.xml`, xml]),
    ['xl/styles.xml', style.xml()],
    ['xl/sharedStrings.xml', `${HEAD}<sst xmlns="${MAIN}" count="${said}" uniqueCount="${words.size}">${words.all()}</sst>`],
  ], now), { type: TYPE });
}

// 시트 이름에 못 쓰는 글자를 빼고 31자까지만 쓴다. 이미 쓴 이름이면 뒤에 숫자를 붙인다
export function sheetNames(list) {
  const used = [];
  return list.map((text) => {
    const bare = text.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s']+|[\s']+$/g, '').slice(0, 27) || '시트';
    let name = bare;
    for (let n = 2; used.includes(name.toLowerCase()); n++) {
      name = `${bare} ${n}`;
    }
    used.push(name.toLowerCase());
    return name;
  });
}
