// 깨진 엑셀 파일을 고쳐 다시 묶을 수 있게 만든다. 멀쩡한 조각은 한 글자도 건드리지 않고,
// 끊긴 조각은 읽을 수 있는 데까지 살리고, 살릴 수 없는 조각은 그것을 가리키던 곳까지 함께 지운다
import { Shut, attrs, plain, refuse } from '../check/book.js';
import { crc } from '../phone/core/xlsx.js';
import { settleChart, settleLinks, unslice } from './charts.js';
import { finder, names } from './lost.js';
import { BOOK, HEAD, MACRO, MAIN, contents, linksOf, relation, relsOf, relsXml } from './package.js';
import { salvage, unpack } from './salvage.js';
import { ended, fix, trusted } from './sheet.js';
import { mendWords } from './strings.js';
import { mendStyles } from './styles.js';
import { agree, heads, rename, speaker, tableName } from './tables.js';
import { pointers, reachable, settle, unlink } from './ties.js';
import { SPACES, count, decode, each, esc, first, flaw, inner, rootOf, soothe } from './xml.js';

const digits = key => Number(/(\d+)\.xml$/.exec(key)?.[1] ?? 0);
const SHEETS = ['worksheet', 'chartsheet', 'dialogsheet', 'xlMacrosheet', 'xlIntlMacrosheet'];
const OWN = [...SHEETS, 'styles', 'sharedStrings', 'calcChain']; // 통합 문서의 이음 가운데 여기서 새로 적는 것
// 화면에 말해 줄 것만 센다
const LOST = { image: 'picture', drawing: 'drawing', chart: 'chart', chartEx: 'chart', comments: 'note', table: 'table', pivotTable: 'pivot', vbaProject: 'macro', externalLink: 'link', slicer: 'slicer', oleObject: 'object', package: 'object' };

function top(xml, one) {
  let most = -1;
  for (const [, n] of xml.matchAll(one)) {
    most = Math.max(most, Number(n));
  }
  return most;
}

// ---- 조각을 모두 풀어 본다
// 가운데가 달라진 조각에서 믿을 수 있는 데까지만 남긴다. 이상한 데가 보이지 않으면 믿되, 틀린 데가 있을 수 있다고 적어 둔다
function believe(part) {
  part.xml = part.xml.replace(/(\sxmlns:(\w+)=)"([^"]*)"/g, (all, head, name, uri) => !SPACES[name] || uri === SPACES[name] || uri.includes('purl.oclc.org') ? all : `${head}"${SPACES[name]}"`)
    .replace(/(<(?:worksheet|sst|styleSheet|workbook)\s+xmlns=)"([^"]*)"/, (all, head, uri) => uri === MAIN || uri.includes('purl.oclc.org') ? all : `${head}"${MAIN}"`);
  const odd = part.xml.indexOf('\uFFFD'); // 풀리지 않는 글자
  const ends = [part.flaw && !part.flaw.small ? part.flaw.at : -1, odd].filter(x => x >= 0);
  const to = ends.length ? Math.min(...ends) : undefined;
  const root = rootOf(part.xml);
  let end = root === 'worksheet' ? trusted(part.xml, to) : to;
  if (end !== undefined && root === 'sst') { // 글자는 틀려도 겉으로 드러나지 않는다. 앞의 것도 넉넉히 버린다
    const starts = Array.from(part.xml.slice(0, end).matchAll(/<si(?=[\s/>])/g), x => x.index);
    end = starts[Math.max(0, starts.length - 16)] ?? end;
  }
  if (end === undefined) {
    part.unsure = true;
  }
  else {
    part.xml = part.xml.slice(0, end);
    part.hurt = true;
  }
}

async function readAll(pieces, rest) {
  const parts = new Map();
  for (const [key, piece] of pieces) {
    await rest();
    const { bytes, state } = unpack(piece);
    const part = { key, name: piece.name, piece, good: state === 'whole', cut: state === 'cut' };
    if (/\.(?:xml|rels)$/.test(key) || key === 'mimetype') {
      part.xml = decode(bytes);
      part.flaw = flaw(part.xml);
      if (state === 'bad') {
        piece.method ? believe(part) : part.unsure = true;
      }
      const calm = part.flaw || part.hurt ? soothe(part.xml) : part.xml;
      if (calm !== part.xml && !flaw(calm)) {
        Object.assign(part, { xml: calm, soothed: true });
      }
      part.good = part.flaw || part.hurt ? !flaw(part.xml) : true; // 맞춤 숫자가 달라도 글이 멀쩡하면 쓴다
      part.changed = state !== 'whole' || part.soothed;
      part.root = rootOf(part.xml);
    }
    parts.set(key, part);
  }
  return parts;
}

