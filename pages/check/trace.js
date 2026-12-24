// 계산식이 어느 칸들을 보는지 따라간다. 이름으로 적은 자리와 표(Ctrl+T)의 칸도 진짜 주소로 바꾼다
import { calls, parse, place } from './formula.js';

const DEEP = 5; // 이름이 이름을 가리키는 것을 몇 번까지 따라가는지

// '[단가]' → '단가'. 표의 칸 이름에 든 괄호 앞에는 ' 가 붙어 있다
const bare = text => text.replace(/^\[|\]$/g, '').replace(/'(.)/g, '$1').trim().toLowerCase();

export function tracer(book) {
  const order = new Map(book.sheets.map(({ name }, i) => [name.toLowerCase(), i]));
  const tables = new Map(book.tables.map(t => [t.name.toLowerCase(), t]));
  const names = new Map(book.names.map(n => [`${n.sheet}|${n.name.toLowerCase()}`, { ...n, formula: parse(n.text, 1, 1) }]));

  // '1월:12월'!B5 는 그 사이의 시트를 모두 본다
  const sheetsOf = (name, here) => {
    if (!name) {
      return [here];
    }
    const low = name.toLowerCase();
    if (order.has(low)) {
      return [order.get(low)];
    }
    const [a, b] = low.split(':').map(x => order.get(x));
    return a === undefined || b === undefined ? [] : Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => Math.min(a, b) + i);
  };
  const nameOf = (x, here) => {
    const low = x.name.toLowerCase();
    return names.get(`${x.sheet ? order.get(x.sheet.toLowerCase()) ?? -2 : here}|${low}`) ?? names.get(`-1|${low}`);
  };
  const tableOf = (x, sheet, row, col) => {
    const t = x.name ? tables.get(x.name.toLowerCase()) : book.tables.find(y => y.sheet === sheet && row >= y.r1 && row <= y.r2 && col >= y.c1 && col <= y.c2);
    if (!t) {
      return undefined;
    }
    let [r1, r2] = [t.r1 + t.head, t.r2 - t.foot];
    if (/#This Row|^@/i.test(x.inside)) {
      [r1, r2] = [row, row];
    }
    else if (/#All/i.test(x.inside)) {
      [r1, r2] = [t.r1, t.r2];
    }
    else if (/#Headers/i.test(x.inside)) {
      [r1, r2] = [t.r1, t.r1];
    }
    else if (/#Totals/i.test(x.inside)) {
      [r1, r2] = [t.r2, t.r2];
    }
    const text = x.inside.replace(/\[#[^\]]*\]\s*,?\s*|^#.*$|^@/g, '').trim();
    if (!text) {
      return { sheet: t.sheet, r1, c1: t.c1, r2, c2: t.c2 };
    }
    const [a, b] = (/^(\[(?:[^\[\]']|'.)*\]):(\[(?:[^\[\]']|'.)*\])$/.exec(text)?.slice(1) ?? [text, text]).map(one => t.columns.findIndex(name => name.trim().toLowerCase() === bare(one)));
    return a < 0 || b < 0 ? undefined : { sheet: t.sheet, r1, c1: t.c1 + Math.min(a, b), r2, c2: t.c1 + Math.max(a, b) };
  };

  // 조각들이 그 칸에서 보는 자리: [{ sheet, r1, c1, r2, c2, part }]. 다른 파일의 칸은 빼놓는다
  const uses = (sheet, row, col, parts, deep = 0) => {
    const list = [];
    for (const part of parts) {
      if (part.kind === 'ref' && !part.book) {
        const at = place(part, row, col);
        sheetsOf(part.sheet, sheet).forEach(s => list.push({ sheet: s, ...at, part }));
      }
      else if (part.kind === 'name' && !part.book && deep < DEEP) {
        const found = nameOf(part, sheet);
        found && uses(found.sheet < 0 ? sheet : found.sheet, row, col, found.formula.parts, deep + 1).forEach(x => list.push({ ...x, part }));
      }
      else if (part.kind === 'table') {
        const at = tableOf(part, sheet, row, col);
        at && list.push({ ...at, part });
      }
    }
    return list;
  };

  // 식 하나에 든 함수들. 같은 식은 한 번만 나눈다
  const callsOf = (one) => {
    one.calls ??= calls(one);
    return one.calls;
  };

  return { uses, nameOf, callsOf, sheetsOf };
}

// 조각들이 자리 하나뿐이면 그 자리(=SUM(B2:B9) 의 B2:B9). 식이 섞여 있으면 undefined
export const onlyPlace = (trace, sheet, row, col, parts) => {
  const some = parts.filter(x => x.kind !== 'space');
  if (some.length !== 1) {
    return undefined;
  }
  const list = trace.uses(sheet, row, col, some);
  return list.length === 1 ? list[0] : undefined;
};
