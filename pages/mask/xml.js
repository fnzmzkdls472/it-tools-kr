// 엑셀 파일 안의 글(XML)을 읽고 한 군데씩 바꿔 적는다. 바뀌지 않은 것은 한 글자도 건드리지 않는다
import { plain, words } from '../check/book.js';

const letters = { 8: new TextDecoder(), 16: new TextDecoder('utf-16le') };
const MAIN = /xmlns:(\w+)="http:\/\/(?:schemas\.openxmlformats\.org|purl\.oclc\.org\/ooxml)\/spreadsheetml\/(?:2006\/)?main"/;

// 조각 하나를 글로 푼다. <x:row> 처럼 앞에 이름을 붙여 적는 프로그램이 있어서 그것을 뗀다
export function open(file) {
  const bytes = file.read();
  const wide = bytes[0] === 0xFF && bytes[1] === 0xFE;
  const text = letters[wide ? 16 : 8].decode(bytes).replace(/^\uFEFF/, '');
  const xml = wide ? text.replace(/(<\?xml\b[^>]*encoding=["'])[^"']*/, '$1UTF-8') : text;
  const root = /<(?![?!])[^>]*>/.exec(xml.slice(0, 5000))?.[0] ?? '';
  const prefix = MAIN.exec(root)?.[1];
  return prefix && root.startsWith(`<${prefix}:`) && !/\sxmlns=/.test(root)
    ? xml.replaceAll(`<${prefix}:`, '<').replaceAll(`</${prefix}:`, '</').replace(`xmlns:${prefix}=`, 'xmlns=')
    : xml;
}
// 맨 바깥 꼬리표의 이름. 조각이 무엇인지는 이름보다 이것이 정확하다
export const rootOf = xml => /<(?:\w+:)?(\w+)[\s/>]/.exec(xml.slice(0, 5000))?.[1] ?? '';

const SIGNS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\n': '&#10;', '\t': '&#9;' };
const code = c => `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`;
export const inText = text => text.replace(/_x[0-9a-f]{4}_/gi, '_x005F$&').replace(/[&<>]/g, c => SIGNS[c]).replace(/\p{Cc}/gu, c => c === '\n' || c === '\t' ? c : code(c));
const inMark = text => text.replace(/_x[0-9a-f]{4}_/gi, '_x005F$&').replace(/[&<>"\n\t]/g, c => SIGNS[c]).replace(/\p{Cc}/gu, code);
export const inFormula = text => text.replace(/[&<>]/g, c => SIGNS[c]);

// <name>글</name> 의 글을 바꾼다. name 에는 '(?:xm:)?f' 처럼 적어도 된다
export function swapText(xml, name, fn, how = inText) {
  return xml.replace(new RegExp(`(<${name}(?:\\s[^>]*)?>)([^<]+)(?=</)`, 'g'), (all, tag, text) => {
    const now = how === inText ? words(text) : plain(text);
    const made = tag.endsWith('/>') ? now : fn(now);
    return made === now ? all : tag + how(made);
  });
}
// <name … mark="글"> 의 글을 바꾼다
export function swapMark(xml, name, mark, fn) {
  const one = new RegExp(`(\\s${mark}=)(?:"([^"]*)"|'([^']*)')`);
  return xml.replace(new RegExp(`<${name}\\s[^>]*>`, 'g'), tag => tag.replace(one, (all, before, a, b) => {
    const now = words(a ?? b);
    const made = fn(now);
    return made === now ? all : `${before}"${inMark(made)}"`;
  }));
}
export const dropMark = (xml, name, mark) => xml.replace(new RegExp(`(<${name}\\s[^>]*?)\\s${mark}=(?:"[^"]*"|'[^']*')`, 'g'), '$1');
export const dropTag = (xml, name) => xml.replace(new RegExp(`<${name}\\b(?:[^>]*/>|[\\s\\S]*?</${name}>)`, 'g'), '');

// 한 문단이 글자 모양마다 토막토막 나뉘어 있어도 이어서 본다. 바뀌면 첫 토막에 모두 적는다
export function swapRuns(xml, paragraph, run, fn) {
  return xml.replace(new RegExp(`<${paragraph}[\\s>][\\s\\S]*?</${paragraph}>`, 'g'), (all) => {
    const one = new RegExp(`(<${run}(?:\\s[^>]*)?>)([^<]*)(?=</)`, 'g');
    const now = Array.from(all.matchAll(one), m => words(m[2])).join('');
    const made = now && fn(now);
    if (made === now) {
      return all;
    }
    let first = true;
    return all.replace(one, (_, tag) => {
      const text = first ? inText(made) : '';
      first = false;
      return tag + text;
    });
  });
}
