// 시트에서 칸들의 앞과 뒤에 오는 것(창 틀, 열 너비, 합친 칸, 목록, 그림의 이음 …)을 엑셀이 받는 차례와 꼴로 맞춘다
import { COLS, ROWS, column } from '../check/formula.js';
import { attrs, plain } from '../check/book.js';
import { flaw, parts } from './xml.js';

const HEAD = ['sheetPr', 'dimension', 'sheetViews', 'sheetFormatPr', 'cols'];
const FOOT = ['sheetCalcPr', 'sheetProtection', 'protectedRanges', 'scenarios', 'autoFilter', 'sortState', 'dataConsolidate', 'customSheetViews', 'mergeCells', 'phoneticPr', 'conditionalFormatting', 'dataValidations', 'hyperlinks', 'printOptions', 'pageMargins', 'pageSetup', 'headerFooter', 'rowBreaks', 'colBreaks', 'customProperties', 'cellWatches', 'ignoredErrors', 'smartTags', 'drawing', 'legacyDrawing', 'legacyDrawingHF', 'drawingHF', 'picture', 'oleObjects', 'controls', 'webPublishItems', 'tableParts', 'extLst'];
const MANY = ['conditionalFormatting', 'mc:AlternateContent'];
// 안에 하나도 없으면 적지 말아야 하는 것(tableParts 와 extLst 는 비어 있어도 엑셀이 연다)
const FILLED = ['sheetViews', 'cols', 'protectedRanges', 'scenarios', 'customSheetViews', 'mergeCells', 'conditionalFormatting', 'dataValidations', 'hyperlinks', 'customProperties', 'cellWatches', 'ignoredErrors', 'smartTags', 'oleObjects', 'controls', 'webPublishItems'];
const LIST = 255; // 목록에 바로 적을 수 있는 글자

const inside = xml => /^<[^>]*[^/]>([\s\S]*)<\/[^>]*>$/.exec(xml)?.[1] ?? '';
const open = xml => /^<[^>]*>/.exec(xml)[0];
const wrap = (xml, list) => list.length ? `${open(xml).replace(/\scount\s*=\s*(?:"\d*"|'\d*')/, '').replace(/>$/, ` count="${list.length}">`)}${list.join('')}</${/^<([\w:.-]+)/.exec(xml)[1]}>` : '';

