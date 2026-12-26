// 대장에는 적혀 있는데 명세서에 넣지 않은 것을 찾는다. 말없이 빠지는 돈이 없게 화면에서 알린다
import { flat } from './labels.js';
import { nameItem } from './pay.js';

const LEAST = 1000; // 이보다 작은 숫자는 날수나 건수이기 쉽다
const NEAR = 3;
const NOT_WON = /번호|계좌|전화|연락|주민|생년|날짜|일자|비고|메모|율|%|시급|일급|단가|환산|매출|판매|계$/; // 돈이 아니거나, 다른 칸을 더하고 곱하는 데 쓴 칸
const isOut = x => ['part', 'skip'].includes(x.role);

// 실지급액 뒤에 경비를 더해 적은 칸('총입금액'). 명세서의 실지급액과 통장에 넣은 돈이 다르다. more: 더한 칸들
function paidIn({ table: { columns }, proof: { roles, rows, n } }) {
  const out = n === undefined ? [] : columns.map((_, i) => i).filter(i => isOut(roles[i]) && !roles[i].fixed && rows.some(row => row[i]));
  const add = (row, some) => some.reduce((sum, i) => sum + (row[i] ?? 0), 0);
  for (const i of out) {
    const mine = rows.filter(row => row[i] && row[n]);
    const rest = out.filter(k => k !== i);
    const isAll = some => some.length > 0 && mine.every(row => Math.abs(row[i] - row[n] - add(row, some)) <= NEAR);
    if (mine.some(row => Math.abs(row[i] - row[n]) > NEAR)) {
      const more = [rest, ...rest.map(k => [k])].find(isAll);
      if (more || /입금|이체|송금/.test(flat(columns[i].text))) {
        return { at: i, more: more ?? [] };
      }
    }
  }
  return undefined;
}

// picked: 이번에 고른 칸의 뜻, kept: 지난번에 고른 칸의 뜻
// 돌려주는 값: { left 합계에 없어서 넣지 않은 칸, was 지난번에 고른 대로 넣지 않은 칸, read 지난번에 고른 대로 읽었는데 합계로 맞춰 볼 수 없는 칸 [이름, 'earn' | 'cut'], paid { text, more } }
export function apartOf({ tables }, picked = {}, kept = {}) {
  const out = { left: [], was: [], read: [], paid: undefined };
  tables.forEach((one) => {
    const { table: { columns }, proof: { roles, rows }, names, people } = one;
    const paid = paidIn(one);
    const told = paid ? [paid.at, ...paid.more] : [];
    out.paid = out.paid ?? (paid && { text: nameItem(columns[paid.at]), more: paid.more.map(i => nameItem(columns[i])) });
    columns.forEach((x, i) => {
      const [text, name] = [nameItem(x), names[i]];
      const isWas = Boolean(kept[name]?.kind) && !picked[name];
      if (!text || !rows.some(row => Math.abs(row[i]) >= LEAST)) {
        return;
      }
      if (isWas && ['earn', 'cut'].includes(roles[i].role)) {
        rows.some((row, k) => row[i] && people[k].state === 'bare') && out.read.push([text, roles[i].role]);
      }
      else if (isOut(roles[i]) && !told.includes(i)) {
        isWas && out.was.push(text);
        !roles[i].fixed && x.unknown && !x.veiled && !NOT_WON.test(flat(x.text)) && out.left.push(text);
      }
    });
  });
  return { ...out, left: Array.from(new Set(out.left)), was: Array.from(new Set(out.was)) };
}

// 우리 엑셀의 '메모' 칸에 적은 것이 있는 분들. 맨 앞의 '준 날 2027-03-24 /' 는 지급일로 읽었으니 메모가 아니다
export function memosOf({ tables, people }) {
  const has = x => /\S/.test(String(x ?? '').replace(/^\s*(?:준 ?날|지급일)\s*[:：]?\s*20\d\d\D{1,2}\d{1,2}\D{1,2}\d{1,2}\D?\s*\/?/, ''));
  return people.filter(({ table, at }) => {
    const { columns, people: rows } = tables[table].table;
    const spot = columns.findIndex(x => flat(x.text) === '메모');
    return spot >= 0 && has(rows.find(x => x.at === at)?.cells[spot]);
  }).map(x => x.name);
}
