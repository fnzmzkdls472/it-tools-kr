// 조각끼리의 이음. 쓸 수 없는 조각을 가리키던 곳을 지우고, 지울 수 없으면 그 조각도 쓰지 않는다
import { linksOf, relsOf } from './package.js';
import { count } from './xml.js';

const SPACE = /\sxmlns:(\w+)\s*=\s*["']http:\/\/(?:schemas\.openxmlformats\.org\/officeDocument\/2006|purl\.oclc\.org\/ooxml\/officeDocument)\/relationships["']/g;
// 글에서 다른 조각을 가리키는 번호들
export function pointers(xml) {
  const names = new Set(Array.from(xml.matchAll(SPACE), x => x[1]));
  return new Set(Array.from(names).flatMap(name => Array.from(xml.matchAll(new RegExp(`\\s${name}:\\w+\\s*=\\s*(?:"([^"]+)"|'([^']+)')`, 'g')), x => x[1] ?? x[2])));
}

const IN_SHEET = ['drawing', 'legacyDrawing', 'legacyDrawingHF', 'drawingHF', 'picture', 'tablePart', 'hyperlink', 'oleObjects', 'controls', 'customPr', 'ext'];
const NEEDS = { pivotTableDefinition: 'pivotCacheDefinition' }; // 이것 없이는 쓸 수 없다
const safe = text => text.replace(/[^\w-]/g, '\\$&');

// ids 를 가리키는 곳을 지운 글. 지울 수 없으면 undefined
export function unlink(xml, root, ids) {
  const points = new RegExp(`\\s\\w+:\\w+\\s*=\\s*["'](?:${ids.map(safe).join('|')})["']`);
  const without = (names, text) => names.reduce((all, name) => all.replace(new RegExp(`<(${name})(?=[\\s/>])(?:[^<>]*/>|[\\s\\S]*?</\\1>)`, 'g'), one => points.test(one) ? '' : one), text);
  if (['worksheet', 'chartsheet', 'dialogsheet', 'macrosheet'].includes(root)) {
    const cut = without(IN_SHEET, xml)
      .replace(/<(?:pageSetup|customSheetView)(?=\s)[^<>]*>/g, x => x.replace(points, ''))
      .replace(/<(tableParts|hyperlinks|customProperties|extLst)(?:\s[^<>]*)?>\s*<\/\1>/g, '')
      .replace(/<mc:AlternateContent[^<>]*>\s*(?:<mc:(?:Choice|Fallback)[^<>]*(?:\/>|>\s*<\/mc:(?:Choice|Fallback)>)\s*)*<\/mc:AlternateContent>/g, '');
    const now = cut.replace(/<tableParts(?:\s[^<>]*)?\/>/g, '').replace(/<tableParts(?:\s[^<>]*)?>/, () => `<tableParts count="${count(cut, 'tablePart')}">`);
    return root === 'chartsheet' && !/<drawing[\s/]/.test(now) ? undefined : now;
  }
  if (root === 'wsDr') {
    return without(['(?:\\w+:)?(?:twoCell|oneCell|absolute)Anchor'], xml);
  }
  if (root === 'chartSpace') {
    return without(['c:externalData', 'c:userShapes'], xml);
  }
  if (root === 'pivotCacheDefinition') { // 담아 둔 자료가 없으면 열 때 새로 읽는다
    return xml.replace(/<pivotCacheDefinition(?=\s)[^<>]*>/, x => x.replace(points, '').replace(/\s(?:saveData|refreshOnLoad)="[^"]*"/g, '').replace(/>$/, ' saveData="0" refreshOnLoad="1">'));
  }
  return undefined;
}

// 어느 조각을 쓸 수 있는지 가려낸다. dead: 처음부터 쓸 수 없는 것, later: 나중에 따로 고칠 것(시트)
// { dead, texts: 이름 → 고친 글, links(이름) → { all, good } }
export function settle(parts, dead, later) {
  const texts = new Map();
  const all = new Map(Array.from(parts.keys()).filter(key => !key.endsWith('.rels')).map(key => [key, linksOf(parts.get(relsOf(key))?.xml ?? '', key)]));
  const alive = x => x.outside || x.inside || (parts.has(x.path) && !dead.has(x.path));
  const links = key => ({ all: all.get(key) ?? [], good: (all.get(key) ?? []).filter(alive) });
  for (let again = true; again;) {
    again = false;
    for (const [key, { xml, root }] of parts) {
      if (xml === undefined || !all.has(key) || dead.has(key) || later.has(key)) {
        continue;
      }
      const { good } = links(key);
      const now = texts.get(key) ?? xml;
      const off = Array.from(pointers(now)).filter(id => !good.some(x => x.id === id));
      const next = off.length ? unlink(now, root, off) : now;
      if (next === undefined || (NEEDS[root] && !good.some(x => x.type === NEEDS[root]))) {
        dead.add(key);
        again = true;
      }
      else if (next !== now) {
        texts.set(key, next);
      }
    }
  }
  return { dead, texts, links };
}

// 시작하는 것들에서 이음을 따라가 닿는 조각들. 아무도 가리키지 않는 조각을 담으면 엑셀이 무엇인지 묻는다
export function reachable(starts, parts, { dead, links }) {
  const reach = new Set();
  const visit = (key) => {
    if (!reach.has(key) && !dead.has(key) && parts.has(key)) {
      reach.add(key);
      links(key).good.forEach(x => x.outside || x.inside || visit(x.path));
    }
  };
  starts.forEach(visit);
  return reach;
}
