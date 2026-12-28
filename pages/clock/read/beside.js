// 이름이 옆으로 놓인 표에서 모두가 함께 쓰는 비고 칸. '이하늘 병가', '정기휴무' 가 누구의 것인지 가린다
import { shown } from './cell.js';
import { glance } from './glance.js';
import { put, slipOf } from './slip.js';
import { wordIn } from './words.js';

const EVERYONE = /휴무|휴일|주휴|공휴|기념일|휴업|방학|휴강|연휴|명절|[가-힣]절$|설날/;
const isDay = v => glance(v) === 1 && ['off', 'away', 'late'].includes(wordIn(v));
const colsOf = block => (block.cross && !block.axis ? block.cols.filter(x => !x.who && ['word', 'other', 'skip', ''].includes(x.role)) : []);

// 이름이 칸 안에 든 달력에서 이름 없이 '정기휴무' 만 적힌 날은 모두 쉰 날이다. '병가' 는 누구의 것인지 모른다
export function closedDays(t) {
  const people = [...t.names].filter(x => x.name);
  const isLone = x => !x.who?.name && !x.who?.id && x.words.length > 0 && !x.raw.some(v => /\d/.test(v));
  const lone = people.length ? t.slips.filter(isLone) : [];
  lone.length && (t.slips = t.slips.filter(x => !lone.includes(x)));
  for (const slip of lone) {
    const [text] = slip.words.map(x => x.text);
    EVERYONE.test(text.replace(/\s/g, '')) ? t.slips.push(...people.map(who => ({ ...slip, who }))) : t.nameless.push({ r: slip.r, day: slip.day, text: shown(text) });
  }
}
// 시각이 하나도 없어도 읽을 줄인가
export function hasBeside(block) {
  const cols = colsOf(block);
  return row => cols.some(x => isDay(row[x.c]));
}
// 줄을 다 읽은 뒤에 부른다. run 은 그 줄에서 이름마다 만든 쪽지
export function besides(block, { add, crowd, names, lost }) {
  const cols = colsOf(block);
  const people = [...new Set(block.cells.map(x => x.who).filter(Boolean))];
  return (row, r, { day, hidden }, run) => {
    for (const { c } of cols) {
      if (!isDay(row[c])) {
        continue;
      }
      const isIdle = x => !run.get(x)?.raw.length;
      const give = (name, v) => {
        run.has(name) || run.set(name, add(slipOf({ who: crowd.of(name), day }, r, hidden)));
        names.add(crowd.of(name));
        put(run.get(name), 'other', { v });
      };
      const parts = row[c].split(/[,/·;\n]|\s{2,}/).filter(isDay);
      const named = parts.flatMap(v => people.filter(x => v.includes(x)).map(x => [x, v.replace(x, ' ').trim()]));
      const idle = people.filter(isIdle);
      if (named.length) {
        named.forEach(([name, v]) => give(name, v));
      }
      else if (idle.length === 1 || EVERYONE.test(row[c].replace(/\s/g, ''))) {
        idle.forEach(x => give(x, row[c]));
      }
      else {
        lost.push({ r, day, text: shown(row[c]) });
      }
    }
  };
}
