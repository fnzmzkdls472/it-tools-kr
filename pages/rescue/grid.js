// 줄과 칸으로 된 표를 엑셀 파일로 적는다. 줄이 아주 많아도 나누어 적어서 기억 자리를 적게 쓴다
import { pack } from '../mask/pack.js';
import { letter, sheetNames } from '../phone/core/xlsx.js';
import { BOOK, HEAD, MAIN, contents, relation, relsXml } from './package.js';
import { SPACES, esc } from './xml.js';

export const ROWS = 1000000; // 시트 하나에 담을 줄. 엑셀은 1,048,576줄까지 받는다
export const BATCH = 2000; // 줄 묶음 하나
const LONG = 32767;
const ODD = /(?![\t\n\r])\p{Cc}|[\uFFFE\uFFFF]/gu;
const FONT = '<name val="맑은 고딕"/><family val="3"/><charset val="129"/>';

// 숫자 꼴마다 모양을 하나씩 둔다. 0 보통, 1 제목 줄, 2 글자
function styles() {
  const forms = new Map([['', 0], ['@', 2]]);
  return {
    of(form) {
      forms.has(form) || forms.set(form, forms.size + 1);
      return forms.get(form);
    },
    xml() {
      const list = Array.from(forms.keys()).slice(2);
      const xf = (num, more = '') => `<xf numFmtId="${num}" fontId="0" fillId="0" borderId="0" xfId="0"${num ? ' applyNumberFormat="1"' : ''}${more}/>`;
      return [
        `${HEAD}<styleSheet xmlns="${MAIN}">`,
        list.length ? `<numFmts count="${list.length}">${list.map((form, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(form)}"/>`).join('')}</numFmts>` : '',
        `<fonts count="2"><font><sz val="11"/>${FONT}</font><font><b/><sz val="11"/>${FONT}</font></fonts>`,
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9F0FB"/><bgColor indexed="64"/></patternFill></fill></fills>',
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
        `<cellXfs count="${3 + list.length}">${xf(0)}<xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>${xf(49)}${list.map((_, i) => xf(164 + i)).join('')}</cellXfs>`,
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      ].join('');
    },
  };
}

// 같은 글은 한 번만 적고 번호로 부른다
function wordList() {
  const all = new Map();
  let said = 0;
  return {
    of(text) {
      said += 1;
      let n = all.get(text);
      if (n === undefined) {
        n = all.size;
        all.set(text, n);
      }
      return n;
    },
    * xml() {
      yield `${HEAD}<sst xmlns="${MAIN}" count="${said}" uniqueCount="${all.size}">`;
      let some = [];
      for (const text of all.keys()) {
        const safe = esc(text.slice(0, LONG).replace(ODD, ''));
        some.push(/^\s|\s$|\n/.test(safe) ? `<si><t xml:space="preserve">${safe}</t></si>` : `<si><t>${safe}</t></si>`);
        if (some.length > 5000) {
          yield some.join('');
          some = [];
        }
      }
      yield `${some.join('')}</sst>`;
    },
  };
}

// 시트 하나의 글을 차례로 준다. batches: 줄 묶음을 차례로 주는 것(여러 시트가 이어서 쓴다)
async function* sheetXml({ columns, head, top, merges, count, calm, paper }, batches, { look, words }) {
  const names = columns.map((_, i) => letter(i));
  const marks = columns.map(({ form, type }) => look.of(form || (type === 'text' || type === 'zero' ? '@' : '')));
  const text = look.of('@');
  const last = `${letter(Math.max(columns.length - 1, 0))}${count}`;
  let row = 0;
  const line = (cells, title) => {
    row += 1;
    let some = `<row r="${row}">`;
    for (let i = 0; i < cells.length && i < names.length; i++) {
      const value = cells[i];
      if (value === '' || value === null || value === undefined) {
        continue;
      }
      if (typeof value === 'number') {
        const style = title ? 1 : marks[i] === text ? 0 : marks[i];
        some += `<c r="${names[i]}${row}"${style ? ` s="${style}"` : ''}><v>${value}</v></c>`;
      }
      else {
        const style = title ? 1 : marks[i] === text ? text : 0;
        some += `<c r="${names[i]}${row}"${style ? ` s="${style}"` : ''} t="s"><v>${words.of(value)}</v></c>`;
      }
    }
    return `${some}</row>`;
  };
  yield [
    `${HEAD}<worksheet xmlns="${MAIN}">${paper ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ''}<sheetViews><sheetView workbookViewId="0">`,
    head >= 0 && head < 30 && !calm ? `<pane ySplit="${head + 1}" topLeftCell="A${head + 2}" activePane="bottomLeft" state="frozen"/>` : '',
    '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="16.5"/>',
    columns.length ? `<cols>${columns.map(({ wide }, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(6, Math.min(50, wide + 2)).toFixed(1)}" customWidth="1"/>`).join('')}</cols>` : '',
    '<sheetData>',
    top ? line(top, true) : '',
  ].join('');
  for (let left = top ? count - 1 : count; left > 0;) {
    const { value: rows, done } = await batches.next();
    left -= done ? left : rows.length;
    yield done ? '' : rows.map(cells => line(cells, !top && row === head)).join('');
  }
  yield [
    '</sheetData>',
    head >= 0 && count > head + 1 && !merges?.length && !calm ? `<autoFilter ref="A${head + 1}:${last}"/>` : '',
    merges?.length ? `<mergeCells count="${merges.length}">${merges.map(([a, b, c, d]) => `<mergeCell ref="${letter(b)}${a + 1}:${letter(d)}${c + 1}"/>`).join('')}</mergeCells>` : '',
    '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>',
    paper ? '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' : '', // 인쇄하면 모든 칸이 가로 한 장에 들어간다
    `<ignoredErrors><ignoredError sqref="A1:${last}" numberStoredAsText="1"/></ignoredErrors></worksheet>`,
  ].join('');
}

// sheets: [{ name, columns: [{ type, form, wide }], head: 제목 줄이 몇 번째인지(-1 이면 없음), title: 제목 줄의 글들, merges, count: 줄 수, batches: 줄 묶음을 차례로 주는 것, calm: 제목 줄을 붙박거나 거르개를 달지 않을지 }]
// 줄은 [값, …]이고 값은 글, 숫자, 빈칸이다. 조각들을 차례로 준다
export async function write(sheets) {
  const [look, words] = [styles(), wordList()];
  const all = sheets.flatMap(({ count, title, ...one }) => {
    const pages = Math.max(1, Math.ceil(count / ROWS));
    return Array.from({ length: pages }, (_, i) => ({
      ...one,
      name: pages > 1 ? `${one.name.slice(0, 24)} ${i + 1}` : one.name,
      top: i ? title : undefined,
      head: i && title ? 0 : one.head,
      count: Math.min(ROWS, count - i * ROWS) + (i && title ? 1 : 0),
    }));
  });
  const names = sheetNames(all.map(x => x.name));
  const files = new Map();
  const changed = new Map();
  const put = (name, text) => {
    files.set(name.toLowerCase(), { name });
    changed.set(name.toLowerCase(), text);
  };
  const paths = all.map((_, i) => `xl/worksheets/sheet${i + 1}.xml`);
  const quoted = name => esc(`'${name.replaceAll('\'', '\'\'')}'`);
  const filters = all.map(({ head, count, columns, merges, calm }, i) => head >= 0 && count > head + 1 && !merges?.length && !calm ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${quoted(names[i])}!$A$${head + 1}:$${letter(columns.length - 1)}$${count}</definedName>` : '').join('');
  const tops = all.map(({ head, paper }, i) => paper && head >= 0 && head < 5 ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${quoted(names[i])}!$1:$${head + 1}</definedName>` : '').join(''); // 인쇄하면 쪽마다 제목 줄이 다시 나온다
  put('[Content_Types].xml', contents('', false).write([
    ['xl/workbook.xml', 'xl/workbook.xml', 'workbook'],
    ['xl/styles.xml', 'xl/styles.xml', 'styleSheet'],
    ...paths.map(path => [path, path, 'worksheet']),
    ['xl/sharedstrings.xml', 'xl/sharedStrings.xml', 'sst'],
  ], { key: 'xl/workbook.xml', type: BOOK.plain }));
  put('_rels/.rels', relsXml([relation('rId1', 'officeDocument', 'xl/workbook.xml')]));
  put('xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${SPACES.r}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${names.map((name, i) => `<sheet name="${esc(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filters || tops ? `<definedNames>${filters}${tops}</definedNames>` : ''}</workbook>`);
  put('xl/_rels/workbook.xml.rels', relsXml([...paths.map((_, i) => relation(`rId${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`)), relation(`rId${all.length + 1}`, 'styles', 'styles.xml'), relation(`rId${all.length + 2}`, 'sharedStrings', 'sharedStrings.xml')]));
  all.forEach((one, i) => put(paths[i], sheetXml(one, one.batches, { look, words })));
  // 시트를 다 적은 뒤에야 쓰인 모양과 글을 안다. pack 은 차례대로 담으므로 맨 뒤에 둔다
  put('xl/styles.xml', {
    * [Symbol.iterator]() {
      yield look.xml();
    },
  });
  put('xl/sharedStrings.xml', { [Symbol.iterator]: () => words.xml() });
  return pack(files, changed);
}

// 이미 다 읽은 줄들을 묶음으로 준다
export function* inBatches(rows) {
  for (let i = 0; i < rows.length; i += BATCH) {
    yield rows.slice(i, i + BATCH);
  }
}
