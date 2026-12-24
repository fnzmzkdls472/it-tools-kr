// 표(테이블). 제목 줄의 글자가 표에도 한 번 더 적혀 있어서, 둘이 다르면 엑셀이 표를 지운다
import { attrs, plain } from '../check/book.js';
import { column, letters } from '../check/formula.js';
import { each, esc, inner } from './xml.js';

const NAME = /\sname\s*=\s*(?:"([^"]*)"|'([^']*)')/;
const loose = text => text.replace(/_x([\da-f]{4})_/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
const calm = text => loose(text).replace(/\s+/g, ' ').trim().toLowerCase();
const marksOf = xml => attrs(/<table\s([^<>]*)>/.exec(xml)?.[1] ?? '');
export const tableName = xml => marksOf(xml).displayName ?? '';

export const textOf = xml => plain(each(xml.replace(/<rPh(?=[\s>])[\s\S]*?<\/rPh>/g, ''), 't').map(inner).join(''));
// 글자 모음에서 몇 번째 글자가 무엇인지 주는 함수
export function speaker(xml) {
  let list;
  return (n) => {
    list ??= Array.from(xml.matchAll(/<si(?=[\s/>])[^<>]*?(?:\/>|>([\s\S]*?)<\/si>)/g), x => x[1] ?? '');
    return list[n] === undefined ? undefined : textOf(list[n]);
  };
}

// 제목 줄의 칸들: [{ name: 표에 적힌 이름, there: 칸이 있는지, words: 글자 칸인지, word: 글자 모음의 번호, text: 칸에 적힌 글 }]
export function heads(table, sheet, say) {
  const { ref = '', headerRowCount } = marksOf(table);
  const [, col, row] = /^([A-Z]+)(\d+)/.exec(ref) ?? [];
  if (!row || headerRowCount === '0') {
    return [];
  }
  const line = new RegExp(`<row\\s[^<>]*\\br="${row}"[^<>]*>([\\s\\S]*?)</row>`).exec(sheet)?.[1] ?? '';
  const cells = new Map(Array.from(line.matchAll(/<c\s([^<>]*[^/])>([\s\S]*?)<\/c>/g), ([, marks, body]) => [/\br="([A-Z]+)\d+"/.exec(marks)?.[1], [/\bt="(\w+)"/.exec(marks)?.[1], body]]));
  return each(table, 'tableColumn').map((x, i) => {
    const [type, body = ''] = cells.get(letters(column(col) + i)) ?? [];
    const v = /<v(?:\s[^<>]*)?>([^<]*)<\/v>/.exec(body)?.[1];
    const word = type === 's' && v !== undefined ? Number(v) : undefined;
    return {
      name: loose(plain((NAME.exec(x) ?? []).slice(1).find(Boolean) ?? '')),
      there: body !== '',
      words: ['s', 'str', 'inlineStr'].includes(type),
      word,
      text: word === undefined ? type === 'inlineStr' ? textOf(body) : plain(v ?? '') : say(word),
    };
  });
}

// 제목이 표에 적힌 것과 모두 같은지. 글자를 잃은 칸은 표에 적힌 것을 믿는다
export const agree = cells => cells.every(x => x.there && x.words && (x.text === undefined || calm(x.text) === calm(x.name)));

// 제목 줄에 맞춰 표의 열 이름을 고친 글. 이름이 비거나 겹치면 undefined
export function rename(table, cells) {
  const list = cells.map(x => x.text ?? x.name);
  if (!cells.every(x => x.there && x.words) || list.some(x => !calm(x)) || new Set(list.map(calm)).size < list.length) {
    return undefined;
  }
  let i = -1;
  return table.replace(/<tableColumn(?=\s)[^<>]*>/g, (one) => {
    i += 1;
    return one.replace(NAME, () => ` name="${esc(list[i]).replace(/\r?\n/g, '_x000a_')}"`);
  });
}
