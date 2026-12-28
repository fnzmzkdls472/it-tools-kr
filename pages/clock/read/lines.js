// 날짜나 이름이 옆으로 놓인 표의 줄: '출근' 줄인지 '퇴근' 줄인지. 이름표가 없거나 모르는 말이면 그 사람의 몇째 줄인지로 안다
import { clockIn } from './cell.js';
import { cellText, glance } from './glance.js';
import { isGhost } from './grid.js';
import { lineOf } from './slip.js';
import { sampleOf } from './stat.js';
import { labelOf } from './words.js';

const HALVES = /^(?:오전|오후|새벽|아침|점심|저녁|낮|밤|[ap]\.?m\.?)$/i; // 하루의 어느 때를 적은 줄은 출근 줄도 퇴근 줄도 아니다
const none = () => ({ map: new Map(), asked: [] });

// of(row, r) 는 { role, nth, group } 또는 null, asked 는 짐작해서 물을 이름표들
export function linesIn(grid, block, scale, answers) {
  const line = block.cols.find(x => x.role === 'line');
  const timesOf = r => block.cells.map(x => clockIn(grid.rows[r][x.c], { scale, loose: true })).filter(x => x && (x.times.length || x.spans.length || x.num !== null)); // '휴무' 는 세지 않는다
  const single = (r) => {
    const list = timesOf(r);
    return list.length > 0 && list.filter(x => x.times.length === 1 || (x.num !== null && (scale.mils || scale.fracs))).length >= list.length * 0.6;
  };
  if (!line) {
    const implied = unlabelled(grid, block, single);
    return { of: (row, r) => implied?.get(r) ?? null, asked: [] };
  }
  const isPaired = ['in', 'out'].every(k => sampleOf(block.start, block.end).some(r => lineOf(grid.rows[r][line.c]).role === k)); // '출근 | 퇴근 | 시간' 세 줄의 시간은 일한 길이다
  const { map, asked } = isPaired ? none() : strangers(grid, block, line, { single, timesOf, answers });
  const spanned = isPaired ? '' : onlySpans(grid, block, line, timesOf);
  spanned && map.set(spanned, { role: '', nth: 0, group: '' });
  return { of: row => (map.size && map.get(cellText(row[line.c]))) || lineOf(row[line.c], isPaired), asked };
}

// '근무' 나 '근무시간' 줄에 '09:00~18:00' 이 들었고 출근 줄도 퇴근 줄도 없으면 그 줄이 기록이다
function onlySpans(grid, block, line, timesOf) {
  const rows = sampleOf(block.start, block.end).filter(r => glance(grid.rows[r][line.c]));
  const roles = rows.map(r => lineOf(grid.rows[r][line.c]).role);
  const found = rows.filter((r, i) => ['shift', 'told'].includes(roles[i]) && timesOf(r).some(x => x.spans.length));
  const names = new Set(found.map(r => cellText(grid.rows[r][line.c])));
  return names.size === 1 && !roles.some((x, i) => ['in', 'out'].includes(x) || (!x && labelOf(grid.rows[rows[i]][line.c]))) ? [...names][0] : '';
}

// 모르는 이름표: '왔음 | 갔음', '① | ②', '출근 | 나감'. 두 줄이 늘 위아래로 붙어 다니면 위가 출근, 아래가 퇴근이다
function strangers(grid, block, line, { single, timesOf, answers }) {
  const textAt = r => cellText(grid.rows[r]?.[line.c]);
  const found = new Map();
  for (const r of sampleOf(block.start, block.end).filter(textAt)) {
    const key = textAt(r);
    const one = found.get(key) ?? { key, rows: [], role: lineOf(grid.rows[r][line.c]).role };
    one.rows.push(r);
    found.set(key, one);
  }
  const as = role => ({ role, nth: 0, group: '' });
  if (found.has('입') && found.has('출') && !found.has('퇴')) {
    return { map: new Map([['입', as('in')], ['출', as('out')]]), asked: [] };
  }
  const list = [...found.values()];
  const known = list.find(x => x.role === 'in' || x.role === 'out');
  const isLeft = x => x.key === '나감' && !list.some(y => ['out', 'back'].includes(y.role)); // 돌아온 줄이 없으면 외출이 아니라 퇴근이다
  const unknown = list.filter(x => (!x.role || isLeft(x)) && !HALVES.test(x.key) && x.rows.filter(single).length > x.rows.length * 0.5);
  const isOver = (a, b) => a.rows.filter(r => textAt(r + 1) === b.key).length >= a.rows.length * 0.8;
  const pair = known ? unknown.slice(0, 1).map(x => (known.role === 'in' ? [known, x] : [x, known]))[0] : unknown.length === 2 ? unknown : null;
  if (!pair || !isOver(...pair)) {
    return none();
  }
  const guessed = pair.map((x, i) => ({ ...x, guess: i ? 'out' : 'in' })).filter(x => x !== known);
  return {
    map: new Map(guessed.map(x => [x.key, as(answers[x.key] ?? x.guess)])),
    asked: guessed.map(({ key, rows, guess }) => {
      const times = rows.flatMap(timesOf).flatMap(x => x.times);
      const hours = Array.from({ length: 24 }, (_, h) => times.filter(x => Math.floor(x.t / 60) % 24 === h).length);
      return { value: key, count: times.length, hours, guess };
    }),
  };
}

// 이름표 없이 사람마다 두 줄(출근, 퇴근)이나 네 줄인 표. 줄마다 { role, nth }
function unlabelled(grid, block, single) {
  const key = block.cols.find(x => x.role === (block.axis ? 'name' : 'date')) ?? block.cols.find(x => x.role === 'name');
  if (!block.cross || !key || block.cells.some(x => x.role)) {
    return null;
  }
  const all = [];
  for (let r = block.start; r <= block.end; r += 1) {
    const v = grid.rows[r][key.c];
    if (glance(v) && !(isGhost(grid, r, key.c) && r > block.start) && v !== grid.rows[r - 1]?.[key.c]) {
      all.push([r]);
    }
    else if (all.length) {
      all[all.length - 1].push(r);
    }
  }
  const isBare = r => !block.cells.some(x => glance(grid.rows[r][x.c]));
  const runs = all.filter(x => !x.every(isBare)); // 맨 아래의 알리는 글이나 한 번도 안 나온 사람은 빼고 센다
  const tail = runs[runs.length - 1] ?? [];
  while (tail.length > 2 && isBare(tail[tail.length - 1]) && !(runs.length > 1 && tail.length <= runs[0].length)) {
    tail.pop();
  }
  const [two, four] = [2, 4].map(n => runs.filter(x => x.length >= n && x.length < n + 2));
  const isFour = four.length > runs.length * 0.5 && four.every(x => x.slice(0, 4).every(r => single(r) || isBare(r)));
  const size = isFour ? 4 : two.length > runs.length * 0.5 && two.filter(x => single(x[0]) && single(x[1])).length > two.length * 0.6 ? 2 : 0;
  return size ? new Map(runs.flatMap(x => x.map((r, i) => [r, i < size ? { role: i % 2 ? 'out' : 'in', nth: size > 2 ? Math.floor(i / 2) + 1 : 0, group: '' } : { role: 'told', nth: 0, group: '' }]))) : null;
}
