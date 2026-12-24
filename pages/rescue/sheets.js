// 줄과 칸으로 된 글(CSV, 웹 화면, 엑셀용 XML)을 시트로 읽는다
import { lines, scan, signOf } from './csv.js';
import { BATCH } from './grid.js';
import { stack, tablesOf } from './html.js';
import { nameOf, read, unmixAll } from './letters.js';
import { pagesOf } from './mht.js';
import { sheetsOfXml } from './oldxml.js';

// 한 시트를 이룰 것: { name, each(줄마다 부를 것), batches(고치기) }
function fromText(text, name) {
  const { sign, from } = signOf(text);
  return {
    name,
    sign,
    each: (row) => {
      let i = 0;
      scan(text, sign, (cells) => {
        row(cells, i);
        i += 1;
      }, { from });
    },
    async* batches(turn, rest) {
      for (let at = from; at >= 0 && at < text.length;) {
        const some = [];
        at = scan(text, sign, cells => some.push(turn(cells)), { from: at, most: BATCH });
        await rest();
        yield some;
      }
    },
  };
}
function fromRows({ name, rows, merges }) {
  return {
    name,
    merges,
    each: row => rows.forEach((cells, i) => row(Array.from(cells, x => x ?? ''), i)),
    async* batches(turn, rest) {
      for (let i = 0; i < rows.length; i += BATCH) {
        await rest();
        yield rows.slice(i, i + BATCH).map(cells => turn(Array.from(cells, x => x ?? '')));
      }
    },
  };
}

// is: 'text', 'json', 'html', 'xml', 'mht'(kind.js 가 알려 준다). code: 한글을 적은 방식. 안 주면 알아서 고른다
// { sheets, about: 한글을 어떻게 읽었는지, title, words: 표 밖의 글, cut: 끝이 잘린 파일인지. undefined 면 마지막 줄을 보고 안다 }
export function sheetsOf(bytes, is, { name = '', code } = {}) {
  if (is === 'mht') {
    const pages = pagesOf(bytes);
    const names = Array.from((pages[0] ?? '').matchAll(/<x:Name>([^<]*)<\/x:Name>/g), x => x[1]);
    const good = pages.map(tablesOf).filter(x => x.tables.length);
    return { cut: good.some(x => x.cut), sheets: good.map((x, i) => fromRows({ name: names[i] ?? `시트 ${i + 1}`, ...stack(x.tables) })) };
  }
  const got = read(bytes, code);
  let [text, mended] = [got.text, undefined];
  if (!code && !got.plain) {
    mended = unmixAll(text);
    text = mended?.text ?? text;
  }
  const about = { code: got.code, called: nameOf(got.code), bom: got.bom, lost: got.lost, mixed: got.mixed, plain: got.plain, mended: mended && { found: mended.found, lost: mended.lost } };
  if (is === 'xml') {
    return { about, cut: !/<\/(?:\w+:)?Workbook\s*>/.test(text.slice(-2000)), sheets: sheetsOfXml(text).filter(x => x.rows.length).map(fromRows) };
  }
  const title = name.slice(0, 28);
  if (is === 'html') {
    const page = tablesOf(text);
    return { about, cut: page.cut, title: page.title, words: page.words, sheets: page.tables.length ? [fromRows({ name: title, ...stack(page.tables) })] : [] };
  }
  return { about, cut: /[\r\n]\s*$/.test(text) ? false : undefined, sheets: text.trim() ? [fromText(lines(text), title)] : [], words: text.slice(0, 300) };
}
