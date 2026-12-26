// 고른 이름과 번호를 바꾼 엑셀 파일을 만든다.
// 이름은 칸에만 있지 않다. 계산식, 시트 이름, 드롭다운 목록, 필터, 메모, 차트, 피벗 표에도 베껴져 있어서 함께 바꾼다
import { NUMBER, TEXT, attrs } from '../check/book.js';
import { letters } from '../check/formula.js';
import { openZip } from '../check/zip.js';
import { changes, keyOf } from './cells.js';
import { changer } from './fake.js';
import { pack } from './pack.js';
import { AFTER, BEFORE, PLAIN, SUFFIX, lettersOf, personLike } from './words.js';
import { dropMark, dropTag, inFormula, inText, open, rootOf, swapMark, swapRuns, swapText } from './xml.js';

const CELL = /<row\b([^>]*)>|<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
const column = s => Array.from(s).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const digits = text => text.replace(/\D/g, '');
const BLANK = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88OTFfwAI7QPWcsaTcwAAAABJRU5ErkJggg=='; // 옅은 회색 점 하나. 그림의 자리만큼 늘어난다
const [PNG, SVG] = ['xl/media/blank.png', 'xl/media/blank.svg'];

// 파일에 딸려 다니지만 표에는 없는 것들. 만든 사람이나 컴퓨터가 드러나서 뺀다
const DROPPED = new Set(['printerSettings', 'thumbnail', 'revisionHeaders', 'usernames', 'classificationlabels', 'signature', 'origin', 'customXml', 'hdphoto', 'pivotCacheRecords']);
const SAME = /^(?:user|owner|admin|administrator|pc|home|office|microsoft.*|windows.*|samsung|lg|사용자|작성자)$/i; // 누구인지 알 수 없는 작성자 이름

const isXml = key => /\.(?:xml|vml|rels)$/.test(key);
const folder = path => path.slice(0, path.lastIndexOf('/') + 1);
// 'xl/worksheets/_rels/sheet1.xml.rels' 에 적힌 '../media/image1.png' 이 어디인지
function resolve(rels, target) {
  if (target.startsWith('/')) {
    return target.slice(1).toLowerCase();
  }
  const way = folder(rels).replace(/_rels\/$/, '').split('/').slice(0, -1);
  target.split('/').forEach(step => step === '..' ? way.pop() : step !== '.' && way.push(step));
  return way.join('/').toLowerCase();
}

