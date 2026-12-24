// 사라진 시트, 표, 이름, 다른 파일을 가리키는 식은 다시 계산하면 오류가 된다. 그런 식을 가려내어 남아 있는 값으로 굳힌다
import { attrs, plain } from '../check/book.js';
import { each, inner } from './xml.js';

const WORD = '\\w.\\u0080-\\uFFFF';
const safe = text => text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
const SHEET = new RegExp(`'((?:[^']|'')+)'!|(?:^|[^${WORD}'\\]!#])([${WORD}]+(?::[${WORD}]+)?)!`, 'g');
const OUTSIDE = /\[\d+\](?:[^[\]'(),+\-*/&=<>^:;\s]*!|[^[\]']*'!)/; // [1]시트!A1, '[1]시트 1'!A1

// 따옴표와 괄호의 짝이 맞고, 쌍반점은 { } 안에만 있는지. 그렇지 않은 식은 엑셀이 지운다
export function paired(text) {
  const bare = text.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, '');
  if (/["']/.test(bare) || (bare.includes(';') && bare.replace(/\{[^{}]*\}/g, '').includes(';'))) {
    return false;
  }
  let deep = 0;
  for (const x of bare.replace(/[^()]/g, '')) {
    deep += x === '(' ? 1 : -1;
    if (deep < 0) {
      return false;
    }
  }
  return !deep;
}

// have: 남아 있는 시트의 이름들, tables: 사라진 표의 이름들, names: 사라진 이름들, outside: 다른 파일의 차례가 어긋났는지
export function finder({ have = [], tables = [], names = [], outside = false }) {
  const list = [
    ...tables.filter(Boolean).map(name => `(?:^|[^${WORD}])${safe(name)}\\[`),
    ...names.filter(Boolean).map(name => `(?:^|[^${WORD}!])${safe(name)}(?![${WORD}(!\\[])`),
    ...(outside ? [OUTSIDE.source] : []),
  ];
  const one = list.length ? new RegExp(list.join('|'), 'i') : undefined;
  const here = new Set(have.map(name => name.toLowerCase()));
  // '시트 1'!A1, 시트1!A1, 시트1:시트3!A1. 대괄호가 들었으면 다른 파일의 시트다
  const away = (quoted, bare) => {
    const name = quoted?.replaceAll('\'\'', '\'') ?? bare;
    return !/[[\]|]/.test(name) && !here.has(name.toLowerCase()) && !name.split(':').every(x => here.has(x.toLowerCase()));
  };
  return (text) => {
    const now = (text.includes('&') ? plain(text) : text).replace(/"(?:[^"]|"")*"/g, '""').replace(/#(?:DIV\/0|N\/A|REF|NAME|VALUE|NUM|NULL)[!?]?/g, '0');
    return Boolean(one?.test(now)) || (now.includes('!') && Array.from(now.matchAll(SHEET)).some(x => away(x[1], x[2])));
  };
}

// 엑셀이 받는 이름인지. 띄어쓰기가 있거나 칸 주소처럼 생긴 것은 받지 않는다
const proper = name => /^[\p{L}_\\][\p{L}\p{M}\p{N}_.\\?]*$/u.test(name) && !/^(?:[a-z]{1,3}\d{1,7}|r\d*c\d*|[rc])$/i.test(name);

// 통합 문서에 적힌 이름들. at(번호) → 남은 시트들 가운데 몇 번째인지(-1 이면 사라짐)
// { list: 남길 것, lost: 사라진 것을 가리켜서 버린 이름들, twice: 겹치거나 주인을 잃어서 버린 수 }
export function names(xml, at, frozen) {
  const [list, lost, taken] = [[], [], new Set()];
  let twice = 0;
  each(xml, 'definedName').forEach((raw) => {
    const { name, localSheetId } = attrs(raw.slice(12, raw.indexOf('>')));
    const place = localSheetId === undefined ? -1 : at(Number(localSheetId));
    const id = `${(name ?? '').toLowerCase()}|${place}`;
    if (!name || taken.has(id) || (localSheetId !== undefined && place < 0)) {
      twice += 1;
    }
    else if (!proper(name) || frozen(inner(raw)) || !paired(plain(inner(raw)))) {
      lost.push(name);
    }
    else {
      taken.add(id);
      list.push(localSheetId === undefined ? raw : raw.replace(/(\slocalSheetId\s*=\s*)(?:"\d+"|'\d+')/, `$1"${place}"`));
    }
  });
  return { list, lost, twice };
}