// 엑셀이 아닌 묶음은 무엇인지 알려 준다
function stranger(parts) {
  const has = key => parts.has(key);
  const type = parts.get('mimetype')?.xml ?? '';
  const [found] = [
    ['xlsb', has('xl/workbook.bin')],
    ['docx', has('word/document.xml')],
    ['pptx', has('ppt/presentation.xml')],
    ['ods', /opendocument\.spreadsheet/.test(type)],
    ['hwpx', /hwp/.test(type) || has('contents/content.hpf')],
    ['numbers', has('index/document.iwa') || has('index.zip')],
  ].find(([, is]) => is) ?? ['zip'];
  return new Shut(found);
}

// ---- 통합 문서와 시트의 이름
function findBook(parts) {
  const root = linksOf(parts.get('_rels/.rels')?.xml ?? '', '').find(x => x.type === 'officeDocument');
  const old = parts.get(root?.path) ?? parts.get('xl/workbook.xml') ?? Array.from(parts.values()).find(x => x.root === 'workbook');
  const [key, name] = [old?.key ?? 'xl/workbook.xml', old?.name ?? 'xl/workbook.xml'];
  return { key, name, xml: old?.xml ?? '', good: Boolean(old?.good), rels: relsOf(key), found: Boolean(old), told: root?.path === key };
}
const isSheet = ({ key, root }) => root === 'worksheet' || (!root && /worksheets\/[^/]*\.xml$/.test(key));
const allowed = name => name && name.length <= 31 && !/[\\/?*[\]:]/.test(name) && !/^'|'$/.test(name);

// 시트 이름은 문서 정보(app.xml)에도 적혀 있다
function titles(parts) {
  const xml = parts.get('docprops/app.xml')?.xml ?? '';
  const many = Number(/<vt:i4>(\d+)<\/vt:i4>/.exec(first(xml, 'HeadingPairs'))?.[1] ?? 0);
  return each(first(xml, 'TitlesOfParts'), 'vt:lpstr').map(x => plain(inner(x))).slice(0, many);
}

function sheetsOf(parts, book, links) {
  const free = new Set(Array.from(parts.values()).filter(isSheet).map(x => x.key));
  const list = each(book.xml, 'sheet').map(attrs).map((x, at) => ({ called: x.name ?? '', state: /^(?:hidden|veryHidden)$/.test(x.state ?? '') ? x.state : '', id: Number(x.sheetId) || 0, link: links.find(y => y.id === x.id), at }));
  list.forEach((x) => {
    x.key = x.link?.path ?? '';
    free.delete(x.key);
  });
  // 이음이 사라진 시트는 차례로 짝을 맞춘다. 조각이 모자라면 번호로 맞춘다
  const left = Array.from(free).sort((a, b) => digits(a) - digits(b));
  const alone = list.filter(x => !x.key);
  alone.forEach((x, i) => {
    x.key = (left.length >= alone.length ? left[i] : left.find(key => digits(key) === x.at + 1)) ?? '';
    free.delete(x.key);
  });
  // 통합 문서에 없는 시트
  const more = left.filter(key => free.has(key));
  const known = titles(parts);
  more.forEach((key, i) => list.push({ called: known.length === list.length + more.length - i ? known[list.length] : '', state: '', id: 0, key, at: -1 }));
  const used = new Set();
  list.forEach((one, i) => {
    const bare = allowed(one.called) ? one.called : one.called.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 28) || `시트 ${i + 1}`;
    one.name = bare;
    for (let n = 2; used.has(one.name.toLowerCase()); n++) {
      one.name = `${bare.slice(0, 27)} ${n}`;
    }
    used.add(one.name.toLowerCase());
    one.part = parts.get(one.key);
  });
  return list;
}