// 엑셀이 아는 속성과 값의 꼴: ! 꼭 있어야 하는 것, # 숫자, ? 예나 아니요, * 아무 글이나, 그 밖에는 쓸 수 있는 말. 모르는 것이 적혀 있으면 엑셀이 파일을 열지 않는다
const MARKS = Object.fromEntries(Object.entries({
  sheetView: 'workbookViewId!# windowProtection? showFormulas? showGridLines? showRowColHeaders? showZeros? rightToLeft? tabSelected? showRuler? showOutlineSymbols? defaultGridColor? showWhiteSpace? view=normal|pageBreakPreview|pageLayout topLeftCell* colorId# zoomScale# zoomScaleNormal# zoomScaleSheetLayoutView# zoomScalePageLayoutView#',
  sheetFormatPr: 'defaultRowHeight!# baseColWidth# defaultColWidth# customHeight? zeroHeight? thickTop? thickBottom? outlineLevelRow# outlineLevelCol#',
  col: 'min!# max!# width# style# hidden? bestFit? customWidth? phonetic? outlineLevel# collapsed?',
  mergeCell: 'ref!*',
  printOptions: 'horizontalCentered? verticalCentered? headings? gridLines? gridLinesSet?',
  pageMargins: 'left!# right!# top!# bottom!# header!# footer!#',
  pageSetup: 'paperSize# paperHeight* paperWidth* scale# firstPageNumber# fitToWidth# fitToHeight# pageOrder=downThenOver|overThenDown orientation=default|portrait|landscape usePrinterDefaults? blackAndWhite? draft? cellComments=none|asDisplayed|atEnd useFirstPageNumber? errors=displayed|blank|dash|NA horizontalDpi# verticalDpi# copies#',
}).map(([name, list]) => [name, new Map(list.split(' ').map((one) => {
  const [, id, must, how] = /^(\w+)(!?)(.*)$/.exec(one);
  return [id, { must: Boolean(must), fits: how === '#' ? /^-?[\d.]+(?:E[+-]?\d+)?$/i : how === '?' ? /^(?:0|1|true|false)$/ : how === '*' ? /^/ : new RegExp(`^(?:${how.slice(1)})$`) }];
}))]));
const TIED = ['drawing', 'legacyDrawing', 'legacyDrawingHF', 'picture', 'tablePart']; // 다른 조각을 가리키지 않으면 뜻이 없는 것
function known(name, xml) {
  if (TIED.includes(name)) {
    return /\s\w+:id\s*=/.test(open(xml));
  }
  const all = MARKS[name] ?? new Map();
  const marks = all.size ? Array.from(open(xml).matchAll(/\s([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g), x => [x[1], x[2] ?? x[3]]).filter(([id]) => !id.includes(':') && id !== 'xmlns') : [];
  return marks.every(([id, value]) => all.get(id)?.fits.test(value)) && Array.from(all).every(([id, { must }]) => !must || marks.some(x => x[0] === id));
}

function area(text) {
  const found = /^\$?([A-Z]{1,3})\$?(\d{1,7})(?::\$?([A-Z]{1,3})\$?(\d{1,7}))?$/.exec(text ?? '');
  if (!found) {
    return undefined;
  }
  const [a, b] = [column(found[1]), Number(found[2])];
  const [c, d] = found[3] ? [column(found[3]), Number(found[4])] : [a, b];
  return a <= c && b <= d && b > 0 && c <= COLS && d <= ROWS ? [b, a, d, c] : undefined;
}

// 서로 겹치는 합친 칸은 앞의 것만 남긴다. 한 칸짜리와 시트 밖의 것도 버린다
function merges(xml, told) {
  const list = parts(inside(xml)).map(x => ({ xml: x.xml, at: known('mergeCell', x.xml) ? area(attrs(x.xml.slice(10)).ref) : undefined }));
  const rows = new Map(); // 줄 → 그 줄에 놓인 것들
  const good = list.filter(({ at }) => {
    if (!at || (at[0] === at[2] && at[1] === at[3])) {
      return false;
    }
    const [top, left, bottom, right] = at;
    if (bottom - top > 5000) { // 열을 통째로 합친 것은 겹치는지 보지 않는다
      return true;
    }
    for (let r = top; r <= bottom; r++) {
      if ((rows.get(r) ?? []).some(([a, b]) => a <= right && b >= left)) {
        return false;
      }
    }
    for (let r = top; r <= bottom; r++) {
      rows.set(r, [...(rows.get(r) ?? []), [left, right]]);
    }
    return true;
  });
  if (good.length === list.length) {
    return xml;
  }
  told.merges = (told.merges ?? 0) + list.length - good.length;
  return wrap(xml, good.map(x => x.xml));
}

// 열 너비. 차례가 어긋나거나 겹치면 다시 맞춘다
function widths(xml, told, styles) {
  const all = parts(inside(xml));
  const list = all.filter(x => known('col', x.xml)).map(x => ({ xml: x.xml, ...attrs(x.xml.slice(4)) })).map(x => ({ ...x, min: Number(x.min), max: Number(x.max) }));
  let last = 0;
  const wrong = list.length < all.length || list.some((x) => {
    const bad = !(x.min > last && x.max >= x.min && x.max <= COLS) || Number(x.style ?? 0) >= styles || Number(x.width ?? 0) > 255;
    last = x.max;
    return bad;
  });
  if (!wrong) {
    return xml;
  }
  told.widths = 1;
  last = 0;
  const good = list.filter(x => x.min > 0 && x.max >= x.min).sort((a, b) => a.min - b.min).flatMap((x) => {
    const [from, to] = [Math.max(x.min, last + 1), Math.min(x.max, COLS)];
    if (from > to) {
      return [];
    }
    last = to;
    return [x.xml.replace(/\smin\s*=\s*(?:"[^"]*"|'[^']*')/, ` min="${from}"`).replace(/\smax\s*=\s*(?:"[^"]*"|'[^']*')/, ` max="${to}"`)
      .replace(/\sstyle\s*=\s*(?:"(\d*)"|'(\d*)')/, (all, a, b) => Number(a ?? b) < styles ? all : '')
      .replace(/\swidth\s*=\s*(?:"([^"]*)"|'([^']*)')/, (all, a, b) => Number(a ?? b) <= 255 ? all : ' width="255"')];
  });
  return good.length ? `${open(xml)}${good.join('')}</cols>` : '';
}

function tell(told, key, n) {
  if (n) {
    told[key] = (told[key] ?? 0) + n;
  }
}
const formulas = xml => Array.from(xml.matchAll(/<(formula[12]?|xm:f)(?:\s[^<>]*)?>([^<]*)<\/\1>/g), x => x[2]);
const literal = text => /^\s*"/.test(plain(text)) && plain(text).trim().length - 2 > LIST;

// frozen(식): 사라진 것을 가리키는 식인지. told 에는 무엇을 몇 개 고쳤는지 적는다
function clean(name, xml, { styles, frozen, told }) {
  if (name === 'cols') {
    return widths(xml, told, styles);
  }
  if (name === 'mergeCells') {
    return merges(xml, told);
  }
  if (name === 'dataValidations') {
    const list = parts(inside(xml)).map(x => x.xml);
    const good = list.filter(x => !formulas(x).some(f => literal(f) || frozen(f)));
    tell(told, 'lists', list.length - good.length);
    return good.length === list.length ? xml : wrap(xml, good);
  }
  if (name === 'conditionalFormatting') {
    const list = parts(inside(xml)).map(x => x.xml);
    const good = list.filter(x => !formulas(x).some(frozen));
    tell(told, 'looks', list.length - good.length);
    return good.length === list.length ? xml : good.some(x => x.startsWith('<cfRule')) ? `${open(xml)}${good.join('')}</conditionalFormatting>` : '';
  }
  if (name === 'extLst' && formulas(xml).some(frozen)) { // 새 엑셀의 목록과 조건부 서식
    const good = parts(inside(xml)).map(x => x.xml).filter(x => !formulas(x).some(frozen));
    return good.length ? `<extLst>${good.join('')}</extLst>` : '';
  }
  return xml;
}

function side(xml, names, ctx) {
  const seen = new Set();
  let [last, moved] = [0, false];
  const list = parts(xml).map(({ name, xml: one }) => {
    const at = name === 'mc:AlternateContent' ? last : names.indexOf(name);
    const twice = seen.has(name) && !MANY.includes(name);
    const empty = FILLED.includes(name) && !/<[\w:]/.test(inside(one));
    const strange = !known(name, one) || (['sheetViews', 'tableParts'].includes(name) && parts(inside(one)).some(x => !known(x.name, x.xml)));
    if (at < 0 || twice || empty || strange) {
      moved = true;
      return undefined;
    }
    seen.add(name);
    moved ||= at < last;
    last = Math.max(at, last);
    return { at, was: one, xml: clean(name, one, ctx) };
  }).filter(Boolean);
  if (moved) {
    ctx.told.order = 1;
  }
  return moved || list.some(x => x.xml !== x.was) ? list.sort((a, b) => a.at - b.at).map(x => x.xml).join('') : xml;
}

// 앞과 뒤를 맞춘 것. 고칠 것이 없으면 받은 그대로다
export const before = (xml, ctx) => side(xml, HEAD, ctx);
export const after = (xml, ctx) => side(xml, FOOT, ctx);

// 끊긴 글에서 온전한 것만 골라 앞과 뒤를 만든다
export function pick(xml, names, bare) {
  const allow = bare ? ['sheetFormatPr', 'cols', 'mergeCells'] : names === 'head' ? HEAD.filter(x => x !== 'dimension') : FOOT.filter(x => x !== 'extLst');
  return parts(xml, true).filter(x => allow.includes(x.name) && !flaw(x.xml, true)).map(x => x.xml).join('');
}
