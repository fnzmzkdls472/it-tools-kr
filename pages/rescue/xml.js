// 엑셀 파일 안의 글(XML)이 멀쩡한지 보고, 고칠 수 있는 흠을 고친다. 무슨 글인지는 모른다
import { OWN } from '../check/book.js';

const WORD = '[A-Za-z_\\u0080-\\uFFFF][\\w.\\-\\u0080-\\uFFFF]*';
const NAME = `${WORD}(?::${WORD})?`;
const TAG = new RegExp(`<(?:(${NAME})((?:\\s+${NAME}\\s*=\\s*(?:"[^"<]*"|'[^'<]*'))*)\\s*(/?)>|/(${NAME})\\s*>|!--[\\s\\S]*?-->|\\?[\\s\\S]*?\\?>|!DOCTYPE[^>\\[]*>)`, 'y');
const LOOSE = /&(?!(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});)/gi; // 홀로 선 &
const ODD = /(?![\t\n\r\x7F-\x9F])[\p{Cc}\uFFFE\uFFFF]/gu; // XML 에 적을 수 없는 글자
const DATA = /<!\[CDATA\[[\s\S]*?\]\]>/g;
const FIRST = /^\s*<\?xml\b[\s\S]*?\?>/; // 맨 앞의 <?xml … ?>
const PROPER = /^<\?xml\s+version=(["'])1\.\d\1(?:\s+encoding=(["'])[\w.-]+\2)?(?:\s+standalone=(["'])(?:yes|no)\3)?\s*\?>/;

// 앞에 붙이는 이름(r:, x14ac: …)이 뜻하는 것
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export const SPACES = {
  r: OFFICE,
  mc: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
  x14ac: 'http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac',
  x14: 'http://schemas.microsoft.com/office/spreadsheetml/2009/9/main',
  xm: 'http://schemas.microsoft.com/office/excel/2006/main',
  xr: 'http://schemas.microsoft.com/office/spreadsheetml/2014/revision',
  xr2: 'http://schemas.microsoft.com/office/spreadsheetml/2015/revision2',
  xr3: 'http://schemas.microsoft.com/office/spreadsheetml/2016/revision3',
};

// 꼬리표 하나에 쓴 앞 이름들을 모은다
function gather(used, name, marks) {
  if (name.includes(':')) {
    used.add(name.split(':')[0]);
  }
  if (marks.includes(':')) {
    for (const [, one] of marks.replace(/"[^"]*"|'[^']*'/g, '').matchAll(/\s([A-Za-z_][\w.-]*):[\w.-]+\s*=/g)) {
      used.add(one);
    }
  }
}
// 그 가운데 뜻을 밝히지 않은 것들
const unknown = (used, xml) => Array.from(used).filter(name => name !== 'xml' && name !== 'xmlns' && !xml.includes(`xmlns:${name}=`));

// 처음으로 깨진 자리 { at, open: 그때 열려 있던 꼬리표들 }. 멀쩡하면 undefined. some 이면 글의 한 토막이라 이름의 뜻은 보지 않는다
export function flaw(text, some = false) {
  const xml = text.includes('<![CDATA[') ? text.replace(DATA, x => ' '.repeat(x.length)) : text;
  const [open, used] = [[], new Set()];
  let [at, roots] = [0, 0];
  for (let next = xml.indexOf('<'); next >= 0; next = xml.indexOf('<', at)) {
    TAG.lastIndex = next;
    const found = TAG.exec(xml);
    if (!found || (!open.length && /[^\s\uFEFF]/.test(xml.slice(at, next)))) {
      return { at: next, open };
    }
    const [, name, marks, closed, end] = found;
    if (name) {
      gather(used, name, marks);
      roots += open.length ? 0 : 1;
      if (roots > 1) {
        return { at: next, open };
      }
      closed || open.push(name);
    }
    else if (end && open.pop() !== end) {
      return { at: next, open };
    }
    at = TAG.lastIndex;
  }
  if (open.length || !roots || /\S/.test(xml.slice(at))) {
    return { at: xml.length, open };
  }
  return (!some && FIRST.test(xml) && !PROPER.test(xml)) || xml.search(LOOSE) >= 0 || xml.search(ODD) >= 0 || (!some && unknown(used, xml).length) ? { at: 0, open: [], small: true } : undefined;
}

