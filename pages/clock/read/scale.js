// 시각 칸에 숫자로 적힌 것을 무엇으로 볼지 정한다. 905 는 9시 5분, 0.378 은 엑셀의 시각, 9.35 는 9시 35분이거나 9.35시간이다
import { glance } from './glance.js';
import { sampleOf } from './stat.js';
import { cardIn } from './pairs.js';
import { isLeave, labelOf } from './words.js';

export const CLOCKS = new Set(['in', 'out', 'range', 'time', 'at']);
const LONG = new Set(['break', 'told', 'gone', 'sum']); // 시각이 아니라 길이가 드는 자리

// 시각 칸의 숫자들이 무엇인가. packs '15733'(1시 57분 33초), mils 905 와 30(0시 30분), fracs 0.378(엑셀 시각), dots 9.35(9시 35분, 아니면 9.35시간). doubt 는 9.35 가 어느 쪽인지 모를 때
function scaleOf(list, clocks = 0) {
  const n = list.filter(x => x > 0);
  const some = n.filter(x => x >= 2 && x <= 48);
  const ends = [...new Set(some.map(x => Math.round((x % 1) * 100)))].filter(x => x);
  const odd = ends.filter(x => x % 25); // 0.25 와 0.5 는 시간을 나눈 것이다
  const dots = odd.length > 0 && ends.every(x => x < 60) && !(odd.every(x => x % 10 === 0) && ends.length < 3 && !odd.includes(30));
  const most = test => n.filter(test).length * 2 > n.length;
  const [isWhole, big, small] = [n.every(Number.isInteger), n.filter(x => x >= 100 && x < 4800 && x % 100 < 60), n.filter(x => x < 100)]; // 905 와 1800 사이의 27 은 0시 27분이다
  const isRough = big.some(x => x % 5) || small.some(x => x > 24) || big.filter(x => x % 100 === 0).length > small.length * 2; // '930 | 18' 의 18 은 18시, '1704 | 2' 나 '1200 | 20' 의 2 와 20 은 0시 2분과 20분이다
  const isStray = clocks > n.length * 2 && n.every(x => big.includes(x) || (x > 24 && x < 60)); // 거의 모두 '08:57' 인데 몇 칸만 1656 인 것
  return { isRough, packs: n.some(x => x > 4800 && x < 240000) && !most(x => x < 4800), mils: isWhole && (isStray || (big.length > Number(!isRough) && big.length * 5 > n.length && small.every(x => x < 60))), fracs: most(x => x < 2 && !Number.isInteger(x)), dots, doubt: odd.length > 0 && ends.every(x => x < 60) && ends.length < 6, ends };
}

// 숫자로 적은 시각을 무엇으로 볼지. 같은 꼴인 표들(사람마다, 날마다 하나)에서는 한 가지로 적는다. 시트에 든 것이 적으면 파일의 것을 모두 본다
export function scaleIn(grid, block, dots) {
  const { kin = [{ grid, block }], scales = new Map() } = grid;
  const { family } = block;
  const own = `${kin.findIndex(x => x.grid === grid)}|${family}`;
  for (const [key, isKin] of [[own, x => x.grid === grid], [family, () => true]]) {
    if (!scales.has(key)) {
      const list = kin.filter(x => x.block.family === family && isKin(x)).map(x => numbersIn(x.grid, x.block));
      const numbers = list.flatMap(x => x.numbers);
      scales.set(key, { ...judge(numbers, list, dots), many: numbers.length > 9 });
    }
    if (scales.get(key).many) {
      return scales.get(key);
    }
  }
  return scales.get(family);
}
function numbersIn(grid, block) {
  const numbers = [];
  let [isClock, clocks] = [false, 0]; // '09.05' 처럼 앞에 0 을 적은 것은 9.05시간이 아니라 9시 5분이다
  const line = block.cols.find(x => x.role === 'line')?.c ?? -1;
  for (const r of sampleOf(block.start, block.end)) {
    const isLong = LONG.has(labelOf(grid.rows[r][line])?.role) || (block.axis && cardIn(grid.rows[r])); // '휴게' 줄의 60 이나 '번호: 103' 은 시각이 아니다
    for (const { c, role } of isLong ? [] : block.cells) {
      const v = CLOCKS.has(role) || (block.cross && !LONG.has(role)) ? grid.rows[r][c] : '';
      clocks += Number(typeof v === 'string' && v.includes(':'));
      if (typeof v === 'number') {
        numbers.push(v);
      }
      else if (typeof v === 'string' && v.length < 24 && /\d/.test(v) && !v.includes(':') && glance(v) < 4 && !isLeave(v)) {
        isClock ||= /(?:^|[^\d.])0\d\.[0-5]\d(?!\d|\.)/.test(v);
        /^\s*\d+(?:\.\d+)?\s*$/.test(v) ? numbers.push(Number(v)) : (v.match(/\d{1,2}\.\d{1,2}(?!\d|\.)/g) ?? []).forEach(x => numbers.push(Number(x)));
      }
    }
  }
  return { numbers, isClock, clocks };
}
function judge(numbers, list, dots) {
  const clocks = list.reduce((n, x) => n + x.clocks, 0);
  const scale = scaleOf(numbers, clocks);
  const isClock = list.some(x => x.isClock) || (scale.dots && clocks >= numbers.length * 2); // 거의 모두 '16:56' 인데 몇 칸만 16.56 인 것
  const samples = [...new Set(numbers.filter(x => x > 1 && x < 48 && x % 1))].slice(0, 6);
  return { ...scale, samples, doubt: scale.doubt && !isClock, guess: scale.dots ? 'clock' : 'tenth', dots: isClock || (dots ? dots === 'clock' : scale.dots) };
}
