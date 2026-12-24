// 엑셀 파일을 이루는 조각들의 딸린 일: 누가 누구를 가리키는지, 무엇이라고 적어 두는지
import { attrs, beside } from '../check/book.js';
import { SPACES, each } from './xml.js';

const DOC = 'application/vnd.openxmlformats-officedocument.';
const SHEET = `${DOC}spreadsheetml.`;
export const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
export const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

// 맨 바깥 꼬리표나 이름 → 무엇인지. 앞에서부터 맞는 것을 쓴다
const TYPES = [
  ['worksheet', `${SHEET}worksheet+xml`],
  ['chartsheet', `${SHEET}chartsheet+xml`],
  ['dialogsheet', `${SHEET}dialogsheet+xml`],
  ['sst', `${SHEET}sharedStrings+xml`],
  ['styleSheet', `${SHEET}styles+xml`],
  ['comments', `${SHEET}comments+xml`],
  ['table', `${SHEET}table+xml`],
  ['pivotTableDefinition', `${SHEET}pivotTable+xml`],
  ['pivotCacheDefinition', `${SHEET}pivotCacheDefinition+xml`],
  ['pivotCacheRecords', `${SHEET}pivotCacheRecords+xml`],
  ['externalLink', `${SHEET}externalLink+xml`],
  ['connections', `${SHEET}connections+xml`],
  ['queryTable', `${SHEET}queryTable+xml`],
  ['metadata', `${SHEET}sheetMetadata+xml`],
  ['calcChain', `${SHEET}calcChain+xml`],
  ['macrosheet', 'application/vnd.ms-excel.macrosheet+xml'],
  ['rvData', 'application/vnd.ms-excel.rdrichvalue+xml'],
  ['rvStructures', 'application/vnd.ms-excel.rdrichvaluestructure+xml'],
  ['rvTypesInfo', 'application/vnd.ms-excel.rdrichvaluetypes+xml'],
  ['richValueRels', 'application/vnd.ms-excel.richvaluerel+xml'],
  ['theme', `${DOC}theme+xml`],
  ['wsDr', `${DOC}drawing+xml`],
  ['chartSpace', `${DOC}drawingml.chart+xml`],
  ['chartStyle', 'application/vnd.ms-office.chartstyle+xml'],
  ['colorStyle', 'application/vnd.ms-office.chartcolorstyle+xml'],
  ['coreProperties', 'application/vnd.openxmlformats-package.core-properties+xml'],
  ['threadedComments', 'application/vnd.ms-excel.threadedcomments+xml'],
  ['personList', 'application/vnd.ms-excel.person+xml'],
];
const ENDS = { rels: 'application/vnd.openxmlformats-package.relationships+xml', xml: 'application/xml', vml: `${DOC}vmlDrawing`, png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff', svg: 'image/svg+xml', emf: 'image/x-emf', wmf: 'image/x-wmf', bin: `${SHEET}printerSettings`, xlsx: `${SHEET}sheet`, docx: `${DOC}wordprocessingml.document`, pptx: `${DOC}presentationml.presentation` };
export const BOOK = { plain: `${SHEET}sheet.main+xml`, macro: 'application/vnd.ms-excel.sheet.macroEnabled.main+xml' };
export const MACRO = 'application/vnd.ms-office.vbaProject';

function typeOf(key, root) {
  if (key === 'docprops/app.xml') {
    return `${DOC}extended-properties+xml`;
  }
  if (key === 'docprops/custom.xml') {
    return `${DOC}custom-properties+xml`;
  }
  return key.endsWith('vbaproject.bin') ? MACRO : TYPES.find(([name]) => name === root)?.[1];
}

// ---- 조각끼리의 이음(.rels)
export const relsOf = key => `${key.slice(0, key.lastIndexOf('/') + 1)}_rels/${key.slice(key.lastIndexOf('/') + 1)}.rels`;
export const ownerOf = key => key.replace(/(^|\/)_rels\/([^/]*)\.rels$/, '$1$2');
// 이음들: [{ id, type: 끝말, raw: 온 글, outside, path: 소문자 }]. 끊긴 글이어도 온전한 것은 읽는다
export function linksOf(xml, owner) {
  return each(xml, 'Relationship').map((raw) => {
    const x = attrs(raw.slice(13));
    const [outside, inside] = [x.TargetMode === 'External', (x.Target ?? '').startsWith('#')]; // inside: 파일 안의 자리
    return { id: x.Id ?? '', type: (x.Type ?? '').split('/').pop(), raw, outside, inside, path: outside || inside ? x.Target ?? '' : beside(owner, x.Target ?? '').toLowerCase() };
  }).filter(x => x.id);
}
export const relsXml = list => `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${list.join('')}</Relationships>`;
export const relation = (id, type, target, more = '') => `<Relationship Id="${id}" Type="${type === 'core-properties' ? `${PACKAGE}/relationships/metadata/core-properties` : `${SPACES.r}/${type}`}" Target="${target}"${more}/>`;

// ---- 무엇이 들었는지 적은 글([Content_Types].xml). old: 원래 글, good: 그 글이 멀쩡한지
export function contents(old, good) {
  const [ends, names] = [new Map(), new Map()];
  each(old, 'Default').map(x => attrs(x)).forEach(x => x.Extension && x.ContentType && ends.set(x.Extension.toLowerCase(), x.ContentType));
  each(old, 'Override').map(x => attrs(x)).forEach(x => x.PartName && x.ContentType && names.set(x.PartName.replace(/^\//, '').toLowerCase(), x.ContentType));
  ['rels', 'xml'].forEach(end => ends.has(end) || ends.set(end, ENDS[end]));
  const end = key => key.split('.').pop();
  // 따로 적을 이름. 끝 글자로 이미 아는 것이면 ''. 무엇인지 알 길이 없으면 undefined
  const type = (key, root) => {
    const own = names.get(key) ?? typeOf(key, root);
    if (own) {
      return own;
    }
    if (end(key) === 'xml') {
      return good || key.startsWith('customxml/') || root === 'MapInfo' ? '' : undefined;
    }
    return ends.has(end(key)) || ENDS[end(key)] ? '' : undefined;
  };
  return {
    type,
    says: key => names.get(key) ?? ends.get(end(key)) ?? '', // 받은 파일에는 무엇이라고 적혀 있는지
    // parts: [[소문자 이름, 이름, 맨 바깥 꼬리표], …], book: { key, type } 통합 문서
    write(parts, book) {
      const [all, list] = [new Map(ends), []];
      parts.forEach(([key, name, root]) => {
        const one = key === book.key ? book.type : type(key, root);
        one && list.push(`<Override PartName="/${name}" ContentType="${one}"/>`);
        one || all.has(end(key)) || all.set(end(key), ENDS[end(key)]);
      });
      return `${HEAD}<Types xmlns="${PACKAGE}/content-types">${Array.from(all, ([x, y]) => `<Default Extension="${x}" ContentType="${y}"/>`).join('')}${list.join('')}</Types>`;
    },
  };
}
