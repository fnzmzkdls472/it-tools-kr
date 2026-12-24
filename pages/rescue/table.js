// 줄과 칸으로 읽은 것을 엑셀에 넣기 전에 살핀다: 제목 줄이 어디인지, 열마다 무엇인지, 쉼표 때문에 밀린 줄이 있는지
import { dayOf, decide, formOf, note, numberOf, watch } from './columns.js';

const full = cells => cells.reduce((n, x) => n + (x === '' || x === undefined ? 0 : 1), 0);
export function wide(cells) { // 끝의 빈칸을 빼고 몇 칸인지
  let n = cells.length;
  while (n && (cells[n - 1] === '' || cells[n - 1] === undefined)) {
    n -= 1;
  }
  return n;
}

// 제목 줄이 몇 번째인지. 앞에 보고서 이름이 있기도 하다. 없으면 -1
export function headOf(rows) {
  const some = rows.slice(0, 40);
  const most = some.reduce((n, cells) => Math.max(n, full(cells)), 0);
  const at = some.slice(0, 15).findIndex(cells => full(cells) >= Math.max(1, most * 0.6));
  const cells = some[at] ?? [];
  const words = cells.filter(x => typeof x === 'string' && x && !numberOf(x.trim()) && !dayOf(x.trim()) && x.length < 60);
  return at >= 0 && some.length > at + 1 && words.length === full(cells) && new Set(words).size >= words.length * 0.8 ? at : -1;
}

// ---- 칸이 남는 줄. 따옴표 없이 쉼표가 든 칸이 있으면 그 뒤가 한 칸씩 밀린다
function fits(text, stat) {
  const now = text.trim();
  if (!now) {
    return true;
  }
  const solid = numberOf(now) || dayOf(now) || /^\d+(?:-\d+)*$/.test(now);
  const all = stat.filled || 1;
  if (stat.numbers / all > 0.8) {
    return Boolean(numberOf(now));
  }
  if (stat.days / all > 0.8) {
    return Boolean(dayOf(now));
  }
  const [why] = Object.entries(stat.why).sort((a, b) => b[1] - a[1])[0] ?? [];
  if (why && stat.why[why] / all > 0.8) {
    return Boolean(solid);
  }
  return !solid || stat.words < all * 0.8;
}
// 어느 두 칸을 붙여야 다른 줄들과 맞는지. { cells, sure: 자리가 하나뿐인지 }
export function rejoin(now, stats, sign) {
  const [size, more] = [stats.length, now.length - stats.length];
  const ways = Array.from({ length: size }, (_, at) => {
    const parts = now.slice(at, at + more + 1);
    const made = [...now.slice(0, at), parts.join(sign), ...now.slice(at + more + 1)];
    const spaced = parts.slice(1).every(x => /^\s/.test(x)); // '테헤란로 1, 2층' 처럼 쉼표 뒤를 띄운다
    const amount = /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(made[at].trim());
    return { made, score: made.reduce((n, x, i) => n + (fits(x, stats[i]) ? 0 : 10), 0) - (spaced ? 3 : 0) - (amount && stats[at].numbers ? 4 : 0) - Math.min(stats[at].wide, 40) / 20 };
  }).sort((a, b) => a.score - b.score);
  return { cells: ways[0].made, sure: ways.length < 2 || ways[1].score - ways[0].score >= 2 };
}

// 줄들을 훑어 표를 살핀다. each(줄마다 부를 것): 줄을 처음부터 끝까지 준다. 두 번 부른다
// sign: 칸을 나눈 기호. 칸을 기호로 나눈 글이 아니면 없다
export function survey(each, { sign } = {}) {
  const first = [];
  const sizes = new Map(); // 기호로 나눈 칸 수 → 줄 수. 끝의 빈칸도 센다
  let [count, most, tail] = [0, 1, []];
  each((cells, i) => {
    i < 40 && first.push(cells);
    count += 1;
    most = Math.max(most, wide(cells));
    tail = cells;
    sizes.set(cells.length, (sizes.get(cells.length) ?? 0) + 1);
  });
  const head = headOf(first);
  const title = head < 0 ? 0 : wide(first[head]);
  // 거의 모든 줄의 칸 수가 같은데 칸이 더 많은 줄이 조금 있으면 밀린 줄로 본다
  const [usual, rows] = Array.from(sizes).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [1, 0];
  const over = sign && title > 1 && usual >= title ? Array.from(sizes).reduce((n, [size, many]) => n + (size > usual ? many : 0), 0) : 0;
  const shifted = over > 0 && over <= Math.max(1, count * 0.3);
  const size = shifted ? usual : most;
  const stats = Array.from({ length: size }, watch);
  each((cells, i) => {
    if (i > head && (!shifted || cells.length <= size)) {
      for (let k = 0; k < cells.length && k < size; k++) {
        note(stats[k], typeof cells[k] === 'string' ? cells[k].trim() : cells[k]);
      }
    }
  });
  const names = stats.map((_, i) => head < 0 ? '' : String(first[head][i] ?? '').trim());
  const columns = stats.map((stat, i) => {
    const found = decide(stat, names[i]);
    return { ...found, name: names[i], form: formOf(stat, found.type), forms: { number: formOf(stat, 'number'), date: formOf(stat, 'date') }, wide: Math.max(stat.wide, Math.min(names[i].length * 2, 30)), filled: stat.filled };
  });
  // 마지막 줄만 짧으면 끊긴 파일로 본다. 합계만 적은 줄은 원래 짧다
  const cut = Boolean(sign) && count > 2 && (rows > count * 0.8 || rows === count - 1) && tail.length < usual && !/^\s*(?:합 ?계|총 ?계|소 ?계|계|total)/i.test(tail[0]);
  return { count, head, size, stats, columns, cut, fix: cells => shifted && cells.length > size ? rejoin(cells, stats, sign) : undefined };
}