// 이음이 사라졌어도 이름만 보면 무엇인지 아는 조각
const KNOWN = [['xl/theme/theme1.xml', 'theme', `${SPACES.r}/theme`], ['xl/vbaproject.bin', 'vbaProject', 'http://schemas.microsoft.com/office/2006/relationships/vbaProject']];
function adopt(links, parts) {
  return KNOWN.filter(([key, type]) => parts.has(key) && !links.some(x => x.type === type || x.path === key))
    .map(([key, type, full], i) => ({ id: `rsvK${i + 1}`, type, raw: `<Relationship Id="rsvK${i + 1}" Type="${full}" Target="/${esc(parts.get(key).name)}"/>`, outside: false, inside: false, path: key }));
}

// 만든 사람과 날짜를 적은 글. 같은 것이 둘이거나 날짜의 꼴이 틀리면 엑셀이 파일 전체를 의심한다
function neat(xml) {
  const list = Array.from(xml.matchAll(/<(?:dc|dcterms|cp):(\w+)(?=[\s/>])[^<>]*?(?:\/>|>([^<]*)<\/)/g), x => [x[1], x[2] ?? '']).filter(([name]) => name !== 'coreProperties');
  return new Set(list.map(x => x[0])).size === list.length && list.every(([name, text]) => !['created', 'modified'].includes(name) || /^\d{4}(?:-\d\d(?:-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?)?)?$/.test(text));
}

