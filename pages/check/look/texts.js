// 글자 때문에 셈이나 찾기가 틀리는 것: 글자로 들어간 식, 조금씩 다르게 적힌 이름, 글자로 적힌 날짜, 끝자리가 바뀐 긴 번호
import { NUMBER, TEXT } from '../book.js';
import { parse } from '../formula.js';
import { loosely } from './errors.js';

const DATE = /^\s*(?:\d{4}|\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?\s*\.?\s*(?:\([월화수목금토일]\))?\s*$/;
function isDay(text) {
  const found = DATE.exec(text);
  return Boolean(found) && Number(found[1]) > 0 && Number(found[1]) < 13 && Number(found[2]) > 0 && Number(found[2]) < 32;
}
const like8 = n => Number.isInteger(n) && n > 19900000 && n < 20991232 && Math.floor(n / 100) % 100 > 0 && Math.floor(n / 100) % 100 < 13 && n % 100 > 0 && n % 100 < 32;

// 눈에 안 보이는 띄어쓰기를 ␣ 로 보인다
export const marked = text => text.replace(/^[\s\u200B\uFEFF]+|[\s\u200B\uFEFF]+$|[\u00A0\u3000\u200B\uFEFF]| {2,}/gu, s => '␣'.repeat(s.length));

export async function texts(tools, rest) {
  const { book, spot, isDate, typed, isHead, alike } = tools;
  const [asText, names, dates, long] = [[], [], [], []];
  const wanted = new Set((tools.areas ?? []).flatMap(({ area, names: by }) => Array.from(by).some(x => /IFS?$|LOOKUP|MATCH/.test(x)) ? [`${area.sheet}|${area.c1}`] : []));

  for (const [sheet, s] of book.sheets.entries()) {
    for (const [col, list] of s.cols) {
      await rest();
      const words = list.filter(i => s.kind[i] === TEXT && s.formula[i] < 0);
      words.filter(i => /^\s*=\s*[-+A-Za-z('$]/.test(s.value[i])).forEach((i) => {
        const { parts } = parse(s.value[i].trim().slice(1), s.row[i], col);
        parts.some(x => x.kind === 'ref' || x.kind === 'call') && asText.push(spot(sheet, i));
      });

      // 같은 이름을 조금씩 다르게 적은 것. 이름이 되풀이되는 열만 본다
      const groups = new Map();
      words.filter(i => s.value[i].trim().length > 1 && s.value[i].length < 31 && !/^[\d\s.,-]*$/.test(s.value[i])).forEach((i) => {
        const key = loosely(s.value[i]);
        groups.has(key) || groups.set(key, new Map());
        const exact = s.value[i].toLowerCase();
        const kinds = groups.get(key);
        kinds.has(exact) ? kinds.get(exact).push(i) : kinds.set(exact, [i]);
      });
      const lists = Array.from(groups.values()).flatMap(kinds => Array.from(kinds.values()));
      const total = lists.reduce((n, x) => n + x.length, 0);
      const used = wanted.has(`${sheet}|${col}`);
      if (used || (total >= 6 && lists.length <= total * 0.6)) {
        groups.forEach((kinds) => {
          if (kinds.size > 1 && (used || Array.from(kinds.values()).some(x => x.length > 1))) {
            const some = Array.from(kinds.values()).sort((a, b) => b.length - a.length);
            names.push(spot(sheet, some[1][0], { used, web: some.some(x => s.value[x[0]].includes('\u00A0')), kinds: some.slice(0, 5).map(x => ({ text: marked(s.value[x[0]]), many: x.length, ...spot(sheet, x[0]) })) }));
          }
        });
      }

      // 날짜
      const days = words.filter(i => isDay(s.value[i]));
      const real = list.filter(i => s.kind[i] === NUMBER && isDate(s, i)).length;
      const [top] = list.filter(i => (s.kind[i] === TEXT && isDay(s.value[i])) || like8(s.value[i]));
      const head = words.filter(i => s.row[i] < s.row[top]).pop(); // 날짜 바로 위의 글이 그 칸의 제목이다. 맨 위의 '생일케이크 주문 장부' 는 보지 않는다
      const born = !real && head !== undefined && /생년|생일/.test(s.value[head]); // 생년월일은 셈에 쓰지 않으니, 모두 글자로 적었으면 일부러 그렇게 한 것이다
      if (days.length && !born && (real >= 3 || days.length >= 5)) {
        days.filter(i => !isHead(sheet, s.row[i])).forEach(i => dates.push(spot(sheet, i, { real })));
      }
      const eights = list.filter(i => typed(s, i) && !isDate(s, i) && like8(s.value[i]));
      if (!born && eights.length >= 5 && eights.length >= list.filter(i => typed(s, i)).length * 0.9 && alike(sheet, s.row[eights[0]], s.row[eights[1]]) >= 0.5) {
        eights.forEach(i => dates.push(spot(sheet, i, { real, number: true })));
      }

      list.filter(i => typed(s, i) && Math.abs(s.value[i]) >= 1e15 && Number.isInteger(s.value[i])).forEach(i => long.push(spot(sheet, i)));
    }
  }
  const all = [['astext', 3, asText], ['spelling', names.some(x => x.used) ? 3 : 2, names.sort((a, b) => b.used - a.used)], ['dates', 2, dates], ['long', 2, long]];
  return all.filter(([, , places]) => places.length).map(([id, rank, places]) => ({ id, rank, count: places.length, places }));
}
