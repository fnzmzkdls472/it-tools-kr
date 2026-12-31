// 칸마다 무엇으로 바뀌는지 정한다. 계산식의 결과에 베껴진 이름과 번호도 함께 본다
import { ERROR, NUMBER, TEXT, find as cellAt, within } from '../check/book.js';
import { tracer } from '../check/trace.js';
import { close, evaluator } from '../check/value.js';

export const keyOf = (row, col) => row * 16384 + col;
const LARGE = 200; // 이보다 많은 칸을 보는 계산식은 이름 하나를 잘라 내는 식이 아니다
const CUTS = /^(?:LEFT|RIGHT|MID|REPLACE|SUBSTITUTE|TEXT|CONCAT|CONCATENATE|TEXTJOIN|TEXTBEFORE|TEXTAFTER|TEXTSPLIT|UPPER|LOWER|PROPER|TRIM|CLEAN|VALUE|NUMBERVALUE|PHONETIC|HYPERLINK|LEFTB|RIGHTB|MIDB|DOLLAR|FIXED|REPT)$/;

const NUMBERS = new Set(['phone', 'rrn', 'account', 'card', 'bizno', 'any', 'car']);

// chosen: 시트마다 Map(칸 → [무엇, 앞에서 뺄 글자, 뒤에서 뺄 글자, 열의 이름]). heads: 표(Ctrl+T)의 머리글 칸
// all: 시트마다 Map(자리 → { text } | { n } | { gone: true }). gone 은 엑셀이 다시 계산할 칸이라 적힌 값만 지운다
// by(changer, 글), literal(글): 칸이 아닌 곳에 적힌 글을 칸과 똑같이 바꾼다
export async function changes(book, { fake, shown, chosen, heads, loose, rest }) {
  const isDate = (s, i) => Boolean(book.styles.list[s.style[i]]?.date);
  const all = [];
  // 고른 칸의 글 → [무엇, 앞에서 뺄 글자, 뒤에서 뺄 글자]. 고르지 않은 칸이나 계산식에 똑같이 적힌 것도 이것으로 바꾼다. 그래야 찾는 식이 그대로 맞는다
  const swapped = new Map();
  const seen = new Map();
  chosen.forEach((picks, sheet) => picks.forEach(([what, a, b, label], i) => {
    const { kind, value } = book.sheets[sheet];
    if (kind[i] === TEXT && what !== 'birth') { // '3월 2일' 같은 날짜는 다른 곳에서는 생일이 아니다
      const text = value[i];
      swapped.set(text.trim().toLowerCase(), [what, Math.max(0, a - text.length + text.trimStart().length), Math.max(0, b - text.length + text.trimEnd().length), label]);
    }
  }));
  const by = (one, text) => {
    const flat = text.trim();
    const how = swapped.get(flat.toLowerCase());
    if (!how) {
      return one.text(text, loose);
    }
    const [what, a, b, label] = how;
    return text.replace(flat, () => flat.slice(0, a) + one.cell(what, flat.slice(a, flat.length - b), label) + flat.slice(flat.length - b));
  };
  // 번호부터 모두 알아 둔다. 앞쪽 시트의 글에 뒤쪽 시트의 계좌번호가 섞여 있어도 함께 바뀐다. 이름은 write.js 의 learn 이 먼저 알아 둔다
  book.sheets.forEach((s, sheet) => Array.from(chosen[sheet]).sort(([i], [j]) => i - j).forEach(([i, [what, a, b, label]]) => {
    if (!NUMBERS.has(what) || heads[sheet].has(keyOf(s.row[i], s.col[i]))) {
      return;
    }
    if (s.kind[i] === TEXT && s.value[i]) {
      shown.cell(what, s.value[i].slice(a, s.value[i].length - b), label);
    }
    else if (s.kind[i] === NUMBER) {
      shown.number(what, s.value[i], isDate(s, i));
    }
  }));
  for (const [sheet, s] of book.sheets.entries()) {
    const made = new Map();
    for (let i = 0; i < s.row.length; i++) {
      if (i % 20000 === 0) {
        await rest();
      }
      const [kind, key, value] = [s.kind[i], keyOf(s.row[i], s.col[i]), s.value[i]];
      const pick = chosen[sheet].get(i);
      if (kind === TEXT && value) {
        const one = heads[sheet].has(key) ? fake : shown; // 표의 머리글은 서로 달라야 해서 별표로 가리지 않는다
        let text;
        if (pick) {
          const [what, a, b, label] = pick;
          text = value.slice(0, a) + one.cell(what, value.slice(a, value.length - b), label) + value.slice(value.length - b);
        }
        else if (one === shown) {
          seen.has(value) || seen.set(value, by(one, value));
          text = seen.get(value);
        }
        else {
          text = by(one, value);
        }
        text !== value && made.set(key, { text });
      }
      else if (kind === NUMBER) {
        const to = pick ? shown.number(pick[0], value, isDate(s, i)) : value > 999999 ? shown.same(value) : undefined;
        if (to && to.n !== value) {
          made.set(key, to.t === undefined ? to : { text: to.t });
        }
      }
    }
    all.push(made);
  }

  // 드롭다운 목록은 "홍길동,김민수"처럼 한 글에 여럿을 적는다
  const known = new Map();
  const literal = (text) => {
    if (text.length < 2) {
      return text;
    }
    known.has(text) || known.set(text, swapped.has(text.trim().toLowerCase()) || !text.includes(',') ? by(shown, text) : text.split(',').map(one => by(shown, one)).join(','));
    return known.get(text);
  };

  // 계산식의 결과. 이름이나 번호의 한 토막만 잘라 낸 것은 위에서 찾지 못하므로, 바뀐 값으로 다시 계산해 본다
  const formulas = book.formulas.map(one => one.parts.some(x => x.kind === 'text')
    ? { ...one, parts: one.parts.map(x => x.kind === 'text' ? { ...x, text: `"${literal(x.text.slice(1, -1).replaceAll('""', '"')).replaceAll('"', '""')}"` } : x) }
    : one);
  const next = {
    ...book,
    sheets: book.sheets.map((s, n) => {
      const [kind, value] = [s.kind.slice(), s.value.slice()];
      all[n].forEach(({ text, n: number }, key) => {
        const i = cellAt(s, Math.floor(key / 16384), key % 16384);
        [kind[i], value[i]] = text === undefined ? [NUMBER, number] : [TEXT, text];
      });
      return { ...s, kind, value };
    }),
  };
  const trace = tracer(next);
  const evaluate = evaluator(next, trace);
  const before = evaluator(book, tracer(book));
  const cuts = book.formulas.map(one => one.parts.some(x => (x.kind === 'call' && CUTS.test(x.name)) || (x.kind === 'sign' && x.text === '&')));
  const refs = book.formulas.map(one => one.parts.some(x => x.kind === 'ref' || x.kind === 'name' || x.kind === 'table'));
  for (let turn = 0, moved = true; moved && turn < 6; turn++) { // 식이 식을 물고 있으면 몇 번 돈다
    moved = false;
    for (const [sheet, s] of next.sheets.entries()) {
      for (let i = 0; i < s.row.length; i++) {
        const f = s.formula[i];
        if (i % 20000 === 0) {
          await rest();
        }
        if (f < 0 || !refs[f] || (s.kind[i] !== TEXT && s.kind[i] !== NUMBER) || s.value[i] === '') {
          continue;
        }
        const [row, col] = [s.row[i], s.col[i]];
        const touched = trace.uses(sheet, row, col, book.formulas[f].parts).some((x) => {
          const list = all[x.sheet];
          if (!list?.size || (x.r2 - x.r1 + 1) * (x.c2 - x.c1 + 1) > LARGE) {
            return false;
          }
          return within(next.sheets[x.sheet], x, j => list.has(keyOf(next.sheets[x.sheet].row[j], next.sheets[x.sheet].col[j])));
        });
        if (!touched) {
          continue;
        }
        const old = s.value[i];
        const was = book.sheets[sheet].value[i];
        // 바꾸기 전의 값으로 계산해서 엑셀이 적어 둔 값이 나오는 식만 믿는다
        const now = close(before(sheet, row, col, book.formulas[f]), was) ? evaluate(sheet, row, col, formulas[f]) : undefined;
        if ((typeof now === 'string' || typeof now === 'number') && typeof now === typeof old && now !== old) {
          s.value[i] = now;
          all[sheet].set(keyOf(row, col), typeof now === 'string' ? { text: now } : { n: now });
          moved = true;
        }
        else if (now === undefined && old === was && (cuts[f] || isDate(s, i) || old > 999999)) {
          s.kind[i] = ERROR; // 모르는 값. 이 칸을 보는 식도 계산하지 않는다
          all[sheet].set(keyOf(row, col), { gone: true });
          moved = true;
        }
      }
    }
  }
  return { all, by, literal };
}