// ---- 고친 파일을 만든다. build(값만 담을지) → { files, changed, sheets, … }, 묶는 일은 pack.js 가 한다
export async function mend(bytes, { rest = async () => {} } = {}) {
  const { pieces, listed, from } = salvage(bytes);
  if (!pieces.size) {
    throw refuse(bytes);
  }
  const parts = await readAll(pieces, rest);
  const book = findBook(parts);
  if (!book.found && !Array.from(parts.values()).some(isSheet)) {
    throw stranger(parts);
  }
  const near0 = linksOf(parts.get(book.rels)?.xml ?? '', book.key);
  const links = [...near0, ...adopt(near0, parts)];
  const near = type => parts.get(links.find(x => x.type === type)?.path);
  const pick = (type, key, root) => near(type) ?? parts.get(key) ?? Array.from(parts.values()).find(x => x.root === root);
  const [style, text] = [pick('styles', 'xl/styles.xml', 'styleSheet'), pick('sharedStrings', 'xl/sharedstrings.xml', 'sst')];
  const list = sheetsOf(parts, book, links);

  // 쓸 수 없는 조각을 가려낸다
  const types = contents(parts.get('[content_types].xml')?.xml ?? '', parts.get('[content_types].xml')?.good);
  const core = new Set([book.key, '[content_types].xml', style?.key, text?.key]);
  const cells = new Set(list.filter(x => x.part?.root === 'worksheet' || (x.part && !x.part.root)).map(x => x.key)); // 칸이 있는 시트는 끊겨도 쓴다
  const dead = new Set(['xl/calcchain.xml']); // 계산하는 차례는 엑셀이 다시 만든다
  neat(parts.get('docprops/core.xml')?.xml ?? '') || dead.add('docprops/core.xml');
  for (const { key, good, root } of parts.values()) {
    const usable = cells.has(key) ? good || /<c\s[^<>]*(?:\/>|>[\s\S]*?<\/c>)/.test(parts.get(key).xml) : good && types.type(key, root) !== undefined;
    usable || core.has(key) || key.endsWith('.rels') || dead.add(key);
  }
  const web = settle(parts, dead, new Set([...core, ...cells]));
  const [left, off] = [list.filter(x => x.part && !dead.has(x.key)), list.filter(x => !x.part || dead.has(x.key))];
  if (!left.length) {
    throw Object.assign(new Shut('gone'), { names: list.map(x => x.name) });
  }

  // 표: 끊긴 시트에서는 뒤에 적힌 것이 남아 있을 때만 쓴다. 제목 줄의 글자를 잃었으면 표에서 되찾고, 둘이 다르면 표를 맞춘다
  const [known, tables] = [new Map(), []];
  const have = text?.good ? Number.POSITIVE_INFINITY : count(text?.xml ?? '', 'si') - 1;
  const say = speaker(text?.xml ?? '');
  let fitted = 0;
  for (const { key, part } of left) {
    const own = web.links(key).good.filter(x => x.type === 'table');
    const kept = part.good || ended(part.xml) ? pointers(part.xml) : new Set();
    own.forEach(({ id, path }) => {
      const table = parts.get(path);
      const cells = heads(table.xml, part.xml, n => n < have ? say(n) : undefined);
      let sound = kept.has(id) && (part.good || cells.every(x => x.there));
      if (sound && !agree(cells)) {
        const now = left.some(x => x.part.xml.toLowerCase().includes(`${tableName(table.xml).toLowerCase()}[`)) ? undefined : rename(table.xml, cells);
        now && web.texts.set(path, now);
        fitted += 1;
        sound = Boolean(now);
      }
      cells.forEach(x => sound && x.word >= have && x.name && known.set(x.word, x.name));
      sound || dead.add(path);
    });
  }
  for (const { key, root, xml } of parts.values()) {
    root === 'table' && dead.has(key) && tables.push(tableName(xml));
  }

  // 통합 문서가 거느리는 다른 조각들. 아무도 가리키지 않는 조각은 담지 않는다
  const roots = linksOf(parts.get('_rels/.rels')?.xml ?? '', '').filter(x => !x.outside && x.type !== 'officeDocument');
  const others = links.filter(x => !OWN.includes(x.type) && !x.outside);
  const reach = reachable([...roots.map(x => x.path), 'docprops/core.xml', 'docprops/app.xml', ...others.map(x => x.path), ...left.map(x => x.key)], parts, web);
  // 칸 안의 그림은 여러 조각이 함께 있어야 한다. 하나라도 없으면 그 정보를 모두 버린다
  if (others.some(x => /^(?:rdRich|richValue)/i.test(x.type) && !reach.has(x.path))) {
    others.filter(x => x.type === 'sheetMetadata' || /^(?:rdRich|richValue)/i.test(x.type)).forEach(x => reach.delete(x.path));
  }
  const own = others.filter(x => reach.has(x.path));

  // 사라진 것을 가리키는 식은 값으로 굳힌다. 다른 파일을 가리키는 [1] 은 차례라서, 하나만 사라져도 모두 어긋난다
  const refs = each(book.xml, 'externalReference');
  const outer = refs.filter(x => own.some(y => y.id === attrs(x).id));
  const outside = (!book.good && !refs.length) || outer.length < refs.length;
  const base = { have: left.map(x => x.name), tables, outside };
  const at = n => left.findIndex(x => x.at === n);
  const named = names(book.xml, at, finder(base));
  const frozen = finder({ ...base, names: named.lost.filter(x => !x.startsWith('_xlnm.')) });

  // 시트와 이름이 모두 그대로면 통합 문서의 글을 두고, 아니면 새로 적는다
  const calm = book.good && !off.length && left.every(x => x.name === x.called && x.at >= 0 && x.link) && !named.lost.length && !named.twice
    && Array.from(pointers(book.xml)).every(id => links.some(x => x.id === id && (x.outside || SHEETS.includes(x.type) || reach.has(x.path))));
  const caches = new Map(); // 피벗이 쓰는 자료 묶음: 번호 → 조각
  reach.forEach((key) => {
    const { root, xml } = parts.get(key);
    const id = root === 'pivotTableDefinition' && attrs(/<pivotTableDefinition\s([^<>]*)>/.exec(xml)?.[1] ?? '').cacheId;
    const path = id && web.links(key).good.find(x => x.type === 'pivotCacheDefinition')?.path;
    path && caches.set(id, path);
  });
  if (!calm) { // 통합 문서의 뒤쪽에만 적어 두는 것은 새로 적을 수 없다
    const [shows, uses] = [/^(?:slicers|slicerCacheDefinition|timelines|timelineCacheDefinition)$/, new Set(caches.values())];
    reach.forEach((key) => {
      const { root, xml } = parts.get(key);
      if (shows.test(root) || (root === 'pivotCacheDefinition' && !uses.has(key))) {
        reach.delete(key);
        dead.add(key);
        web.links(key).good.forEach(x => x.type === 'pivotCacheRecords' && reach.delete(x.path));
      }
      else if (root === 'wsDr' && /<\w+:(?:slicer|timeslicer)[\s>]/.test(xml)) {
        web.texts.set(key, unslice(web.texts.get(key) ?? xml));
      }
    });
  }
  let still = 0; // 숫자를 그 안에 적어 넣은 차트
  reach.forEach((key) => {
    const { root, xml } = parts.get(key);
    const now = web.texts.get(key) ?? xml;
    const next = root === 'chartSpace' ? settleChart(now, frozen) : ['wsDr', 'formControlPr'].includes(root) ? settleLinks(now, frozen) : now;
    if (next !== now) {
      web.texts.set(key, next);
      still += root === 'chartSpace' ? 1 : 0;
    }
  });

  // 칸들이 쓰는 모양과 글자의 번호. 사라졌으면 그만큼 채운다
  let [need, looks, words] = [0, -1, -1];
  for (const { part: { xml, root } } of left) {
    await rest();
    if (root === 'worksheet') {
      need = Math.max(need, top(xml, /<(?:c|row|col)\s[^<>]*?\bs(?:tyle)?="(\d{1,5})"/g));
      words = Math.max(words, top(xml, /<c\s[^<>]*?\bt="s"[^<>]*>\s*<v>(\d{1,7})<\/v>/g));
    }
    looks = Math.max(looks, top(xml, /\sdxfId="(\d{1,5})"/g));
  }
  reach.forEach((key) => {
    const { root, xml } = parts.get(key);
    looks = Math.max(looks, ['table', 'pivotTableDefinition'].includes(root) ? top(xml, /\s\w*[dD]xfId="(\d{1,5})"/g) : -1);
  });
  const [macro, meta] = ['vbaProject', 'sheetMetadata'].map(type => own.some(x => x.type === type));
  const late = /\sdate1904\s*=\s*["'](?:1|true)["']/.test(first(book.xml, 'workbookPr')); // 1904년부터 세는 파일

  // 무엇을 잃었는지 센다
  const lost = {};
  const missing = new Set();
  const lose = (path, type) => {
    const what = LOST[type];
    if (what && !missing.has(path)) {
      missing.add(path);
      lost[what] = (lost[what] ?? 0) + 1;
    }
  };
  others.forEach(x => reach.has(x.path) || lose(x.path, x.type));
  for (const key of parts.keys()) {
    web.links(key).all.forEach(x => x.outside || x.inside || reach.has(x.path) || lose(x.path, x.type));
  }
  left.filter(x => x.part.root === 'worksheet').forEach(({ key, part }) => { // 이음까지 사라졌으면 무엇이 있었는지만 안다
    const { all } = web.links(key);
    [['drawing', 'drawing'], ['legacyDrawing', 'comments'], ['tablePart', 'table']].forEach(([tag, type]) => each(part.xml.slice(-20000), tag).forEach((x, i) => {
      const id = Array.from(pointers(`<a xmlns:r="${SPACES.r}">${x}</a>`))[0];
      id && !all.some(y => y.id === id) && lose(`${key} ${tag} ${i}`, type);
    }));
  });
  const used = Array.from(parts.values()).filter(x => reach.has(x.key) || core.has(x.key));
  // 무엇이 들었는지, 어디서 시작하는지, 시트가 어느 조각인지를 적은 목록 셋. 하나라도 어긋나면 엑셀은 파일을 열지 않는다
  const lists = ['[content_types].xml', '_rels/.rels', book.rels].every(key => parts.get(key)?.good && !parts.get(key).hurt)
    && book.told && [book.key, ...left.map(x => x.key)].every(key => /(?:main|sheet)\+xml$/i.test(types.says(key))) && (!book.good || left.every(x => x.link));
  const report = {
    listed,
    from,
    lists,
    book: book.good,
    bare: left.filter(x => !x.called).length, // 이름이 사라져서 번호를 붙인 시트
    lost,
    macro, // listed: 차례표가 멀쩡했는지, from: 앞에 붙은 다른 글의 길이
    gone: off.map(x => x.name),
    fitted, // 제목 줄과 맞춘 표
    still,
    names: named.lost.length,
    twice: named.twice,
    soothed: used.some(x => x.soothed),
    unsure: used.filter(x => x.unsure).map(x => left.find(y => y.key === x.key)?.name ?? x.root),
    hurt: used.some(x => x.hurt),
  };

  // bare 면 값과 숫자 꼴만 담는다. 모양까지 살린 파일이 그래도 안 열릴 때 쓴다
  const build = async (bare = false) => {
    const shown = bare ? left.filter(x => x.part.root === 'worksheet') : left; // 차트만 있는 시트에는 값이 없다
    if (!shown.length) {
      return undefined;
    }
    const [files, changed] = [new Map([['[content_types].xml', { name: '[Content_Types].xml' }]]), new Map()]; // 맨 앞에 온다
    const put = (key, name, xml) => {
      const file = parts.get(key);
      if (file && !file.changed && (xml === undefined || file.xml === xml)) {
        const { piece } = file;
        files.set(key, { name: file.name, size: piece.size, method: piece.method, crc: piece.sum ?? crc(unpack(piece).bytes), part: () => piece.data });
      }
      else {
        files.set(key, { name: file?.name ?? name });
        changed.set(key, xml ?? file.xml);
      }
    };
    const styles = mendStyles(style, need, looks, bare);
    const strings = mendWords(text, words, { known, bare });
    const ctx = { styles: styles.have, frozen, meta: meta && !bare, late, bare };
    const sheets = [];
    for (const one of shown) {
      await rest();
      const { key, part } = one;
      const { all, good } = web.links(key);
      const ties = bare ? [] : good.filter(x => x.outside || x.inside || reach.has(x.path));
      let made = part.root === 'worksheet' ? fix(part.xml, part.good, ctx) : { xml: web.texts.get(key) ?? part.xml, told: {}, wrong: 0 };
      const strays = bare ? [] : Array.from(pointers(made.xml)).filter(id => !ties.some(x => x.id === id));
      if (strays.length) {
        made = { ...made, xml: unlink(made.xml, part.root, strays) ?? made.xml };
      }
      put(key, part.name, made.xml);
      ties.length && put(relsOf(key), relsOf(part.name), ties.length === all.length ? undefined : relsXml(ties.map(x => x.raw)));
      const { xml: _, ...told } = made;
      sheets.push({ ...told, name: one.name, called: one.called, good: part.good, ended: part.root !== 'worksheet' || ended(part.xml), hurt: Boolean(part.hurt), same: made.xml === part.xml });
    }
    const [styleKey, wordKey] = [style?.key ?? 'xl/styles.xml', text?.key ?? 'xl/sharedstrings.xml'];
    put(styleKey, 'xl/styles.xml', styles.xml);
    const hasWords = words >= 0 || (text && !bare);
    hasWords && put(wordKey, 'xl/sharedStrings.xml', strings.xml);
    bare || reach.forEach((key) => {
      if (!files.has(key) && !core.has(key)) {
        put(key, '', web.texts.get(key));
        const { all, good } = web.links(key);
        const ties = good.filter(x => x.outside || x.inside || reach.has(x.path));
        ties.length && put(relsOf(key), '', ties.length === all.length ? undefined : relsXml(ties.map(x => x.raw)));
      }
    });

    // 통합 문서와 그 이음
    const way = book.key.slice(0, book.key.lastIndexOf('/') + 1);
    const target = key => esc(key.startsWith(way) ? files.get(key).name.slice(way.length) : `/${files.get(key).name}`);
    const kind = ({ link, part }) => link?.type ?? ({ chartsheet: 'chartsheet', dialogsheet: 'dialogsheet' }[part.root] ?? 'worksheet');
    const again = shown.map((x, i) => x.link ? x.link.raw.replace(/\sId\s*=\s*(?:"[^"]*"|'[^']*')/, ` Id="rsv${i + 1}"`) : relation(`rsv${i + 1}`, kind(x), target(x.key)));
    const visible = shown.some(x => !x.state);
    const ids = new Set();
    const tags = shown.map((x, i) => {
      let id = x.id > 0 && x.id < 65535 ? x.id : 1;
      while (ids.has(id)) {
        id += 1;
      }
      ids.add(id);
      return `<sheet name="${esc(x.name)}" sheetId="${id}"${x.state && (visible || i) ? ` state="${x.state}"` : ''} r:id="rsv${i + 1}"/>`;
    }).join('');
    const calc = attrs(first(book.xml, 'calcPr'));
    const fresh = `<calcPr calcId="191029"${calc.calcMode === 'manual' ? ' calcMode="manual"' : ''}${calc.iterate === '1' ? ' iterate="1"' : ''} fullCalcOnLoad="1"/>`;
    const outs = bare ? [] : own.filter(x => reach.has(x.path) && x.type !== 'pivotCacheDefinition');
    const pivots = bare ? [] : Array.from(caches, ([id, path], i) => ({ id, link: links.find(x => x.path === path)?.id ?? `rsvP${i + 1}`, path }));
    // 통합 문서의 글을 두더라도, 바뀐 시트의 식은 다시 계산하라고 적는다
    const kept = !bare && calm && visible;
    let xml = book.xml;
    if (kept) {
      xml = sheets.every(x => x.same) && !strings.lost ? xml : /<calcPr(?=[\s/>])/.test(xml) ? xml.replace(/<calcPr(?=[\s/>])[^<>]*(?:\/>|>\s*<\/calcPr>)/, () => fresh) : xml;
    }
    else {
      const date1904 = late ? '<workbookPr date1904="1"/>' : '';
      const root = /<workbook(?=[\s>])[^<>]*>/.exec(xml.slice(0, 5000))?.[0] ?? '';
      const own = root && !bare && !flaw(`${root}</workbook>`) ? root.includes('xmlns:r=') ? root : root.replace(/>$/, ` xmlns:r="${SPACES.r}">`) : `<workbook xmlns="${MAIN}" xmlns:r="${SPACES.r}">`;
      const body = more => [
        more ? first(xml, 'workbookPr') || date1904 : date1904,
        '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>',
        `<sheets>${tags}</sheets>`,
        more && outer.length ? `<externalReferences>${outer.join('')}</externalReferences>` : '',
        more && named.list.length ? `<definedNames>${named.list.join('')}</definedNames>` : '',
        fresh,
        more && pivots.length ? `<pivotCaches>${pivots.map(x => `<pivotCache cacheId="${x.id}" r:id="${x.link}"/>`).join('')}</pivotCaches>` : '',
      ].join('');
      xml = `${HEAD}${own}${body(!bare)}</workbook>`;
      xml = flaw(xml) ? `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${SPACES.r}">${body(false)}</workbook>` : xml;
    }
    put(book.key, book.name, xml);
    const same = links.filter(x => x.outside || (x.type !== 'calcChain' && files.has(x.path)));
    const lines = kept
      ? [...same.map(x => x.raw), ...links.some(x => x.type === 'styles') ? [] : [relation('rsvStyles', 'styles', target(styleKey))], ...hasWords && !links.some(x => x.type === 'sharedStrings') ? [relation('rsvWords', 'sharedStrings', target(wordKey))] : []]
      : [...again, relation('rsvStyles', 'styles', target(styleKey)), hasWords ? relation('rsvWords', 'sharedStrings', target(wordKey)) : '', ...outs.map(x => x.raw), ...pivots.map(x => links.find(y => y.id === x.link)?.raw ?? relation(x.link, 'pivotCacheDefinition', target(x.path)))];
    put(book.rels, relsOf(book.name), relsXml(lines));

    // 맨 바깥의 이음과 내용 목록
    const docs = [['docprops/core.xml', 'core-properties'], ['docprops/app.xml', 'extended-properties']].filter(([key]) => files.has(key));
    const more = roots.filter(x => files.has(x.path) && !docs.some(([key]) => key === x.path));
    put('_rels/.rels', '_rels/.rels', relsXml([
      relation('rId1', 'officeDocument', esc(book.name)),
      ...docs.map(([key, type], i) => relation(`rd${i + 1}`, type, esc(files.get(key).name))),
      ...more.map((x, i) => x.raw.replace(/\sId\s*=\s*(?:"[^"]*"|'[^']*')/, ` Id="rm${i + 1}"`)),
    ]));
    const root = key => ({ [styleKey]: 'styleSheet', [wordKey]: 'sst' })[key] ?? parts.get(key)?.root;
    const names = Array.from(files).filter(([key]) => key !== '[content_types].xml' && !key.endsWith('.rels')).map(([key, { name }]) => [key, name, root(key)]);
    const withMacro = macro && !bare;
    changed.set('[content_types].xml', types.write(names, { key: book.key, type: withMacro ? BOOK.macro : BOOK.plain }));
    const idle = !style && need < 1 && looks < 0 && !links.some(x => x.type === 'styles') && styleKey; // 모양을 하나도 안 쓰는 파일에는 모양 조각이 없어도 된다
    const touched = Array.from(changed.keys()).filter(key => !['[content_types].xml', '_rels/.rels', book.rels, idle].includes(key)).length; // 목록 셋은 늘 새로 적는다
    return { files, changed, touched, sheets, words: strings.lost, word: strings.first, long: strings.long, styles: styles.lost && (need > 0 || links.some(x => x.type === 'styles')), macro: withMacro && MACRO };
  };
  return { report, build };
}
