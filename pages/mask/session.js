// 파일 하나를 열어 두고, 누구인지 알 수 있는 것이 무엇인지 알려 주고, 고른 대로 바꾼 파일을 만든다.
// 화면과 작업자(worker)가 함께 쓴다. 주고받는 것은 함수가 없는 값뿐이다
import { NUMBER, openBook } from '../check/book.js';
import { openZip } from '../check/zip.js';
import { changer } from './fake.js';
import { find } from './find.js';
import { isMade } from './made.js';
import { already, around, learn, write } from './write.js';

const FEW = 3; // 보기로 보여 줄 만큼
const LOOK = 3000; // 보기를 찾으려고 들여다볼 칸
const MOST = 40; // 고르지 않은 열은 이만큼만 보여 준다
const PICTURES = 12;
const IMAGE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp' };

const day = n => new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 10);
// 긴 글은 달라진 곳 앞뒤만 보여 준다
function near(texts, size = 34) {
  if (texts.every(x => x.length <= size)) {
    return texts;
  }
  const at = Math.min(...texts.slice(1).map((x) => {
    const i = Array.from({ length: Math.min(x.length, texts[0].length) }, (_, k) => k).find(k => x[k] !== texts[0][k]);
    return i ?? Math.min(x.length, texts[0].length);
  }));
  const from = Math.max(0, at - 8);
  return texts.map(x => `${from ? '…' : ''}${x.slice(from, from + size)}${x.length > from + size ? '…' : ''}`);
}

export async function session(bytes, { tell, rest = async () => {} } = {}) {
  const book = await openBook(bytes, { tell, rest });
  const got = await find(book, rest);
  const taken = already(book);
  const fake = changer({ taken });
  const star = changer({ star: true, like: fake });
  [fake, star].forEach(by => learn(book, by, { ...got, people: [] }));

  const isDate = (s, i) => Boolean(book.styles.list[s.style[i]]?.date);
  const both = (kind, text, a = 0, b = 0, label) => [fake, star].map(by => text.slice(0, a) + by.cell(kind, text.slice(a, text.length - b), label) + text.slice(text.length - b));
  function row({ id, kind, title, cells, named, rank }) {
    const seen = new Map();
    for (const [sheet, i, a, b] of cells.slice(0, LOOK)) {
      if (seen.size === FEW) {
        break;
      }
      const s = book.sheets[sheet];
      const value = s.value[i];
      if (s.kind[i] === NUMBER) {
        const date = isDate(s, i);
        const [x, y] = [fake, star].map(by => by.number(kind, value, date));
        const text = one => one === undefined ? undefined : one.t ?? (date ? day(one.n) : String(one.n));
        x && seen.set(value, [date ? day(value) : String(value), text(x), text(y) ?? text(x)]);
      }
      else {
        const made = both(kind, value, a, b, named === false ? undefined : title.slice(0, 12));
        made[0] !== value && seen.set(value.trim(), near([value, ...made].map(x => x.trim())));
      }
    }
    return { id, kind, title, note: rank === 0, count: cells.length, sheets: Array.from(new Set(cells.map(([sheet]) => book.sheets[sheet].name))), seen: Array.from(seen.values()) };
  }

  // 이미 가린 묶음인지. 하나라도 가리지 않은 것이 있으면 아니다
  const most = 40 + 2 * got.groups.reduce((n, g) => n + (['name', 'firm', 'account'].includes(g.kind) ? g.cells.length : 0), 0);
  function covered({ kind, cells }) {
    const known = new Map();
    let some = false;
    for (const [sheet, i, a, b] of cells) {
      const s = book.sheets[sheet];
      const value = s.value[i];
      const text = s.kind[i] === NUMBER ? isDate(s, i) ? day(value) : String(value) : value.slice(a, value.length - b);
      known.has(text) || known.set(text, isMade(kind, text, most));
      if (known.get(text) === false) {
        return false;
      }
      some ||= known.get(text) === true;
    }
    return some;
  }

  const files = openZip(bytes);
  const { pictures, ...more } = around(files);
  const done = new Set(got.groups.filter(covered));
  const groups = got.groups.filter(g => !done.has(g)).map(row).filter(x => x.seen.length); // 번호를 1번부터 쓰게 섞인 글보다 먼저 본다
  const mixed = got.mixed.map(([sheet, i]) => book.sheets[sheet].value[i]).filter(text => fake.text(text) !== text);
  const info = {
    sheets: book.sheets.length,
    hidden: book.sheets.filter(s => s.state && s.state !== 'visible').map(s => s.name),
    groups,
    done: Array.from(new Set([...got.covered, ...Array.from(done, g => g.kind)])).filter(kind => !groups.some(g => g.kind === kind)), // 이미 가린 것
    others: got.others.map(row).filter(x => x.seen.length).slice(0, MOST),
    mixed: { count: mixed.length, seen: Array.from(new Set(mixed)).slice(0, FEW).map(text => near([text, fake.text(text), star.text(text)])) },
    said: got.said.map(name => [name, ...both('name', name), got.shops.has(name)]),
    tabs: got.sheets.map(name => [name, fake.text(name), fake.text(name)]),
    pictures: {
      count: pictures.length,
      some: pictures.slice(0, PICTURES).map(key => ({ type: IMAGE[key.split('.').pop()], file: files.get(key) })).filter(x => x.type && x.file.size < 4e6).map(({ type, file }) => ({ type, bytes: file.read() })),
    },
    ...more,
  };

  // plan: { star: 별표로, on: 고른 묶음의 id, loose: 섞인 번호도, said, extra: 더 적은 말, tabs: 시트 이름도, pictures, notes, name: 파일 이름 }
  const make = async (plan) => {
    const groups = [...got.groups, ...got.others].filter(g => plan.on.includes(g.id));
    const made = await write(bytes, book, { star: plan.star, groups, loose: plan.loose, said: plan.said, extra: plan.extra, sheets: plan.tabs ? got.sheets : [], pictures: plan.pictures, notes: plan.notes, alike: got.alike }, { like: fake, taken, rest });
    const [, base, end] = /^([\s\S]*?)(\.\w+)?$/.exec(plan.name);
    return { ...made, name: `${made.rename(base)} 가림${end ?? '.xlsx'}`, rename: undefined };
  };
  return { info, make };
}