// 뜻을 바꾸지 않고 고칠 수 있는 흠: 적을 수 없는 글자, 홀로 선 &, 밝히지 않은 이름
export function soothe(text) {
  const xml = FIRST.test(text) && !PROPER.test(text) ? text.replace(FIRST, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>') : text;
  const clean = xml.replace(ODD, '').split(/(<!\[CDATA\[[\s\S]*?\]\]>)/).map((x, i) => i % 2 ? x : x.replace(LOOSE, '&amp;')).join('');
  const used = new Set();
  for (const [, name, marks] of clean.matchAll(new RegExp(TAG.source, 'g'))) {
    name && gather(used, name, marks);
  }
  const names = unknown(used, clean).filter(name => SPACES[name]);
  return names.length ? clean.replace(new RegExp(`<${NAME}(?=[\\s/>])`), tag => `${tag}${names.map(name => ` xmlns:${name}="${SPACES[name]}"`).join('')}`) : clean;
}

// 깨진 자리에서 끊고, 열려 있던 것을 닫는다
export const finish = (xml, { at, open }) => xml.slice(0, at) + open.reduceRight((all, name) => `${all}</${name}>`, '');

const MARKS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = text => String(text).replace(/[&<>"]/g, x => MARKS[x]);
export const inner = xml => /^<[^>]*[^/]>([\s\S]*)<\/[^>]*>$/.exec(xml)?.[1] ?? '';
export const count = (xml, name) => (xml.match(new RegExp(`<${name}(?=[\\s/>])`, 'g')) ?? []).length;

// 온전한 <name …/> 이나 <name …>…</name> 들. 깨진 것은 건너뛴다. 안에 같은 이름이 겹치지 않는 것에만 쓴다
export function each(xml, name) {
  const start = new RegExp(`<${name}(?=[\\s/>])`, 'g');
  const list = [];
  for (let found = start.exec(xml); found; found = start.exec(xml)) {
    TAG.lastIndex = found.index;
    const tag = TAG.exec(xml);
    const end = tag?.[3] ? TAG.lastIndex : tag ? xml.indexOf(`</${name}>`, TAG.lastIndex) + name.length + 3 : 0;
    const one = end > TAG.lastIndex || tag?.[3] ? xml.slice(found.index, end) : '';
    if (one && !flaw(one, true)) {
      list.push(one);
      start.lastIndex = end;
    }
  }
  return list;
}
export const first = (xml, name) => each(xml, name)[0] ?? '';

// 나란히 놓인 꼬리표들을 하나씩 떼어 준다: [{ name, xml }]. 끊긴 자리에서 멈춘다. some 이면 짝이 맞지 않는 것은 건너뛰고 잇는다
export function parts(xml, some = false) {
  const list = [];
  for (let at = xml.indexOf('<'); at >= 0;) {
    TAG.lastIndex = at;
    const found = TAG.exec(xml);
    if (found?.[1]) {
      const name = found[1];
      let [end, deep] = [TAG.lastIndex, found[3] ? 0 : 1];
      const same = new RegExp(`<(/?)${name}(?=[\\s/>])[^<>]*?(/?)>`, 'g');
      same.lastIndex = end;
      for (let next = deep ? same.exec(xml) : null; next; next = deep ? same.exec(xml) : null) {
        deep += next[1] ? -1 : next[2] ? 0 : 1;
        end = same.lastIndex;
      }
      if (!deep) {
        list.push({ name, xml: xml.slice(at, end) });
        at = xml.indexOf('<', end);
        continue;
      }
    }
    if (!some && !found) {
      break;
    }
    at = xml.indexOf('<', found && !found[1] ? TAG.lastIndex : at + 1);
  }
  return list;
}

const letters = { 8: new TextDecoder(), 16: new TextDecoder('utf-16le'), 17: new TextDecoder('utf-16be') };
// 바이트를 글로 푼다. <x:row> 처럼 앞에 이름을 붙여 적는 프로그램이 있어서 그것을 뗀다
export function decode(bytes) {
  const [a, b] = bytes;
  const wide = a === 0xFF && b === 0xFE ? 16 : a === 0xFE && b === 0xFF ? 17 : 0;
  const text = letters[wide || 8].decode(bytes).replace(/^\uFEFF/, '');
  const xml = wide ? text.replace(/(<\?xml\b[^>]*encoding=["'])[^"']*/, '$1UTF-8') : text;
  const root = /<(?![?!])[^>]*>/.exec(xml.slice(0, 5000))?.[0] ?? '';
  const prefix = OWN.exec(root)?.[1];
  return prefix && root.startsWith(`<${prefix}:`) && !/\sxmlns=/.test(root)
    ? xml.replaceAll(`<${prefix}:`, '<').replaceAll(`</${prefix}:`, '</').replace(`xmlns:${prefix}=`, 'xmlns=')
    : xml;
}
export const rootOf = xml => /<(?:\w+:)?(\w+)[\s/>]/.exec(xml.slice(0, 5000))?.[1] ?? '';