// 그림, 매크로처럼 표가 아닌 것이 무엇이 들었는지
export function around(files) {
  const keys = Array.from(files.keys());
  const some = test => keys.filter(key => test.test(key));
  return {
    pictures: some(/\/media\/[^/]+$/),
    macros: some(/vbaproject\.bin$/).length > 0,
    inside: some(/\/embeddings\/[^/]+$/).length,
    model: some(/^xl\/model\//).length > 0,
    outside: some(/^xl\/connections\.xml$/).length > 0,
    notes: some(/^xl\/(?:comments|threadedcomments)/).length > 0,
  };
}

// 이름부터 모두 알아 둔다. 그래야 메모나 다른 글 속에 섞인 같은 이름도 찾는다
export function learn(book, by, { groups, said, extra = [], sheets, people }) {
  groups.filter(g => g.kind === 'name' || g.kind === 'firm').forEach(({ kind, cells }) => cells.forEach(([sheet, i, a, b]) => {
    const s = book.sheets[sheet];
    s.kind[i] === TEXT && by.cell(kind, s.value[i].slice(a, s.value[i].length - b));
  }));
  said.forEach(name => by.cell('name', name));
  extra.forEach(text => by.cell(digits(text).length > 6 ? 'any' : 'name', text));
  sheets.forEach(name => by.cell(!personLike(name) && (SUFFIX.test(name.trim()) || BEFORE.test(name) || AFTER.test(name)) ? 'firm' : 'name', name));
  people.filter(name => !SAME.test(name) && !PLAIN.has(lettersOf(name))).forEach(name => by.cell('name', name));
}
// 이 파일에 이미 있는 글자와 번호. 지어낸 것이 진짜와 겹치지 않게 한다
export function already(book) {
  const texts = new Set();
  const all = new Set();
  book.sheets.forEach((s) => {
    texts.add(s.name);
    s.value.forEach((value, i) => s.kind[i] === TEXT ? value.length < 100 && texts.add(value) : s.kind[i] === NUMBER && value > 999999 && all.add(String(value)).add(`0${value}`));
  });
  texts.forEach((text) => {
    all.add(lettersOf(text));
    (text.match(/\d[\d\s().-]*\d/g) ?? []).forEach(some => all.add(digits(some)));
  });
  return key => all.has(key);
}

// plan: { star, groups, loose: 글 속의 번호도, said: 글 속에서 부른 이름, extra: 더 가릴 말, sheets: 바꿀 시트 이름, pictures: 그림도, notes: 메모를 통째로, alike: 주민등록번호처럼 생긴 칸(find.js) }
export async function write(bytes, book, plan, { like, taken = already(book), rest = async () => {} } = {}) {
  const files = openZip(bytes);
  const { star = false, groups, loose = true, said = [], extra = [], sheets = [], pictures = false, notes = false, alike = [] } = plan;

  // ---- 메모를 적은 사람들. 메모 글이 이 이름으로 시작한다
  const people = book.people.slice();
  const meet = (name) => {
    people.push(name);
    return name;
  };
  for (const [key, file] of files) {
    if (/^xl\/comments[^/]*\.xml$/.test(key)) {
      swapText(open(file), 'author', meet);
    }
    else if (/^xl\/persons\//.test(key)) {
      swapMark(open(file), 'person', 'displayName', meet);
    }
  }
  const fake = changer({ taken, like });
  const shown = star ? changer({ star, like: fake }) : fake;
  [fake, ...star ? [shown] : []].forEach(by => learn(book, by, { groups, said, extra, sheets, people }));

  // ---- 칸
  const chosen = book.sheets.map(() => new Map());
  groups.forEach(({ kind, title, cells, named }) => cells.forEach(([sheet, i, a, b]) => chosen[sheet].set(i, [kind, a, b, named === false ? '글' : title.slice(0, 12)])));
  const heads = book.sheets.map(() => new Set());
  book.tables.filter(t => t.head).forEach(t => t.columns.forEach((_, j) => heads[t.sheet].add(keyOf(t.r1, t.c1 + j))));
  const { all, by, literal } = await changes(book, { fake, shown, chosen, heads, loose, rest });

  // ---- 이름표가 바뀌는 것들: 시트, 표의 열, 이름으로 정해 둔 자리
  const tabs = new Map();
  const used = new Set(book.sheets.map(({ name }) => name.toLowerCase()));
  book.sheets.forEach(({ name }) => {
    const made = fake.text(name, false).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
    if (made !== name) {
      let [one, n] = [made, 1];
      while (used.has(one.toLowerCase())) {
        n += 1;
        one = `${made.slice(0, 27)} ${n}`;
      }
      used.add(one.toLowerCase());
      tabs.set(name.toLowerCase(), one);
    }
  });
  const columns = new Map();
  book.tables.forEach(t => t.columns.forEach((name, j) => {
    const made = t.head ? all[t.sheet].get(keyOf(t.r1, t.c1 + j))?.text : undefined;
    made !== undefined && columns.set(name.trim().toLowerCase(), made);
  }));
  const named = new Map();
  book.names.forEach(({ name }) => {
    const made = name.startsWith('_') ? name : fake.text(name.replaceAll('_', ' '), false).replaceAll(' ', '_');
    made !== name && !/^(?:[a-z]{1,3}\d+|[rc])$/i.test(made) && named.set(name.toLowerCase(), made);
  });

  // ---- 글과 계산식
  const same = text => by(fake, text); // 서로 달라야 하는 곳(피벗의 항목)에는 별표를 쓰지 않는다
  const words = text => shown.text(text, loose);
  const far = name => fake.text(name, loose); // 다른 파일의 시트 이름
  const place = (text) => {
    const [, book, name] = /^(.*\])?([\s\S]*)$/.exec(text);
    return book ? book + far(name) : tabs.get(text.toLowerCase()) ?? text.split(':').map(one => tabs.get(one.toLowerCase()) ?? one).join(':');
  };
  const quoted = name => /^[\p{L}_][\p{L}\p{N}_.]*$/u.test(name) ? name : `'${name.replaceAll('\'', '\'\'')}'`;
  const formula = text => /"[^"]{2}/.test(text) || (tabs.size && text.includes('!')) || (columns.size && text.includes('[')) || /\][^!]+!/.test(text) || named.size
    ? text.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'(?=!)|[^"']+/g, (some) => {
      if (some[0] === '"') {
        const now = some.slice(1, -1).replaceAll('""', '"');
        const made = literal(now);
        return made === now ? some : `"${made.replaceAll('"', '""')}"`;
      }
      if (some[0] === '\'') {
        const now = some.slice(1, -1).replaceAll('\'\'', '\'');
        const made = place(now);
        return made === now ? some : `'${made.replaceAll('\'', '\'\'')}'`;
      }
      let made = some;
      if (made.includes('!')) {
        made = made.replace(/[\p{L}_][\p{L}\p{N}_.]*(?=!)/gu, (one, at) => some[at - 1] === ']' ? far(one) : tabs.has(one.toLowerCase()) ? quoted(tabs.get(one.toLowerCase())) : one);
      }
      if (columns.size && made.includes('[')) {
        made = made.replace(/(\[@?)([^[\]#@]+)(?=\])/g, (whole, a, one) => columns.has(one.trim().toLowerCase()) ? a + columns.get(one.trim().toLowerCase()).replace(/[[\]#']/g, '\'$&') : whole);
      }
      return named.size ? made.replace(/[\p{L}_\\][\p{L}\p{N}_.\\]*(?![\p{L}\p{N}_.\\(!])/gu, one => named.get(one.toLowerCase()) ?? one) : made;
    })
    : text;
  // 'C:\Users\홍길동\바탕 화면\거래처.xlsx' 는 파일 이름만 남긴다
  const short = text => words(text.split(/[\\/]/).pop());

  // ---- 함께 쓰는 글자 모음(sharedStrings). 바뀐 글은 뒤에 새로 적고, 아무도 쓰지 않게 된 옛 글은 비운다
  const pool = Array.from(files.keys()).find(key => /sharedstrings[^/]*\.xml$/.test(key));
  const old = pool ? open(files.get(pool)) : '';
  const list = old.match(/<si\b[^>]*?(?:\/>|>[\s\S]*?<\/si>)/g) ?? [];
  const [added, needed] = [new Map(), new Set()];
  const indexOf = (text) => {
    added.has(text) || added.set(text, list.length + added.size);
    return added.get(text);
  };
  const count = { cells: 0 };

  function sheet(xml, n) {
    const start = xml.indexOf('<sheetData');
    const end = xml.indexOf('</sheetData>', start);
    if (start < 0) {
      return xml;
    }
    const [cells, out] = [end < 0 ? '' : xml.slice(start, end), []];
    let [at, row, col] = [0, 0, 0];
    for (const { 0: whole, 1: line, 2: head, 3: body, index } of cells.matchAll(CELL)) {
      if (line !== undefined) {
        const r = /\br="(\d+)"/.exec(line);
        [row, col] = [r ? Number(r[1]) : row + 1, 0];
        continue;
      }
      const where = /\br="([A-Z]+)\d+"/.exec(head);
      col = where ? column(where[1]) : col + 1;
      if (!body) {
        continue;
      }
      const made = all[n].get(keyOf(row, col));
      const type = /\bt="(\w+)"/.exec(head)?.[1] ?? 'n';
      const inside = body.includes('<f') ? swapText(body, 'f', formula, inFormula) : body;
      if (!made) {
        type === 's' && needed.add(Number(/<v\b[^>]*>(\d+)/.exec(body)?.[1]));
        if (inside !== body) {
          out.push(cells.slice(at, index), `<c${head}>${inside}</c>`);
          at = index + whole.length;
        }
        continue;
      }
      const f = /<f\b[^>]*?(?:\/>|>[\s\S]*?<\/f>)/.exec(inside)?.[0] ?? '';
      const bare = head.replace(/\st="\w+"/, '').replace(/\/$/, '');
      const cell = made.gone
        ? `<c${bare}>${f}</c>`
        : made.text === undefined
          ? `<c${bare}>${f}<v>${made.n}</v></c>`
          : f || type === 'str'
            ? `<c${bare} t="str">${f}<v>${inText(made.text)}</v></c>`
            : pool
              ? `<c${bare} t="s"><v>${indexOf(made.text)}</v></c>`
              : `<c${bare} t="inlineStr"><is><t xml:space="preserve">${inText(made.text)}</t></is></c>`;
      count.cells += 1;
      out.push(cells.slice(at, index), cell);
      at = index + whole.length;
    }
    out.push(cells.slice(at));
    let foot = xml.slice(end < 0 ? start : end);
    ['formula1', 'formula2', 'formula', 'xm:f'].forEach(name => foot = swapText(foot, name, formula, inFormula));
    ['oddHeader', 'oddFooter', 'evenHeader', 'evenFooter', 'firstHeader', 'firstFooter'].forEach(name => foot = swapText(foot, name, words));
    [['(?:x14:)?dataValidation', ['error', 'errorTitle', 'prompt', 'promptTitle'], words], ['(?:x14:)?cfRule', ['text'], literal], ['filter', ['val'], literal], ['customFilter', ['val'], literal], ['hyperlink', ['display', 'tooltip'], words], ['hyperlink', ['location'], formula], ['inputCells', ['val'], literal], ['scenario', ['name', 'comment'], words], ['scenario', ['user'], () => ''], ['sortCondition', ['customList'], literal], ['protectedRange', ['name'], words]]
      .forEach(([tag, marks, fn]) => marks.forEach(mark => foot = swapMark(foot, tag, mark, fn)));
    foot = dropTag(dropMark(foot, 'pageSetup', 'r:id'), 'customSheetViews');
    return xml.slice(0, start) + out.join('') + foot;
  }

  // ---- 피벗이 베껴 둔 것
  function pivot(xml) {
    const kinds = new Map(groups.map(g => [g.title.toLowerCase(), g.kind]));
    const head = xml.replace(/<pivotCacheDefinition\s[^>]*>/, (tag) => {
      const one = ['r:id', 'recordCount', 'refreshedBy', 'refreshOnLoad', 'saveData'].reduce((t, mark) => t.replace(new RegExp(`\\s${mark}="[^"]*"`), ''), tag);
      return one.replace(/^<pivotCacheDefinition/, '$& saveData="0" refreshOnLoad="1"');
    });
    const source = swapMark(swapMark(head, 'worksheetSource', 'sheet', place), 'worksheetSource', 'name', name => named.get(name.toLowerCase()) ?? name);
    return source.replace(/<cacheField\s[^>]*>[\s\S]*?<\/cacheField>/g, (field) => {
      const name = attrs(field.slice(0, field.indexOf('>'))).name ?? '';
      const kind = kinds.get(name.trim().toLowerCase());
      const [seen, days] = [new Set(), new Set()];
      const only = (text) => { // 항목끼리는 서로 달라야 한다
        let [one, n] = [text, 1];
        while (seen.has(one.toLowerCase())) {
          n += 1;
          one = `${text} ${n}`;
        }
        seen.add(one.toLowerCase());
        return one;
      };
      const day = (text) => {
        let one = Date.UTC(Number(text.slice(0, 4)), 0, 1);
        while (days.has(one)) {
          one += 864e5;
        }
        days.add(one);
        return `${new Date(one).toISOString().slice(0, 10)}T00:00:00`;
      };
      let made = swapMark(field, 's', 'v', text => only(kind ? fake.cell(kind, text) : same(text)));
      made = swapMark(made, 'n', 'v', text => String((kind ? fake.number(kind, Number(text)) : fake.same(Number(text)))?.n ?? text));
      if (kind === 'birth') {
        made = swapMark(made, 'd', 'v', day);
        ['minDate', 'maxDate'].forEach(mark => made = swapMark(made, 'sharedItems', mark, text => `${text.slice(0, 4)}-${mark === 'minDate' ? '01-01' : '12-31'}T00:00:00`));
      }
      return swapMark(made, 'cacheField', 'name', text => columns.get(text.trim().toLowerCase()) ?? same(text));
    });
  }

  // ---- 조각마다 할 일. 맨 바깥 꼬리표의 이름으로 무엇인지 안다
  const runs = xml => swapRuns(xml, 'a:p', 'a:t', words);
  const marks = (xml, tag, names, fn) => names.reduce((now, name) => swapMark(now, tag, name, fn), xml);
  const texts = (xml, names, fn, how) => names.reduce((now, name) => swapText(now, name, fn, how), xml);
  const author = name => SAME.test(name) || PLAIN.has(lettersOf(name)) ? '작성자' : (made => made === name ? '작성자' : made)(fake.cell('name', name));
  const memo = text => notes ? shown.cell('memo', text) : words(text);
  const drawn = xml => marks(runs(pictures ? dropTag(xml, 'a14:imgProps') : xml), '(?:\\w+:)?cNvPr', ['name', 'descr', 'title'], text => /[\\/]/.test(text) ? short(text) : words(text));
  const PARTS = {
    workbook: (xml) => {
      let made = marks(xml, 'sheet', ['name'], name => tabs.get(name.toLowerCase()) ?? name);
      made = marks(swapText(made, 'definedName', formula, inFormula), 'definedName', ['name'], name => named.get(name.toLowerCase()) ?? name);
      made = marks(made, 'definedName', ['comment', 'description'], words);
      made = dropMark(dropTag(made, 'customWorkbookViews'), 'fileSharing', 'userName').replace(/<mc:AlternateContent\b(?:(?!<\/mc:AlternateContent>)[\s\S])*?absPath[\s\S]*?<\/mc:AlternateContent>/g, '');
      if (book.formulas.length) { // 열 때 한 번 다시 계산하게 한다
        const at = Math.max(...['sheets', 'functionGroups', 'externalReferences', 'definedNames'].map(name => made.lastIndexOf(`</${name}>`) + name.length + 3));
        made = /<calcPr\b/.test(made)
          ? made.replace(/<calcPr\b([^>]*?)\s*(\/?>)/, (_, some, end) => `<calcPr${some.replace(/\sfullCalcOnLoad="[^"]*"/, '')} fullCalcOnLoad="1"${end}`)
          : `${made.slice(0, at)}<calcPr calcId="0" fullCalcOnLoad="1"/>${made.slice(at)}`;
      }
      return made;
    },
    table: (xml) => {
      let made = marks(xml, 'tableColumn', ['name'], name => columns.get(name.trim().toLowerCase()) ?? name);
      made = marks(made, 'tableColumn', ['totalsRowLabel'], words);
      made = marks(marks(made, 'filter', ['val'], literal), 'customFilter', ['val'], literal);
      return texts(made, ['calculatedColumnFormula', 'totalsRowFormula'], formula, inFormula);
    },
    comments: xml => swapRuns(swapText(xml, 'author', author), 'text', 't', memo),
    ThreadedComments: xml => swapText(xml, 'text', memo),
    personList: xml => marks(marks(marks(xml, 'person', ['displayName'], author), 'person', ['userId'], () => '작성자'), 'person', ['providerId'], () => 'None'),
    coreProperties: xml => texts(texts(xml, ['(?:\\w+:)?(?:creator|lastModifiedBy)'], () => ''), ['(?:\\w+:)?(?:title|subject|description|keywords|category)'], words),
    Properties: xml => texts(texts(xml, ['(?:\\w+:)?(?:Company|Manager|HyperlinkBase|lpwstr)'], () => ''), ['(?:\\w+:)?lpstr'], text => tabs.get(text.toLowerCase()) ?? formula(text)),
    externalLink: (xml) => {
      const made = marks(marks(xml, 'sheetName', ['val'], far), 'definedName', ['refersTo'], formula);
      return made.replace(/(<cell\b[^>]*>\s*<v>)([^<]*)(?=<\/v>)/g, (_, tag, text) => {
        const now = attrs(tag).t === 'str' ? text : undefined;
        return tag + (now === undefined ? text : inText(personLike(now) ? shown.cell('name', now) : literal(now)));
      });
    },
    pivotCacheDefinition: pivot,
    pivotTableDefinition: xml => [['pivotTableDefinition', ['grandTotalCaption', 'rowHeaderCaption', 'colHeaderCaption', 'dataCaption']], ['pivotField', ['name']], ['item', ['n']], ['dataField', ['name']]].reduce((now, [tag, names]) => marks(now, tag, names, same), xml),
    slicerCacheDefinition: xml => marks(marks(xml, 'slicerCacheDefinition', ['sourceName'], same), 'i(?:tem)?', ['n', 'c'], same),
    slicers: xml => marks(xml, 'slicer', ['caption'], same),
    chartSpace: xml => runs(texts(texts(xml, ['(?:c|cx|c15):f'], formula, inFormula), ['c:v', 'cx:v', 'cx:pt'], literal)),
    wsDr: xml => marks(drawn(xml), '(?:\\w+:)?(?:sp|pic|cxnSp)', ['textlink'], formula),
    userShapes: drawn,
    dataModel: runs,
    drawing: runs,
    xml: xml => marks(texts(xml, ['font', 'div'], words), 'v:imagedata', ['o:title'], short), // 메모 상자와 단추(VML)
    formControlPr: xml => marks(marks(xml, 'formControlPr', ['fmlaLink', 'fmlaRange', 'fmlaTxbx', 'fmlaGroup'], formula), 'item', ['val'], literal),
    queryTable: xml => marks(xml, 'queryTableField', ['name'], name => columns.get(name.trim().toLowerCase()) ?? name),
    connections: xml => xml.replace(/([A-Z]:\\Users\\)[^\\"&]+/gi, '$1user'),
    styleSheet: xml => marks(marks(xml, 'numFmt', ['formatCode'], text => shown.text(text, false)), 'cellStyle', ['name'], text => shown.text(text, false)),
    rvData: xml => texts(xml, ['v'], words),
  };

  // ---- 이어진 곳(.rels). 빠지는 조각과 그림, 바깥 주소
  const [changed, dropped] = [new Map(), new Set()];
  const mashup = new Set(Array.from(files).filter(([key, file]) => /^customxml\/item\d*\.xml$/.test(key) && /DataMashup/.test(open(file).slice(0, 400))).map(([key]) => key));
  const outer = (text) => {
    if (/^(?:mailto|tel|sms):/i.test(text)) {
      let now = text;
      try {
        now = decodeURIComponent(text);
      }
      catch {
        // 글자가 깨진 주소는 있는 그대로 본다
      }
      return words(now.split('?')[0]).replace(/\*/g, '%2A');
    }
    if (/^https?:/i.test(text)) {
      return words(text) === text ? text : 'https://example.com/';
    }
    return short(text.replace(/%([0-9A-F]{2})/gi, all => /%(?:20|5C|2F)/i.test(all) ? decodeURIComponent(all) : all));
  };
  for (const [key, file] of files) {
    if (key.endsWith('.rels')) {
      const xml = open(file);
      const made = xml.replace(/<Relationship\b[^>]*?(?:\/>|>\s*<\/Relationship>)/g, (tag) => {
        const x = attrs(tag);
        const type = (x.Type ?? '').split('/').pop();
        if (x.TargetMode === 'External') {
          return swapMark(tag, 'Relationship', 'Target', /link|path/i.test(type) ? outer : text => text);
        }
        const to = resolve(key, x.Target ?? '');
        if (DROPPED.has(type) && !mashup.has(to) && (type !== 'hdphoto' || pictures)) {
          dropped.add(to);
          return '';
        }
        if (pictures && type === 'image') {
          to === PNG || to === SVG || dropped.add(to);
          return tag.replace(/(\sTarget=)(?:"[^"]*"|'[^']*')/, `$1"/${/\.svg$/i.test(to) ? SVG : PNG}"`);
        }
        return tag;
      });
      made !== xml && changed.set(key, made);
    }
  }
  // 빠진 조각에 딸린 것도 뺀다
  for (const key of files.keys()) {
    const owner = /^(.*)_rels\/([^/]+)\.rels$/.exec(key);
    if (owner && dropped.has(owner[1] + owner[2])) {
      dropped.add(key);
      for (const [, target] of open(files.get(key)).matchAll(/\sTarget="([^"]*)"/g)) {
        dropped.add(resolve(key, target));
      }
    }
    (/^(?:xl\/revisions|_xmlsignatures|docmetadata)\//.test(key) || (!mashup.size && key.startsWith('customxml/'))) && dropped.add(key);
  }
  if (pictures && files.size) {
    const bytesOf = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const none = name => ({ name, size: 0, packed: 0, method: 0, crc: 0, part: () => new Uint8Array(0), read: () => new Uint8Array(0) });
    if (Array.from(changed.values()).some(xml => xml.includes(`/${PNG}"`))) {
      files.set(PNG, none(PNG));
      changed.set(PNG, bytesOf(BLANK));
    }
    if (Array.from(changed.values()).some(xml => typeof xml === 'string' && xml.includes(`/${SVG}"`))) {
      files.set(SVG, none(SVG));
      changed.set(SVG, '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#e3e8ef"/></svg>');
    }
  }

  // ---- 조각을 하나씩
  const order = new Map(book.sheets.map(({ path }, i) => [path.toLowerCase(), i]));
  for (const [key, file] of files) {
    if (!isXml(key) || dropped.has(key) || key.endsWith('.rels') || key === pool) {
      continue;
    }
    await rest();
    const xml = open(file);
    let made = xml;
    if (order.has(key) && rootOf(xml) === 'worksheet') {
      made = sheet(xml, order.get(key));
    }
    else if (key === '[content_types].xml') {
      made = xml.replace(/<Override\b[^>]*?PartName="\/([^"]*)"[^>]*?(?:\/>|>\s*<\/Override>)/g, (tag, name) => dropped.has(decodeURI(name).toLowerCase()) ? '' : tag);
      [[PNG, 'png', 'image/png'], [SVG, 'svg', 'image/svg+xml']].forEach(([path, end, type]) => {
        if (files.has(path) && changed.has(path) && !new RegExp(`Extension="${end}"`, 'i').test(made)) {
          made = made.replace(/<Types\b[^>]*>/, `$&<Default Extension="${end}" ContentType="${type}"/>`);
        }
      });
    }
    else {
      made = PARTS[rootOf(xml)]?.(xml) ?? xml;
    }
    made !== xml && changed.set(key, made);
  }
  if (pool) {
    const kept = list.map((si, i) => needed.has(i) ? si : '<si><t/></si>');
    const more = Array.from(added.keys(), text => `<si><t xml:space="preserve">${inText(text)}</t></si>`);
    const head = (/^[\s\S]*?<sst\b[^>]*?(?=\/?>)/.exec(old)?.[0] ?? '<sst').replace(/\s(?:unique)?[cC]ount="\d*"/g, '');
    const made = `${head} uniqueCount="${kept.length + more.length}">${kept.join('')}${more.join('')}</sst>`;
    changed.set(pool, made);
  }

  // ---- 다 바꾼 파일을 처음부터 다시 읽어 남은 것이 있는지 본다
  const tokens = new Set();
  for (const [key, file] of files) {
    if (isXml(key) && !dropped.has(key)) {
      await rest();
      const xml = changed.get(key) ?? open(file);
      for (const [, a, b] of xml.matchAll(/>([^<>]{2,})<|="([^"]{2,})"/g)) {
        /^(?:https?:\/\/(?:schemas\.|www\.w3\.org|purl\.)|urn:)/.test(b ?? '') || tokens.add(a ?? b);
      }
    }
  }
  const left = Array.from(tokens).filter(token => shown.left(token));
  // 주민등록번호처럼 생긴 것이 그대로 남은 칸
  const still = alike.filter(([n, i, number]) => {
    const made = all[n].get(keyOf(book.sheets[n].row[i], book.sheets[n].col[i]));
    return !made || (!made.gone && digits(String(made.text ?? made.n)).includes(number));
  });
  const spot = ([n, i]) => (({ name, row, col }) => `${tabs.get(name.toLowerCase()) ?? name} ${letters(col[i])}${row[i]}`)(book.sheets[n]);

  const parts = await pack(files, changed, dropped);
  return { parts, size: parts.reduce((sum, part) => sum + part.length, 0), cells: count.cells, names: shown.known.size, numbers: shown.numbers.size, rename: text => fake.text(text), tabs: Array.from(tabs.values()), left: left.slice(0, 20), still: { count: still.length, at: still.slice(0, 3).map(spot) }, around: around(files) };
}
